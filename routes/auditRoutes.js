import express from "express";
import { listAuditLogs } from "../controller/auditController.js";
import { requireAccess, verifyAuthToken } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.use(verifyAuthToken);
router.get("/", requireAccess("audit", "read"), listAuditLogs);

export default router;
