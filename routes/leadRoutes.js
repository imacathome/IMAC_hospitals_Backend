import express from "express";
import {
  bulkAssignLeadOwner,
  bulkUpdateLeadStatus,
  createAdminLead,
  deleteLead,
  exportLeads,
  getLeadById,
  listLeads,
  sendBulkEmailToLeads,
  sendEmailToLead,
  sendWhatsAppToLead,
  updateLead,
} from "../controller/leadController.js";
import { verifyAdminToken } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.use(verifyAdminToken);

router.get("/", listLeads);
router.post("/", createAdminLead);
router.get("/export", exportLeads);

router.patch("/bulk/status", bulkUpdateLeadStatus);
router.patch("/bulk/assign", bulkAssignLeadOwner);
router.post("/bulk/email", sendBulkEmailToLeads);

router.get("/:id", getLeadById);
router.patch("/:id", updateLead);
router.delete("/:id", deleteLead);

router.post("/:id/email", sendEmailToLead);
router.post("/:id/whatsapp", sendWhatsAppToLead);

export default router;
