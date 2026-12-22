import AutomationConfig from "../models/automationConfig.js";
import Lead from "../models/lead.js";
import { fillTemplate } from "../utils/templateHelper.js";
import { sendEmail } from "../utils/emailSender.js";
import { sendWhatsAppMessage } from "../utils/whatsappSender.js";
import { connectExotelCall, getExotelConfig } from "../utils/exotelClient.js";
import { recordActivityLog } from "./activityLogService.js";
import { recordAuditLog } from "./auditService.js";
import logger from "../utils/logger.js";

const DEFAULT_AUTOMATION = {
  key: "default",
  leadEmail: {
    on: true,
    delay: 0,
    subject: "We've received your request, {{first_name}}",
    body: "Hi {{first_name}},\n\nThank you for contacting IMAC At Home about {{service}} in {{area}}. Your reference number is {{ref}}.\n\nA care coordinator will call you on {{phone}} within 30 minutes (8 am to 10 pm). For anything urgent, call +91 7499 786 044.\n\nWarm regards,\nIMAC At Home Care Team",
  },
  teamAlert: {
    on: true,
    to: "info@imacathome.co.in, imacatyourhome@gmail.com",
    subject: "New lead {{ref}}: {{service}} · {{area}}",
    body: "Name: {{name}}\nPhone: {{phone}}\nEmail: {{email}}\nService: {{service}}\nArea: {{area}}\nSource: {{source}}\nMessage: {{message}}\n\nOpen in dashboard: /leads#{{ref}}",
  },
  whatsapp: {
    on: true,
    provider: "Interakt",
    apiKey: "",
    template: "lead_welcome_v1",
    body: "Hello {{first_name}}, thank you for reaching out to IMAC At Home for {{service}}. Your ref is {{ref}}. Our care coordinator will call you shortly. Reply here anytime.",
  },
  followUp: {
    on: false,
    hours: 24,
    body: "Hi {{first_name}}, just checking in on your {{service}} enquiry. Would you like us to schedule a free assessment visit this week?",
  },
  exotel: {
    autoCallOnLead: false,
    agentNumber: "+91 7499 786 044",
    callerId: "02249345444",
    record: true,
  },
};

export const getAutomationConfigService = async () => {
  let config = await AutomationConfig.findOne({ key: "default" }).lean();
  if (!config) {
    config = (await AutomationConfig.create(DEFAULT_AUTOMATION)).toObject();
  }
  return {
    ...DEFAULT_AUTOMATION,
    ...config,
    exotel: {
      ...DEFAULT_AUTOMATION.exotel,
      ...(config.exotel || {}),
    },
  };
};

export const updateAutomationConfigService = async (payload, actor = null, ip = "") => {
  const actorName = typeof actor === "string" ? actor : actor?.name || "Admin";
  const before = await getAutomationConfigService();
  const allowedGroups = ["leadEmail", "teamAlert", "whatsapp", "followUp", "exotel"];
  const update = {};
  for (const group of allowedGroups) {
    if (payload[group] && typeof payload[group] === "object") {
      update[group] = payload[group];
    }
  }

  const updated = await AutomationConfig.findOneAndUpdate(
    { key: "default" },
    { $set: update },
    { new: true, upsert: true, runValidators: true }
  ).lean();

  await recordActivityLog({
    k: "cms",
    x: `Automation rules updated by ${actorName}`,
    actor: actorName,
  });

  await recordAuditLog({
    actor: typeof actor === "object" ? actor : { name: actorName },
    action: "UPDATE",
    resource: "AutomationConfig",
    resourceId: "default",
    summary: `Updated automation rules`,
    before: {
      leadEmailOn: before?.leadEmail?.on,
      teamAlertOn: before?.teamAlert?.on,
      whatsappOn: before?.whatsapp?.on,
      followUpOn: before?.followUp?.on,
    },
    after: {
      leadEmailOn: updated?.leadEmail?.on,
      teamAlertOn: updated?.teamAlert?.on,
      whatsappOn: updated?.whatsapp?.on,
      followUpOn: updated?.followUp?.on,
    },
    ip,
  });

  return updated;
};

/**
 * Execute enabled welcome/alert automations for a newly created lead.
 */
