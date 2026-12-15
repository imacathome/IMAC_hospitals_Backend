import {
  getAutomationConfigService,
  runPendingFollowUpsService,
  updateAutomationConfigService,
} from "../services/automationService.js";
import { createLeadService } from "../services/leadService.js";
import Service from "../models/service.js";
import Area from "../models/area.js";

export const getAutomations = async (req, res, next) => {
  try {
    const config = await getAutomationConfigService();
    return res.status(200).json({ success: true, response: config });
  } catch (error) {
    return next(error);
  }
};

export const updateAutomations = async (req, res, next) => {
  try {
    const updated = await updateAutomationConfigService(req.body, req.user, req.ip || "");
    return res.status(200).json({
      success: true,
      message: "Automations saved",
      response: updated,
    });
  } catch (error) {
    return next(error);
  }
};

export const sendTestLead = async (req, res, next) => {
  try {
    const [firstService, firstArea] = await Promise.all([
      Service.findOne({ status: "Published" }).sort({ order: 1 }).lean(),
      Area.findOne({ status: "Published" }).sort({ order: 1 }).lean(),
    ]);

    const lead = await createLeadService(
      {
        name: "Test Lead",
        phone: "+91 90000 00000",
        email: req.body?.email || "test@example.com",
        service: firstService?.title || "Nursing care at home",
        area: firstArea?.name || "Thane",
        source: "Website form",
        message: "Test from automations screen",
      },
      req.user,
      req.ip || ""
    );

    return res.status(201).json({
      success: true,
      message: `${lead.ref} created · enabled steps logged`,
      response: lead,
    });
  } catch (error) {
    return next(error);
  }
};

export const runFollowUps = async (req, res, next) => {
  try {
    const result = await runPendingFollowUpsService();
    return res.status(200).json({
      success: true,
      response: result,
    });
  } catch (error) {
    return next(error);
  }
};
