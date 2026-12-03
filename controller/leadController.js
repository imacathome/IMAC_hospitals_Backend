import {
  bulkAssignLeadOwnerService,
  bulkUpdateLeadStatusService,
  createLeadService,
  deleteLeadService,
  exportLeadsBufferService,
  getLeadByIdService,
  listLeadsService,
  sendBulkEmailToLeadsService,
  sendEmailToLeadService,
  sendWhatsAppToLeadService,
  updateLeadService,
} from "../services/leadService.js";

export const createPublicLead = async (req, res, next) => {
  try {
    const lead = await createLeadService({
      ...req.body,
      source: req.body.source || "Website form",
    });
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
    const lead = await createLeadService(req.body);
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
    const data = await listLeadsService(req.query);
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
    const lead = await getLeadByIdService(req.params.id);
    return res.status(200).json({ success: true, response: lead });
  } catch (error) {
    return next(error);
  }
};

export const updateLead = async (req, res, next) => {
  try {
    const updated = await updateLeadService(req.params.id, req.body, req.staff?.name);
    return res.status(200).json({
      success: true,
      message: "Lead updated",
      response: updated,
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteLead = async (req, res, next) => {
  try {
    await deleteLeadService(req.params.id);
    return res.status(200).json({ success: true, message: "Lead deleted" });
  } catch (error) {
    return next(error);
  }
};

export const bulkUpdateLeadStatus = async (req, res, next) => {
  try {
    const { ids, status } = req.body;
    const result = await bulkUpdateLeadStatusService(ids, status, req.staff?.name);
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
    const result = await bulkAssignLeadOwnerService(ids, owner);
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
    const result = await sendEmailToLeadService(req.params.id, req.body, req.staff?.name);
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
    const result = await sendWhatsAppToLeadService(req.params.id, req.body, req.staff?.name);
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
    const result = await sendBulkEmailToLeadsService(req.body, req.staff?.name);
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
    const { buffer, filename, contentType } = await exportLeadsBufferService({
      format,
      filters: req.query,
      ids,
    });

    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    return res.send(buffer);
  } catch (error) {
    return next(error);
  }
};
