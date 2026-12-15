import express from "express";
import { rateLimit } from "express-rate-limit";
import {
  changePassword,
  createUser,
  getCurrentUser,
  listUsers,
  loginUser,
  logoutUser,
  refreshToken,
  resetUserPassword,
  updateUser,
} from "../controller/authController.js";
import { requireRole, verifyAuthToken } from "../middlewares/authMiddleware.js";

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

router.post("/login", loginRateLimiter, loginUser);
router.post("/refresh", refreshToken);
router.post("/logout", logoutUser);
router.get("/me", verifyAuthToken, getCurrentUser);
router.post("/change-password", verifyAuthToken, changePassword);

/* Super User only — no public sign-up */
router.get("/users", verifyAuthToken, requireRole("super_user"), listUsers);
router.post("/users", verifyAuthToken, requireRole("super_user"), createUser);
router.patch("/users/:id", verifyAuthToken, requireRole("super_user"), updateUser);
router.post("/users/:id/reset-password", verifyAuthToken, requireRole("super_user"), resetUserPassword);

export default router;
