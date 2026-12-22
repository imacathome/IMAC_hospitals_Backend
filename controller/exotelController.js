import {
  handleExotelWebhookService,
  initiateCallToLeadService,
  syncExotelCallsService,
  triggerWebsiteCallLeadService,
} from "../services/exotelService.js";
import { getExotelConfig } from "../utils/exotelClient.js";

export const triggerWebsiteCallLead = async (req, res, next) => {
  try {
    const result = await triggerWebsiteCallLeadService(req.body, req.ip || "");
    const message = result.callTriggered
      ? `Connecting your call now! Reference: ${result.ref}. Our care coordinator's phone will ring in a few seconds.`
      : `Thank you! Reference: ${result.ref}. We saved your number and a care coordinator will call you shortly.`;

    return res.status(201).json({
      success: true,
      message,
      response: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const initiateCallToLead = async (req, res, next) => {
  try {
    const result = await initiateCallToLeadService(
      req.params.id,
      req.body,
      req.user,
      req.ip || ""
    );
    return res.status(200).json({
      success: true,
      message: result.call.simulated
        ? "Exotel call logged (simulated mode)"
        : "Exotel call initiated — your coordinator phone will ring first",
      response: result.lead,
      call: result.call,
    });
  } catch (error) {
    return next(error);
  }
};

export const exotelIncomingWebhook = async (req, res) => {
  try {
    const payload = { ...(req.query || {}), ...(req.body || {}) };
    const result = await handleExotelWebhookService(payload, "incoming");
    return res.status(200).json({ success: true, response: result });
  } catch (error) {
    return res.status(200).json({ success: false, message: error.message });
  }
};

export const exotelStatusWebhook = async (req, res) => {
  try {
    const payload = { ...(req.query || {}), ...(req.body || {}) };
    const result = await handleExotelWebhookService(payload, "status");
    return res.status(200).json({ success: true, response: result });
  } catch (error) {
    return res.status(200).json({ success: false, message: error.message });
  }
};

export const getPublicExotelMeta = async (req, res) => {
  const cfg = getExotelConfig();
  return res.status(200).json({
    success: true,
    response: {
      configured: cfg.configured,
      callerId: cfg.callerId,
    },
  });
};

export const syncExotelCalls = async (req, res, next) => {
  try {
    const result = await syncExotelCallsService({
      pageSize: Number(req.body?.pageSize) || 25,
      triggerAutomations: false,
      force: true,
    });
    return res.status(200).json({
      success: true,
      message: `Exotel sync complete (${result.created || 0} new, ${result.updated || 0} updated)`,
      response: result,
    });
  } catch (error) {
    return next(error);
  }
};
