import express from "express";
import {
  getAutomations,
  runFollowUps,
  sendTestLead,
  updateAutomations,
} from "../controller/automationController.js";
import { requireAccess, verifyAuthToken } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.use(verifyAuthToken);

router.get("/", requireAccess("automations", "read"), getAutomations);
router.put("/", requireAccess("automations", "modify"), updateAutomations);
router.post("/test-lead", requireAccess("automations", "write"), sendTestLead);
router.post("/run-followups", requireAccess("automations", "modify"), runFollowUps);

export default router;
