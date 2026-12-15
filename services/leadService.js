import * as XLSX from "xlsx";
import Lead, { LEAD_STATUSES } from "../models/lead.js";
import { ApiError } from "../utils/apiError.js";
import { fillTemplate } from "../utils/templateHelper.js";
import { sendEmail } from "../utils/emailSender.js";
import { sendWhatsAppMessage } from "../utils/whatsappSender.js";
import { recordActivityLog } from "./activityLogService.js";
import { recordAuditLog } from "./auditService.js";
import { getAdminConfig } from "./authService.js";
import {
  getAutomationConfigService,
  runLeadAutomationsService,
} from "./automationService.js";

const buildLeadFilter = (filters = {}, actor = null) => {
  const query = {};
  if (filters.status) query.status = filters.status;
  if (filters.service) query.service = filters.service;
  if (filters.area) query.area = filters.area;
  if (filters.source) query.source = filters.source;
  if (filters.owner) query.owner = filters.owner;
  if (filters.nri === true || filters.nri === "true") query.nri = true;

  if (actor?.role === "employee" && actor?.leadVisibility === "assigned") {
    query.owner = actor.name;
  }

  const daysMap = { today: 1, "7": 7, "30": 30, "90": 90 };
  const days = daysMap[String(filters.range || "")];
  if (days) {
    query.created = { $gte: new Date(Date.now() - days * 86400000) };
  }

  if (filters.q && String(filters.q).trim()) {
    const regex = new RegExp(
      String(filters.q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    );
    query.$or = [
      { name: regex },
      { phone: regex },
      { email: regex },
      { ref: regex },
      { message: regex },
    ];
  }

  return query;
};

const getNextLeadNumber = async () => {
  const existing = await Lead.find({}, { ref: 1 }).lean();
  let maxNum = 1080;
  for (const item of existing) {
    const num = Number(String(item.ref || "").split("-")[1]) || 0;
    if (num > maxNum) maxNum = num;
  }
  return maxNum + 1;
};

const assertLeadVisibleToActor = (lead, actor) => {
  if (
    actor?.role === "employee" &&
    actor?.leadVisibility === "assigned" &&
    lead.owner !== actor.name
  ) {
    throw new ApiError(403, "Forbidden: This lead is not assigned to you");
  }
};

/**
 * Create a new lead, assign an owner, and run enabled outreach automations.
 */
export const createLeadService = async (payload, actor = null, ip = "") => {
  if (!payload.phone || !String(payload.phone).trim()) {
    throw new ApiError(400, "Phone number is required");
  }

  const nextNum = await getNextLeadNumber();
  const defaultOwner = payload.owner || getAdminConfig().name;

  const now = new Date();
  const source = payload.source || "Website form";

  const lead = await Lead.create({
    ref: `IMC-${nextNum}`,
    name: String(payload.name || "Website Enquiry").trim(),
    phone: String(payload.phone).trim(),
    email: String(payload.email || "").trim().toLowerCase(),
    service: payload.service || "Nursing care at home",
    area: payload.area || "Mumbai",
    source,
    status: "New",
    owner: defaultOwner,
    created: now,
    message: String(payload.message || "").trim(),
    nri: Boolean(payload.nri),
    value: Number(payload.value) || 0,
    activity: [{ t: now, k: "in", x: `Enquiry received via ${source}` }],
  });

  await runLeadAutomationsService(lead);

  await recordAuditLog({
    actor,
    action: "CREATE",
    resource: "Lead",
    resourceId: lead._id.toString(),
    summary: `Created lead ${lead.ref} (${lead.name}) via ${source}`,
    after: { ref: lead.ref, name: lead.name, service: lead.service, area: lead.area, status: lead.status },
    ip,
  });

  return Lead.findById(lead._id).lean();
};

export const listLeadsService = async (filters = {}, actor = null) => {
  const query = buildLeadFilter(filters, actor);
  const leads = await Lead.find(query).sort({ created: -1 }).lean();

  const statusCounts = {};
  for (const st of LEAD_STATUSES) statusCounts[st] = 0;

  const baseMatch =
    actor?.role === "employee" && actor?.leadVisibility === "assigned"
      ? [{ $match: { owner: actor.name } }]
      : [];
  const allCounts = await Lead.aggregate([
    ...baseMatch,
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  for (const row of allCounts) {
    if (row._id) statusCounts[row._id] = row.count;
  }

  return { leads, statusCounts };
};

export const getLeadByIdService = async (id, actor = null) => {
  const lead = await Lead.findById(id).lean();
  if (!lead) throw new ApiError(404, "Lead not found");
  assertLeadVisibleToActor(lead, actor);
  return lead;
};

export const updateLeadService = async (id, patch, actor = null, ip = "") => {
  const lead = await Lead.findById(id);
  if (!lead) throw new ApiError(404, "Lead not found");

  const actorName = actor?.name || "Staff";
  const before = {
    status: lead.status,
    owner: lead.owner,
    service: lead.service,
    area: lead.area,
    value: lead.value,
    message: lead.message,
    nri: lead.nri,
  };

  const now = new Date();
  if (patch.status && patch.status !== lead.status) {
    lead.status = patch.status;
    lead.activity.push({
      t: now,
      k: "st",
      x: `Status changed to ${patch.status} by ${actorName}`,
    });
  }

  if (patch.owner !== undefined) lead.owner = patch.owner;
  if (patch.service !== undefined) lead.service = patch.service;
  if (patch.area !== undefined) lead.area = patch.area;
  if (patch.message !== undefined) lead.message = String(patch.message || "").trim();
  if (patch.nri !== undefined) lead.nri = Boolean(patch.nri);
  if (patch.value !== undefined) lead.value = Math.max(0, Number(patch.value) || 0);

  if (patch.note && String(patch.note).trim()) {
    const noteText = String(patch.note).trim();
    lead.activity.push({
      t: now,
      k: "nt",
      x: `Note (${actorName}): ${noteText}`,
    });
    lead.comments.push({
      authorId: actor?.id || "system",
      authorName: actorName,
      authorRole: actor?.role || "staff",
      text: noteText,
    });
  }

  await lead.save();
  const after = {
    status: lead.status,
    owner: lead.owner,
    service: lead.service,
    area: lead.area,
    value: lead.value,
    message: lead.message,
    nri: lead.nri,
  };

  await recordAuditLog({
    actor,
    action: "UPDATE",
    resource: "Lead",
    resourceId: lead._id.toString(),
    summary: `Updated lead ${lead.ref} (${lead.name})`,
    before,
    after,
    ip,
  });

  return lead.toObject();
};

export const addLeadCommentService = async (leadId, { text }, actor, ip = "") => {
  if (!text || !String(text).trim()) {
    throw new ApiError(400, "Comment text is required");
  }

  const lead = await Lead.findById(leadId);
  if (!lead) throw new ApiError(404, "Lead not found");
  assertLeadVisibleToActor(lead, actor);

  const cleanText = String(text).trim();
  const now = new Date();

  lead.comments.push({
    authorId: actor.id,
    authorName: actor.name,
    authorRole: actor.role,
    text: cleanText,
  });
  lead.activity.push({
    t: now,
    k: "nt",
    x: `Comment by ${actor.name}: ${cleanText}`,
  });

  await lead.save();
  const savedComment = lead.comments[lead.comments.length - 1];

  await recordAuditLog({
    actor,
    action: "COMMENT_CREATE",
    resource: "LeadComment",
    resourceId: `${lead.ref}:${savedComment._id}`,
    summary: `${actor.name} added a comment on ${lead.ref}`,
    after: { text: cleanText },
    ip,
  });

  return lead.toObject();
};

export const updateLeadCommentService = async (leadId, commentId, { text }, actor, ip = "") => {
  if (!text || !String(text).trim()) {
    throw new ApiError(400, "Comment text is required");
  }

  const lead = await Lead.findById(leadId);
  if (!lead) throw new ApiError(404, "Lead not found");
  assertLeadVisibleToActor(lead, actor);

  const comment = lead.comments.id(commentId);
  if (!comment) throw new ApiError(404, "Comment not found");

  if (actor.role === "employee" && comment.authorId !== actor.id) {
    throw new ApiError(403, "Forbidden: You can only update your own comments");
  }

  const cleanText = String(text).trim();
  const previousText = comment.text;
  comment.text = cleanText;
  comment.isEdited = true;
  comment.editedAt = new Date();

  lead.activity.push({
    t: new Date(),
    k: "nt",
    x: `Comment updated by ${actor.name}: ${cleanText}`,
  });

  await lead.save();

  await recordAuditLog({
    actor,
    action: "COMMENT_UPDATE",
    resource: "LeadComment",
    resourceId: `${lead.ref}:${commentId}`,
    summary: `${actor.name} updated comment on ${lead.ref}`,
    before: { text: previousText },
    after: { text: cleanText },
    ip,
  });

  return lead.toObject();
};

export const deleteLeadCommentService = async (leadId, commentId, actor, ip = "") => {
  const lead = await Lead.findById(leadId);
  if (!lead) throw new ApiError(404, "Lead not found");

  const comment = lead.comments.id(commentId);
  if (!comment) throw new ApiError(404, "Comment not found");

  const deletedText = comment.text;
  comment.deleteOne();
  await lead.save();

  await recordAuditLog({
    actor,
    action: "COMMENT_DELETE",
    resource: "LeadComment",
    resourceId: `${lead.ref}:${commentId}`,
    summary: `${actor.name} deleted comment on ${lead.ref}`,
    before: { text: deletedText },
    ip,
  });

  return lead.toObject();
};

export const deleteLeadService = async (id, actor = null, ip = "") => {
  const deleted = await Lead.findByIdAndDelete(id).lean();
  if (!deleted) throw new ApiError(404, "Lead not found");

  await recordAuditLog({
    actor,
    action: "DELETE",
    resource: "Lead",
    resourceId: id,
    summary: `Deleted lead ${deleted.ref} (${deleted.name})`,
    before: { ref: deleted.ref, name: deleted.name, phone: deleted.phone, status: deleted.status },
    ip,
  });

  return deleted;
};

export const bulkUpdateLeadStatusService = async (ids = [], status, actor = null, ip = "") => {
  if (!Array.isArray(ids) || !ids.length) {
    throw new ApiError(400, "Select at least one lead");
  }
  if (!LEAD_STATUSES.includes(status)) {
    throw new ApiError(400, "Invalid lead status");
  }

  const actorName = actor?.name || "Staff";
  const leads = await Lead.find({ _id: { $in: ids } });
  const now = new Date();
  let updatedCount = 0;

  for (const lead of leads) {
    if (lead.status !== status) {
      lead.status = status;
      lead.activity.push({
        t: now,
        k: "st",
        x: `Status changed to ${status} (bulk by ${actorName})`,
      });
      await lead.save();
      updatedCount += 1;
    }
  }

  await recordAuditLog({
    actor,
    action: "BULK_UPDATE",
    resource: "Lead",
    summary: `Bulk status update to "${status}" across ${updatedCount} lead(s)`,
    after: { ids, status, updatedCount },
    ip,
  });

  return { updatedCount };
};

export const bulkAssignLeadOwnerService = async (ids = [], owner, actor = null, ip = "") => {
  if (!Array.isArray(ids) || !ids.length) {
    throw new ApiError(400, "Select at least one lead");
  }
  if (!owner) throw new ApiError(400, "Owner name is required");

  const result = await Lead.updateMany(
    { _id: { $in: ids } },
    { $set: { owner } }
  );

  await recordAuditLog({
    actor,
    action: "BULK_ASSIGN",
    resource: "Lead",
    summary: `Assigned ${result.modifiedCount} lead(s) to ${owner}`,
    after: { ids, owner, modifiedCount: result.modifiedCount },
    ip,
  });

  return { modifiedCount: result.modifiedCount };
};

export const sendEmailToLeadService = async (id, { to, subject, body }, actor = null, ip = "") => {
  if (!subject?.trim() || !body?.trim()) {
    throw new ApiError(400, "Subject and message body are required");
  }

  const lead = await Lead.findById(id);
  if (!lead) throw new ApiError(404, "Lead not found");

  const recipient = (to || lead.email || "").trim();
  if (!recipient) {
    throw new ApiError(400, "Lead has no email address");
  }

  const renderedSubject = fillTemplate(subject, lead);
  const renderedBody = fillTemplate(body, lead);
  const result = await sendEmail({ to: recipient, subject: renderedSubject, text: renderedBody });

  const now = new Date();
  lead.activity.push({
    t: now,
    k: "em",
    x: `Email sent: "${renderedSubject}"`,
  });

  if (lead.status === "New") {
    lead.status = "Contacted";
    lead.activity.push({
      t: now,
      k: "st",
      x: "Status changed to Contacted",
    });
  }

  await lead.save();
  await recordActivityLog({
    t: now,
    k: "em",
    x: `Manual email → ${lead.name}`,
    leadRef: lead.ref,
    actor: actor?.name || "Staff",
  });

  await recordAuditLog({
    actor,
    action: "EMAIL",
    resource: "Lead",
    resourceId: lead._id.toString(),
    summary: `Sent email "${renderedSubject}" to ${lead.ref} (${recipient})`,
    ip,
  });

  return { lead: lead.toObject(), dispatch: result };
};

export const sendWhatsAppToLeadService = async (id, payload, actor = null, ip = "") => {
  const rawBody = payload?.body ?? payload?.message;
  if (!rawBody?.trim()) {
    throw new ApiError(400, "WhatsApp message body is required");
  }

  const lead = await Lead.findById(id);
  if (!lead) throw new ApiError(404, "Lead not found");

  const config = await getAutomationConfigService();
  const renderedBody = fillTemplate(rawBody, lead);

  const dispatch = await sendWhatsAppMessage({
    phone: lead.phone,
    body: renderedBody,
    provider: config.whatsapp?.provider,
    apiKey: config.whatsapp?.apiKey,
    template: config.whatsapp?.template,
  });

  const now = new Date();
  lead.activity.push({
    t: now,
    k: "wa",
    x: "WhatsApp sent manually",
  });
  await lead.save();

  await recordActivityLog({
    t: now,
    k: "wa",
    x: `Manual WhatsApp → ${lead.name}`,
    leadRef: lead.ref,
    actor: actor?.name || "Staff",
  });

  await recordAuditLog({
    actor,
    action: "WHATSAPP",
    resource: "Lead",
    resourceId: lead._id.toString(),
    summary: `Sent WhatsApp message to ${lead.ref} (${lead.phone})`,
    ip,
  });

  return { lead: lead.toObject(), dispatch };
};

export const sendBulkEmailToLeadsService = async ({ ids = [], subject, body }, actor = null, ip = "") => {
  if (!Array.isArray(ids) || !ids.length) {
    throw new ApiError(400, "Select at least one lead");
  }
  if (!subject?.trim() || !body?.trim()) {
    throw new ApiError(400, "Subject and message body are required");
  }

  const leads = await Lead.find({ _id: { $in: ids } });
  const now = new Date();
  let sentCount = 0;

  for (const lead of leads) {
    if (!lead.email) continue;
    const renderedSubject = fillTemplate(subject, lead);
    const renderedBody = fillTemplate(body, lead);

    await sendEmail({ to: lead.email, subject: renderedSubject, text: renderedBody });
    lead.activity.push({
      t: now,
      k: "em",
      x: `Email sent: "${renderedSubject}"`,
    });
    await lead.save();
    sentCount += 1;
  }

  await recordActivityLog({
    t: now,
    k: "em",
    x: `Bulk email → ${sentCount} leads`,
    actor: actor?.name || "Staff",
  });

  await recordAuditLog({
    actor,
    action: "BULK_EMAIL",
    resource: "Lead",
    summary: `Sent bulk email to ${sentCount} lead(s)`,
    after: { ids, sentCount },
    ip,
  });

  return { sentCount, totalSelected: leads.length };
};

export const exportLeadsBufferService = async ({ format = "xlsx", filters = {}, ids = [] }, actor = null, ip = "") => {
  const query = Array.isArray(ids) && ids.length
    ? { _id: { $in: ids } }
    : buildLeadFilter(filters, actor);

  const leads = await Lead.find(query).sort({ created: -1 }).lean();
  const rows = leads.map((l) => ({
    Ref: l.ref,
    Received: new Date(l.created).toLocaleString("en-IN"),
    Name: l.name,
    Phone: l.phone,
    Email: l.email,
    Service: l.service,
    Area: l.area,
    Source: l.source,
    Status: l.status,
    Owner: l.owner,
    NRI: l.nri ? "Yes" : "No",
    ValueINR: l.value || 0,
    Message: l.message,
  }));

  await recordAuditLog({
    actor,
    action: "EXPORT",
    resource: "Lead",
    summary: `Exported ${rows.length} lead(s) as ${format.toUpperCase()}`,
    ip,
  });

  const stamp = new Date().toISOString().slice(0, 10);

  if (format === "csv") {
    const headers = rows.length ? Object.keys(rows[0]) : ["Ref", "Name", "Phone"];
    const csv =
      "\uFEFF" +
      [headers, ...rows.map((r) => headers.map((k) => r[k]))]
        .map((row) => row.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
        .join("\r\n");

    return {
      buffer: Buffer.from(csv, "utf8"),
      filename: `imac-leads-${stamp}.csv`,
      contentType: "text/csv; charset=utf-8",
    };
  }

  const ws = XLSX.utils.json_to_sheet(rows);
  if (rows.length) {
    ws["!cols"] = Object.keys(rows[0]).map((k) => ({
      wch: k === "Message" ? 50 : k === "Email" ? 28 : 16,
    }));
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Leads");
  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  return {
    buffer,
    filename: `imac-leads-${stamp}.xlsx`,
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
};
