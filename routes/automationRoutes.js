import express from "express";
import {
  getAutomations,
  runFollowUps,
  sendTestLead,
  updateAutomations,
} from "../controller/automationController.js";
import { verifyAdminToken } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.use(verifyAdminToken);

router.get("/", getAutomations);
router.put("/", updateAutomations);
router.post("/test-lead", sendTestLead);
router.post("/run-followups", runFollowUps);

export default router;
