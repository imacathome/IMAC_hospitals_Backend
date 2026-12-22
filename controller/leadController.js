import {
  addLeadCommentService,
  bulkAssignLeadOwnerService,
  bulkUpdateLeadStatusService,
  createLeadService,
  deleteLeadCommentService,
  deleteLeadService,
  exportLeadsBufferService,
  getLeadByIdService,
  listLeadsService,
  sendBulkEmailToLeadsService,
  sendEmailToLeadService,
  sendWhatsAppToLeadService,
  updateLeadCommentService,
  updateLeadService,
} from "../services/leadService.js";
import { syncExotelCallsService } from "../services/exotelService.js";

export const createPublicLead = async (req, res, next) => {
  try {
    const lead = await createLeadService(
      {
        ...req.body,
        source: req.body.source || "Website form",
      },
      null,
      req.ip || ""
    );
    return res.status(201).json({
      success: true,
      message: `Thank you. Your reference is ${lead.ref}. We'll call you shortly.`,
      response: {
        ref: lead.ref,
        service: lead.service,
        area: lead.area,
        created: lead.created,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const createAdminLead = async (req, res, next) => {
  try {
    const lead = await createLeadService(req.body, req.user, req.ip || "");
    return res.status(201).json({
      success: true,
      message: `Lead ${lead.ref} added`,
      response: lead,
    });
  } catch (error) {
    return next(error);
  }
};

export const listLeads = async (req, res, next) => {
  try {
    await Promise.race([
      syncExotelCallsService({ pageSize: 25, triggerAutomations: false }),
      new Promise((resolve) => setTimeout(resolve, 2500)),
    ]).catch(() => null);
    const data = await listLeadsService(req.query, req.user);
    return res.status(200).json({
      success: true,
      response: data.leads,
      statusCounts: data.statusCounts,
    });
  } catch (error) {
    return next(error);
  }
};

export const getLeadById = async (req, res, next) => {
  try {
    const lead = await getLeadByIdService(req.params.id, req.user);
    return res.status(200).json({ success: true, response: lead });
  } catch (error) {
    return next(error);
  }
};

export const updateLead = async (req, res, next) => {
  try {
    const updated = await updateLeadService(req.params.id, req.body, req.user, req.ip || "");
    return res.status(200).json({
      success: true,
      message: "Lead updated",
      response: updated,
    });
  } catch (error) {
    return next(error);
  }
};

export const addLeadComment = async (req, res, next) => {
  try {
    const updated = await addLeadCommentService(req.params.id, req.body, req.user, req.ip || "");
    return res.status(201).json({
      success: true,
      message: "Comment added",
      response: updated,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateLeadComment = async (req, res, next) => {
  try {
    const updated = await updateLeadCommentService(
      req.params.id,
      req.params.commentId,
      req.body,
      req.user,
      req.ip || ""
    );
    return res.status(200).json({
      success: true,
      message: "Comment updated",
      response: updated,
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteLeadComment = async (req, res, next) => {
  try {
    const updated = await deleteLeadCommentService(
      req.params.id,
      req.params.commentId,
      req.user,
      req.ip || ""
    );
    return res.status(200).json({
      success: true,
      message: "Comment deleted",
      response: updated,
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteLead = async (req, res, next) => {
  try {
    await deleteLeadService(req.params.id, req.user, req.ip || "");
    return res.status(200).json({ success: true, message: "Lead deleted" });
  } catch (error) {
    return next(error);
  }
};

export const bulkUpdateLeadStatus = async (req, res, next) => {
  try {
    const { ids, status } = req.body;
    const result = await bulkUpdateLeadStatusService(ids, status, req.user, req.ip || "");
    return res.status(200).json({
      success: true,
      message: `${result.updatedCount} leads marked ${status}`,
      response: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const bulkAssignLeadOwner = async (req, res, next) => {
  try {
    const { ids, owner } = req.body;
    const result = await bulkAssignLeadOwnerService(ids, owner, req.user, req.ip || "");
    return res.status(200).json({
      success: true,
      message: `Leads assigned to ${owner}`,
      response: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const sendEmailToLead = async (req, res, next) => {
  try {
    const result = await sendEmailToLeadService(req.params.id, req.body, req.user, req.ip || "");
    return res.status(200).json({
      success: true,
      message: result.dispatch.simulated ? "Email logged (SMTP simulation mode)" : "Email sent",
      response: result.lead,
    });
  } catch (error) {
    return next(error);
  }
};

export const sendWhatsAppToLead = async (req, res, next) => {
  try {
    const result = await sendWhatsAppToLeadService(req.params.id, req.body, req.user, req.ip || "");
    return res.status(200).json({
      success: true,
      message: result.dispatch.simulated ? "WhatsApp logged (simulation mode)" : "WhatsApp sent",
      response: result.lead,
    });
  } catch (error) {
    return next(error);
  }
};

export const sendBulkEmailToLeads = async (req, res, next) => {
  try {
    const result = await sendBulkEmailToLeadsService(req.body, req.user, req.ip || "");
    return res.status(200).json({
      success: true,
      message: `${result.sentCount} emails processed`,
      response: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const exportLeads = async (req, res, next) => {
  try {
    const format = req.query.format === "csv" ? "csv" : "xlsx";
    const ids = req.query.ids ? String(req.query.ids).split(",").filter(Boolean) : [];
    const { buffer, filename, contentType } = await exportLeadsBufferService(
      {
        format,
        filters: req.query,
        ids,
      },
      req.user,
      req.ip || ""
    );

    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    return res.send(buffer);
  } catch (error) {
    return next(error);
  }
};
