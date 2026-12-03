import express from "express";
import { rateLimit } from "express-rate-limit";
import {
  getCurrentAdmin,
  loginAdmin,
  logoutAdmin,
  refreshToken,
} from "../controller/authController.js";
import { verifyAdminToken } from "../middlewares/authMiddleware.js";

const router = express.Router();

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    status: 429,
    message: "Too many sign-in attempts from this IP. Please try again in 15 minutes.",
  },
});

router.post("/login", loginRateLimiter, loginAdmin);
router.post("/refresh", refreshToken);
router.post("/logout", logoutAdmin);
router.get("/me", verifyAdminToken, getCurrentAdmin);

export default router;
