import crypto from "crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { ApiError } from "../utils/apiError.js";
import logger from "../utils/logger.js";

const JWT_OPTIONS = {
  algorithm: "HS256",
  issuer: "imac-backend",
  audience: "imac-cms",
};

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

// In-memory brute-force lockout & revoked refresh-token store
const failedAttempts = new Map();
const revokedRefreshJtis = new Set();

export const getAdminConfig = () => ({
  id: "admin-primary",
  name: process.env.ADMIN_NAME || "Kshitij N.",
  initials: process.env.ADMIN_INITIALS || "KN",
  email: String(process.env.ADMIN_EMAIL || "kshitij@imacathome.co.in")
    .trim()
    .toLowerCase(),
  role: "Admin",
  access: "Full CMS, automations, leads & exports",
});

const constantTimeEqual = (a, b) => {
  const hashA = crypto.createHash("sha256").update(String(a)).digest();
  const hashB = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
};

const verifyAdminPassword = async (plainPassword) => {
  const hash = process.env.ADMIN_PASSWORD_HASH;
  if (hash) {
    return bcrypt.compare(String(plainPassword), hash);
  }
  const configuredPassword = process.env.ADMIN_PASSWORD || "imac@2026";
  return constantTimeEqual(plainPassword, configuredPassword);
};

const assertNotLockedOut = (key) => {
  const record = failedAttempts.get(key);
  if (!record) return;
  if (record.lockedUntil && record.lockedUntil > Date.now()) {
    const minsLeft = Math.ceil((record.lockedUntil - Date.now()) / 60000);
    throw new ApiError(
      429,
      `Too many failed sign-in attempts. Try again in ${minsLeft} minute(s).`
    );
  }
  if (record.lockedUntil && record.lockedUntil <= Date.now()) {
    failedAttempts.delete(key);
  }
};

const recordFailedAttempt = (key) => {
  const prev = failedAttempts.get(key) || { count: 0, lockedUntil: null };
  const nextCount = prev.count + 1;
  if (nextCount >= MAX_FAILED_ATTEMPTS) {
    failedAttempts.set(key, {
      count: nextCount,
      lockedUntil: Date.now() + LOCKOUT_WINDOW_MS,
    });
  } else {
    failedAttempts.set(key, { count: nextCount, lockedUntil: null });
  }
};

const signAccessToken = (admin) =>
  jwt.sign(
    {
      sub: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
      type: "access",
    },
    process.env.JWT_ACCESS_SECRET,
    { ...JWT_OPTIONS, expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "1h" }
  );

const signRefreshToken = (admin) =>
  jwt.sign(
    {
      sub: admin.id,
      email: admin.email,
      role: admin.role,
      type: "refresh",
      jti: crypto.randomUUID(),
    },
    process.env.JWT_REFRESH_SECRET,
    { ...JWT_OPTIONS, expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d" }
  );

/**
 * Authenticate the single hardcoded admin using email and password.
 */
export const loginAdminService = async ({ email, password, clientKey = "global" }) => {
  if (!email || !password) {
    throw new ApiError(400, "Work email and password are required");
  }

  assertNotLockedOut(clientKey);

  const admin = getAdminConfig();
  const normalizedEmail = String(email).trim().toLowerCase();

  const emailMatches = constantTimeEqual(normalizedEmail, admin.email);
  const passwordMatches = await verifyAdminPassword(password);

  if (!emailMatches || !passwordMatches) {
    recordFailedAttempt(clientKey);
    logger.warn("Failed admin sign-in attempt", { email: normalizedEmail, clientKey });
    throw new ApiError(401, "Invalid email or password");
  }

  failedAttempts.delete(clientKey);
  logger.info("Admin signed in", { email: admin.email });

  return {
    accessToken: signAccessToken(admin),
    refreshToken: signRefreshToken(admin),
    admin,
  };
};

/**
 * Issue a new access token from a valid, non-revoked refresh token.
 */
export const refreshAdminTokenService = async (refreshToken) => {
  if (!refreshToken) {
    throw new ApiError(401, "Refresh token missing");
  }

  let decoded;
  try {
    decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET, {
      algorithms: ["HS256"],
      issuer: JWT_OPTIONS.issuer,
      audience: JWT_OPTIONS.audience,
    });
  } catch {
    throw new ApiError(403, "Invalid or expired refresh token");
  }

  const admin = getAdminConfig();
  if (
    decoded.type !== "refresh" ||
    decoded.role !== "Admin" ||
    decoded.email !== admin.email ||
    (decoded.jti && revokedRefreshJtis.has(decoded.jti))
  ) {
    throw new ApiError(403, "Refresh token is no longer valid");
  }

  return {
    accessToken: signAccessToken(admin),
    admin,
  };
};

/**
 * Revoke the active refresh token on sign-out.
 */
export const logoutAdminService = (refreshToken) => {
  if (!refreshToken) return;
  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET, {
      algorithms: ["HS256"],
      issuer: JWT_OPTIONS.issuer,
      audience: JWT_OPTIONS.audience,
    });
    if (decoded?.jti) {
      revokedRefreshJtis.add(decoded.jti);
    }
  } catch {
    // Ignore already expired/invalid tokens during logout
  }
};
