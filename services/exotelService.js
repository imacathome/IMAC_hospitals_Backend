import Lead from "../models/lead.js";
import SiteSettings from "../models/siteSettings.js";
import { ApiError } from "../utils/apiError.js";
import {
  connectExotelCall,
  getExotelConfig,
  getPhoneTail10,
} from "../utils/exotelClient.js";
import { recordActivityLog } from "./activityLogService.js";
import { recordAuditLog } from "./auditService.js";
import { getAdminConfig } from "./authService.js";
import {
  getAutomationConfigService,
  runLeadAutomationsService,
} from "./automationService.js";
import logger from "../utils/logger.js";

const getNextLeadNumber = async () => {
  const existing = await Lead.find({}, { ref: 1 }).lean();
  let maxNum = 1080;
  for (const item of existing) {
    const num = Number(String(item.ref || "").split("-")[1]) || 0;
    if (num > maxNum) maxNum = num;
  }
  return maxNum + 1;
};

const formatPhoneDisplay = (raw = "") => {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 10) return `+91 ${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `+91 ${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+91 ${digits.slice(2)}`;
  return String(raw || "").trim();
};

const resolveCoordinatorPhone = async (overrideAgent = "") => {
  if (overrideAgent && String(overrideAgent).trim()) {
    return String(overrideAgent).trim();
  }
  const autoCfg = await getAutomationConfigService();
  if (autoCfg?.exotel?.agentNumber) {
    return autoCfg.exotel.agentNumber;
  }
  if (process.env.EXOTEL_AGENT_NUMBER) {
    return process.env.EXOTEL_AGENT_NUMBER;
  }
  const settings = await SiteSettings.findOne({ key: "default" }).lean();
  return settings?.phone || "+91 7499 786 044";
};

const findLeadByPhoneTail = async (phone, { recentHours = 0 } = {}) => {
  const tail = getPhoneTail10(phone);
  if (!tail || tail.length < 7) return null;
  const escaped = tail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const filter = { phone: { $regex: new RegExp(`${escaped}$`) } };
  if (recentHours > 0) {
    filter.created = { $gte: new Date(Date.now() - recentHours * 3600000) };
  }
  return Lead.findOne(filter).sort({ created: -1 });
};

/**
 * Trigger an Exotel click-to-call from the public website ("Call now" / phone modal)
 * and ensure the visitor is captured as a Lead in the CRM.
 */
export const triggerWebsiteCallLeadService = async (payload = {}, ip = "") => {
  const rawPhone = String(payload.phone || "").trim();
  const tail = getPhoneTail10(rawPhone);
  if (!rawPhone || tail.length < 7) {
    throw new ApiError(400, "Please enter a valid phone number");
  }

  const now = new Date();
  const cleanName = String(payload.name || "").trim();
  const cleanService = String(payload.service || "").trim() || "Nursing care at home";
  const cleanArea = String(payload.area || "").trim() || "Mumbai";
  const cleanMessage =
    String(payload.message || "").trim() ||
    `Requested instant Exotel callback via ${payload.trigger || "Website Call Us"}`;

  let lead = await findLeadByPhoneTail(rawPhone, { recentHours: 2 });
  let isNewLead = false;

  if (!lead) {
    const nextNum = await getNextLeadNumber();
    const defaultOwner = getAdminConfig().name;

    lead = await Lead.create({
      ref: `IMC-${nextNum}`,
      name: cleanName || `Call Request (${tail.slice(-4)})`,
      phone: formatPhoneDisplay(rawPhone),
      email: String(payload.email || "").trim().toLowerCase(),
      service: cleanService,
      area: cleanArea,
      source: "Phone call",
      status: "New",
      owner: defaultOwner,
      created: now,
      message: cleanMessage,
      nri: Boolean(payload.nri),
      activity: [{ t: now, k: "in", x: "Call Us clicked on website (Exotel request)" }],
    });
    isNewLead = true;
  } else {
    if (cleanName && /^Call Request|^Quick Callback|^Website Enquiry/i.test(lead.name)) {
      lead.name = cleanName;
    }
    if (payload.service && !lead.service) lead.service = cleanService;
    if (payload.area && !lead.area) lead.area = cleanArea;
    lead.activity.push({ t: now, k: "call", x: "Visitor requested another Call Us connection" });
    await lead.save();
  }

  const autoCfg = await getAutomationConfigService();
  const exotelCfg = getExotelConfig();
  const agentPhone = await resolveCoordinatorPhone();
  const callerId = autoCfg?.exotel?.callerId || exotelCfg.callerId;
  const record = autoCfg?.exotel?.record !== false;

  const callResult = await connectExotelCall({
    from: agentPhone,
    to: rawPhone,
    callerId,
    record,
    customField: lead.ref,
  });

  lead.calls = lead.calls || [];
  lead.calls.push({
    callSid: callResult.callSid || "",
    direction: "outbound-api",
    status: callResult.success ? callResult.status || "initiated" : "failed",
    from: agentPhone,
    to: formatPhoneDisplay(rawPhone),
    callerId: callerId || "",
    initiatedBy: "Website Call Now",
    startedAt: new Date(),
  });

  lead.activity.push({
    t: new Date(),
    k: "call",
    x: callResult.success
      ? callResult.simulated
        ? `Exotel click-to-call queued in simulated mode (${lead.ref})`
        : `Exotel click-to-call initiated to ${formatPhoneDisplay(rawPhone)}`
      : `Exotel call attempt failed (${callResult.error}) — saved as callback lead`,
  });
  await lead.save();

  await recordActivityLog({
    t: new Date(),
    k: "call",
    x: callResult.success
      ? `Website Call Us → Exotel connecting ${lead.name} (${lead.phone})`
      : `Website Call Us saved ${lead.ref} (Exotel error: ${callResult.error})`,
    leadRef: lead.ref,
    actor: "Website",
  });

  if (isNewLead) {
    await runLeadAutomationsService(lead, { skipExotelAutoCall: true });
    await recordAuditLog({
      actor: null,
      action: "CREATE",
      resource: "Lead",
      resourceId: lead._id.toString(),
      summary: `Captured lead ${lead.ref} via Website Call Us (${lead.phone})`,
      after: { ref: lead.ref, phone: lead.phone, service: lead.service, area: lead.area },
      ip,
    });
  }

  return {
    ref: lead.ref,
    leadId: lead._id.toString(),
    callTriggered: Boolean(callResult.success),
    simulated: Boolean(callResult.simulated),
    callSid: callResult.callSid || "",
    status: callResult.status || (callResult.success ? "initiated" : "failed"),
    callError: callResult.success ? "" : callResult.error,
  };
};

/**
 * Trigger an Exotel click-to-call manually from the CRM Lead Drawer.
 */
export const initiateCallToLeadService = async (leadId, payload = {}, actor = null, ip = "") => {
  const lead = await Lead.findById(leadId);
  if (!lead) throw new ApiError(404, "Lead not found");
  if (!lead.phone) throw new ApiError(400, "Lead has no phone number");

  const autoCfg = await getAutomationConfigService();
  const exotelCfg = getExotelConfig();
  const agentPhone = await resolveCoordinatorPhone(payload.agentNumber);
  const callerId = autoCfg?.exotel?.callerId || exotelCfg.callerId;
  const record = autoCfg?.exotel?.record !== false;

  const callResult = await connectExotelCall({
    from: agentPhone,
    to: lead.phone,
    callerId,
    record,
    customField: lead.ref,
  });

  if (!callResult.success) {
    throw new ApiError(502, `Exotel call failed: ${callResult.error}`);
  }

  const now = new Date();
  lead.calls = lead.calls || [];
  lead.calls.push({
    callSid: callResult.callSid || "",
    direction: "outbound-api",
    status: callResult.status || "initiated",
    from: agentPhone,
    to: lead.phone,
    callerId: callerId || "",
    initiatedBy: actor?.name || "Staff",
    startedAt: now,
  });

  lead.activity.push({
    t: now,
    k: "call",
    x: callResult.simulated
      ? `Exotel call simulated by ${actor?.name || "Staff"}`
      : `Exotel call initiated by ${actor?.name || "Staff"} (agent ${agentPhone})`,
  });

  if (lead.status === "New") {
    lead.status = "Contacted";
    lead.activity.push({ t: now, k: "st", x: "Status changed to Contacted" });
  }

  await lead.save();

  await recordActivityLog({
    t: now,
    k: "call",
    x: `Exotel call → ${lead.name} (${lead.phone})`,
    leadRef: lead.ref,
    actor: actor?.name || "Staff",
  });

  await recordAuditLog({
    actor,
    action: "CALL",
    resource: "Lead",
    resourceId: lead._id.toString(),
    summary: `Initiated Exotel call to ${lead.ref} (${lead.phone})`,
    ip,
  });

  return {
    lead: lead.toObject(),
    call: callResult,
  };
};

/**
 * Handle Exotel Passthru (incoming/missed calls) and StatusCallback webhooks.
 */
export const handleExotelWebhookService = async (rawPayload = {}, mode = "status") => {
  const payload = rawPayload || {};
  const callSid = String(payload.CallSid || payload.Sid || "").trim();
  const rawFrom = String(payload.CallFrom || payload.From || "").trim();
  const rawTo = String(payload.CallTo || payload.To || payload.DialWhomNumber || "").trim();
  const customField = String(payload.CustomField || "").trim();
  const rawStatus = String(
    payload.Status || payload.DialCallStatus || payload.CallType || mode
  )
    .trim()
    .toLowerCase();
  const directionRaw = String(payload.Direction || "").toLowerCase();
  const duration = Number(
    payload.ConversationDuration ?? payload.DialCallDuration ?? payload.Duration ?? 0
  ) || 0;
  const recordingUrl = String(payload.RecordingUrl || "").trim();

  // Determine which side is the external caller/lead vs our ExoPhone / agent
  const exotelCfg = getExotelConfig();
  const agentPhone = await resolveCoordinatorPhone();
  const exoTail = getPhoneTail10(exotelCfg.callerId);
  const agentTail = getPhoneTail10(agentPhone);

  let lead = null;

  if (customField) {
    if (/^IMC-\d+/i.test(customField)) {
      lead = await Lead.findOne({ ref: customField.toUpperCase() });
    } else if (/^[a-f\d]{24}$/i.test(customField)) {
      lead = await Lead.findById(customField);
    }
  }

  if (!lead && callSid) {
    lead = await Lead.findOne({ "calls.callSid": callSid });
  }

  const fromTail = getPhoneTail10(rawFrom);
  const toTail = getPhoneTail10(rawTo);
  const externalPhone =
    fromTail && fromTail !== exoTail && fromTail !== agentTail
      ? rawFrom
      : toTail && toTail !== exoTail && toTail !== agentTail
        ? rawTo
        : rawFrom || rawTo;

  if (!lead && externalPhone) {
    lead = await findLeadByPhoneTail(externalPhone);
  }

  const now = new Date();
  const isInbound =
    mode === "incoming" ||
    directionRaw.includes("incoming") ||
    directionRaw.includes("inbound") ||
    rawStatus === "incomplete";

  let isNewLead = false;

  if (!lead && externalPhone) {
    const nextNum = await getNextLeadNumber();
    const defaultOwner = getAdminConfig().name;
    const tail = getPhoneTail10(externalPhone);
    const formattedPhone = formatPhoneDisplay(externalPhone);

    lead = await Lead.create({
      ref: `IMC-${nextNum}`,
      name: `Phone Caller (${tail.slice(-4) || formattedPhone})`,
      phone: formattedPhone,
      service: "Nursing care at home",
      area: "Mumbai",
      source: "Phone call",
      status: "New",
      owner: defaultOwner,
      created: now,
      message: `Direct ${isInbound ? "inbound" : "Exotel"} call on ${exotelCfg.callerId || "helpline"} (${rawStatus})`,
      activity: [
        {
          t: now,
          k: "in",
          x: `Lead captured from Exotel ${isInbound ? "inbound" : ""} call (${formattedPhone})`,
        },
      ],
    });
    isNewLead = true;
  }

  if (!lead) {
    logger.warn("Exotel webhook ignored (no matching lead or caller phone)", {
      callSid,
      mode,
      rawFrom,
      rawTo,
    });
    return { matched: false };
  }

  lead.calls = lead.calls || [];
  const existingCallIdx = callSid
    ? lead.calls.findIndex((c) => c.callSid === callSid)
    : -1;

  const normalizedDirection =
    rawStatus === "no-answer" || rawStatus === "missed" || rawStatus === "incomplete"
      ? "missed"
      : isInbound
        ? "inbound"
        : "outbound-api";

  if (existingCallIdx >= 0) {
    const entry = lead.calls[existingCallIdx];
    entry.status = rawStatus || entry.status;
    if (duration > 0) entry.duration = duration;
    if (recordingUrl) entry.recordingUrl = recordingUrl;
  } else {
    lead.calls.push({
      callSid,
      direction: normalizedDirection,
      status: rawStatus || "received",
      from: rawFrom,
      to: rawTo,
      callerId: exotelCfg.callerId || "",
      duration,
      recordingUrl,
      initiatedBy: isInbound ? "Inbound Caller" : "Exotel",
      startedAt: now,
    });
  }

  const summaryParts = [
    `Exotel call ${rawStatus || "update"}`,
    duration > 0 ? `${duration}s` : "",
    recordingUrl ? "(recording saved)" : "",
  ].filter(Boolean);

  lead.activity.push({
    t: now,
    k: "call",
    x: summaryParts.join(" · "),
  });
  await lead.save();

  await recordActivityLog({
    t: now,
    k: "call",
    x: `${summaryParts.join(" · ")} — ${lead.name} (${lead.ref})`,
    leadRef: lead.ref,
    actor: "Exotel",
  });

  if (isNewLead) {
    await runLeadAutomationsService(lead, { skipExotelAutoCall: true });
  }

  return {
    matched: true,
    created: isNewLead,
    ref: lead.ref,
    callSid,
    status: rawStatus,
  };
};
