import express from "express";
import { getDashboardSummary } from "../controller/dashboardController.js";
import { verifyAdminToken } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.get("/summary", verifyAdminToken, getDashboardSummary);

export default router;
