import express from "express";
import { getDashboardSummary } from "../controller/dashboardController.js";
import { requireAccess, verifyAuthToken } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.get("/summary", verifyAuthToken, requireAccess("dashboard", "read"), getDashboardSummary);

export default router;