export const runLeadAutomationsService = async (leadDoc, options = {}) => {
  const config = await getAutomationConfigService();
  const baseTime = leadDoc.created ? new Date(leadDoc.created).getTime() : Date.now();
  const stamp = (offsetMs) => new Date(baseTime + offsetMs);

  const newActivityEntries = [];

  if (config.leadEmail?.on && leadDoc.email) {
    const subject = fillTemplate(config.leadEmail.subject, leadDoc);
    const text = fillTemplate(config.leadEmail.body, leadDoc);
    try {
      await sendEmail({ to: leadDoc.email, subject, text });
      newActivityEntries.push({
        t: stamp(1000),
        k: "em",
        x: `Auto email: "${subject}"`,
      });
      await recordActivityLog({
        t: stamp(1000),
        k: "em",
        x: `Thank-you email → ${leadDoc.name}`,
        leadRef: leadDoc.ref,
      });
    } catch (error) {
      logger.error("Auto thank-you email failed", { ref: leadDoc.ref, error: error.message });
    }
  }

  if (config.whatsapp?.on && leadDoc.phone) {
    const waText = fillTemplate(config.whatsapp.body, leadDoc);
    await sendWhatsAppMessage({
      phone: leadDoc.phone,
      body: waText,
      provider: config.whatsapp.provider,
      apiKey: config.whatsapp.apiKey,
      template: config.whatsapp.template,
      variables: [
        String(leadDoc.name || "").split(" ")[0] || "there",
        leadDoc.service || "",
        leadDoc.ref || "",
      ],
    });
    newActivityEntries.push({
      t: stamp(2000),
      k: "wa",
      x: "Auto WhatsApp: Welcome message sent",
    });
    await recordActivityLog({
      t: stamp(2000),
      k: "wa",
      x: `WhatsApp welcome → ${leadDoc.name}`,
      leadRef: leadDoc.ref,
    });
  }

  if (config.teamAlert?.on && config.teamAlert?.to) {
    const subject = fillTemplate(config.teamAlert.subject, leadDoc);
    const text = fillTemplate(config.teamAlert.body, leadDoc);
    try {
      await sendEmail({ to: config.teamAlert.to, subject, text });
      newActivityEntries.push({
        t: stamp(3000),
        k: "al",
        x: `Team alert emailed to ${config.teamAlert.to}`,
      });
      await recordActivityLog({
        t: stamp(3000),
        k: "al",
        x: `Team alert for ${leadDoc.ref}`,
        leadRef: leadDoc.ref,
      });
    } catch (error) {
      logger.error("Team alert email failed", { ref: leadDoc.ref, error: error.message });
    }
  }

  if (!options.skipExotelAutoCall && config.exotel?.autoCallOnLead && leadDoc.phone) {
    const exoCfg = getExotelConfig();
    const agentNumber = config.exotel.agentNumber || exoCfg.agentNumber;
    const callerId = config.exotel.callerId || exoCfg.callerId;
    const callRes = await connectExotelCall({
      from: agentNumber,
      to: leadDoc.phone,
      callerId,
      record: config.exotel.record !== false,
      customField: leadDoc.ref,
    });

    leadDoc.calls = leadDoc.calls || [];
    leadDoc.calls.push({
      callSid: callRes.callSid || "",
      direction: "outbound-api",
      status: callRes.success ? callRes.status || "initiated" : "failed",
      from: agentNumber || "",
      to: leadDoc.phone,
      callerId: callerId || "",
      initiatedBy: "Auto-Call Rule",
      startedAt: new Date(),
    });

    newActivityEntries.push({
      t: stamp(4000),
      k: "call",
      x: callRes.success
        ? `Auto Exotel call initiated to ${leadDoc.phone}`
        : `Auto Exotel call failed (${callRes.error})`,
    });

    await recordActivityLog({
      t: stamp(4000),
      k: "call",
      x: callRes.success
        ? `Auto Exotel call → ${leadDoc.name} (${leadDoc.phone})`
        : `Auto Exotel call failed → ${leadDoc.ref}`,
      leadRef: leadDoc.ref,
      actor: "Exotel",
    });
  }

  if (newActivityEntries.length > 0) {
    leadDoc.activity.push(...newActivityEntries);
    await leadDoc.save();
  }

  return leadDoc;
};

/**
 * Send follow-up WhatsApp nudges to leads still in "New" status past configured hours.
 */
export const runPendingFollowUpsService = async () => {
  const config = await getAutomationConfigService();
  if (!config.followUp?.on) {
    return { executed: 0, skipped: "Follow-up automation is disabled" };
  }

  const cutoff = new Date(Date.now() - (Number(config.followUp.hours) || 24) * 3600000);
  const candidates = await Lead.find({
    status: "New",
    followUpSent: false,
    created: { $lte: cutoff },
  });

  let executed = 0;
  for (const lead of candidates) {
    const body = fillTemplate(config.followUp.body, lead);
    await sendWhatsAppMessage({
      phone: lead.phone,
      body,
      provider: config.whatsapp?.provider,
      apiKey: config.whatsapp?.apiKey,
      template: "lead_followup_v1",
    });
    lead.followUpSent = true;
    lead.activity.push({
      t: new Date(),
      k: "wa",
      x: `Auto follow-up WhatsApp sent after ${config.followUp.hours}h`,
    });
    await lead.save();
    await recordActivityLog({
      k: "wa",
      x: `Follow-up WhatsApp → ${lead.name}`,
      leadRef: lead.ref,
    });
    executed += 1;
  }

  return { executed };
};
