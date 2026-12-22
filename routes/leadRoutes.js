import express from "express";
import {
  addLeadComment,
  bulkAssignLeadOwner,
  bulkUpdateLeadStatus,
  createAdminLead,
  deleteLead,
  deleteLeadComment,
  exportLeads,
  getLeadById,
  listLeads,
  sendBulkEmailToLeads,
  sendEmailToLead,
  sendWhatsAppToLead,
  updateLead,
  updateLeadComment,
} from "../controller/leadController.js";
import { initiateCallToLead, syncExotelCalls } from "../controller/exotelController.js";
import { requireAccess, verifyAuthToken } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.use(verifyAuthToken);

router.get("/", requireAccess("leads", "read"), listLeads);
router.post("/exotel/sync", requireAccess("leads", "read"), syncExotelCalls);
router.post("/", requireAccess("leads", "write"), createAdminLead);
router.get("/export", requireAccess("leads", "read"), (req, res, next) => {
  if (req.user.role === "employee" && req.user.permissions?.commentsOnly) {
    return res.status(403).json({
      success: false,
      message: "Forbidden: Employees cannot export leads",
    });
  }
  return exportLeads(req, res, next);
});

router.patch("/bulk/status", requireAccess("leads", "modify"), bulkUpdateLeadStatus);
router.patch("/bulk/assign", requireAccess("leads", "modify"), bulkAssignLeadOwner);
router.post("/bulk/email", requireAccess("leads", "modify"), sendBulkEmailToLeads);

router.get("/:id", requireAccess("leads", "read"), getLeadById);
router.patch("/:id", requireAccess("leads", "modify"), updateLead);
router.delete("/:id", requireAccess("leads", "delete"), deleteLead);

router.post("/:id/comments", requireAccess("leads", "comment"), addLeadComment);
router.patch("/:id/comments/:commentId", requireAccess("leads", "comment"), updateLeadComment);
router.delete("/:id/comments/:commentId", requireAccess("leads", "delete"), deleteLeadComment);

router.post("/:id/email", requireAccess("leads", "modify"), sendEmailToLead);
router.post("/:id/whatsapp", requireAccess("leads", "modify"), sendWhatsAppToLead);
router.post("/:id/call", requireAccess("leads", "modify"), initiateCallToLead);

export default router;
