import crypto from "crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import User, { APP_MODULES, USER_ROLES } from "../models/user.js";
import { ApiError } from "../utils/apiError.js";
import { sendEmail } from "../utils/emailSender.js";
import { recordAuditLog } from "./auditService.js";
import logger from "../utils/logger.js";

const JWT_OPTIONS = {
  algorithm: "HS256",
  issuer: "imac-backend",
  audience: "imac-cms",
};

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

const failedAttempts = new Map();
const revokedRefreshJtis = new Set();

export const ROLE_DEFAULTS = {
  super_user: {
    permissions: { read: true, write: true, modify: true, delete: true, commentsOnly: false },
    modules: [...APP_MODULES],
    leadVisibility: "all",
  },
  business_head: {
    permissions: { read: true, write: true, modify: true, delete: false, commentsOnly: false },
    modules: ["dashboard", "leads", "blog", "testimonials", "automations", "templates", "settings", "audit"],
    leadVisibility: "all",
  },
  employee: {
    permissions: { read: true, write: false, modify: false, delete: false, commentsOnly: true },
    modules: ["leads"],
    leadVisibility: "all",
  },
};

export const getPrimarySuperUserEmail = () =>
  String(process.env.ADMIN_EMAIL || "kshitij@imacathome.co.in").trim().toLowerCase();

export const getAdminConfig = () => ({
  id: "admin-primary",
  name: process.env.ADMIN_NAME || "Kshitij N.",
  initials: process.env.ADMIN_INITIALS || "KN",
  email: getPrimarySuperUserEmail(),
  role: "super_user",
});

const sanitizeUser = (doc) => {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  delete obj.password;
  obj.id = obj.id || obj._id?.toString();
  return obj;
};

const computeInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "US";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const generateTempPassword = (length = 12) => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#$!";
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
};

const normalizePermissionsAndModules = (role, permissionsInput, modulesInput) => {
  const defaults = ROLE_DEFAULTS[role] || ROLE_DEFAULTS.employee;
  const p = permissionsInput || {};

  if (role === "super_user") {
    return {
      permissions: { ...ROLE_DEFAULTS.super_user.permissions },
      modules: [...APP_MODULES],
    };
  }

  const permissions = {
    read: p.read !== undefined ? Boolean(p.read) : defaults.permissions.read,
    write: p.write !== undefined ? Boolean(p.write) : defaults.permissions.write,
    modify: p.modify !== undefined ? Boolean(p.modify) : defaults.permissions.modify,
    delete: p.delete !== undefined ? Boolean(p.delete) : defaults.permissions.delete,
    commentsOnly:
      p.commentsOnly !== undefined
        ? Boolean(p.commentsOnly)
        : role === "employee" && !p.write && !p.modify && !p.delete,
  };

  const rawModules = Array.isArray(modulesInput) && modulesInput.length
    ? modulesInput
    : defaults.modules;
  const modules = [...new Set(rawModules.filter((m) => APP_MODULES.includes(m)))];
  if (!modules.length) modules.push("leads");

  return { permissions, modules };
};

const formatPermissionSummary = (user) => {
  if (user.role === "super_user") return "Full Read / Write / Modify / Delete access + User Management";
  if (user.role === "employee" && user.permissions?.commentsOnly) {
    return "Leads Read + Add & Update Own Lead Comments";
  }
  const flags = [
    user.permissions?.read ? "Read" : null,
    user.permissions?.write ? "Write" : null,
    user.permissions?.modify ? "Modify" : null,
    user.permissions?.delete ? "Delete" : null,
  ].filter(Boolean);
  return `${flags.join(" / ") || "Read"} across [${(user.modules || []).join(", ")}]`;
};

const sendWelcomeCredentialsEmail = async ({ user, temporaryPassword, isReset = false }) => {
  const cmsUrl = process.env.CMS_URL || "https://imac-hospitals-cms.netlify.app";
  const permSummary = formatPermissionSummary(user);
  const subject = isReset
    ? "Your IMAC At Home Console password has been reset"
    : "Welcome to IMAC At Home Console — Your Login Credentials";

  const text = [
    `Hi ${user.name},`,
    "",
    isReset
      ? "Your IMAC At Home Console password has been reset by the Super User."
      : "Your IMAC At Home Console account has been created by the Super User.",
    "",
    `Sign-in URL: ${cmsUrl}/signin`,
    `Email: ${user.email}`,
    `Role: ${user.role.replace("_", " ")}`,
    `Access: ${permSummary}`,
    `Temporary Password: ${temporaryPassword}`,
    "",
    "For security, please sign in and change your password immediately using the Change Password option (enter this temporary password as your old password).",
    "",
    "Regards,",
    "IMAC At Home Admin Team",
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: auto; color: #1f2937; border: 1px solid #e5e7eb; border-radius: 10px; overflow: hidden;">
      <div style="background: #2F4164; color: #fff; padding: 18px 24px;">
        <h2 style="margin: 0; font-size: 18px;">IMAC At Home Console</h2>
      </div>
      <div style="padding: 24px; line-height: 1.6;">
        <p>Hi <strong>${user.name}</strong>,</p>
        <p>${
          isReset
            ? "Your IMAC At Home Console password has been reset by the Super User."
            : "Your IMAC At Home Console account has been created by the Super User."
        }</p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin: 16px 0;">
          <div><strong>Sign-in URL:</strong> <a href="${cmsUrl}/signin">${cmsUrl}/signin</a></div>
          <div><strong>Email:</strong> ${user.email}</div>
          <div><strong>Role:</strong> ${user.role.replace("_", " ")}</div>
          <div><strong>Permissions:</strong> ${permSummary}</div>
          <div><strong>Temporary Password:</strong> <code style="background:#e2e8f0;padding:2px 6px;border-radius:4px;">${temporaryPassword}</code></div>
        </div>
        <p style="font-size: 13px; color: #475569;">
          Please sign in and update your password using <strong>Change Password</strong> (Old Password + New Password).
        </p>
      </div>
    </div>
  `;

  return sendEmail({ to: user.email, subject, text, html });
};

/**
 * Ensure the primary Super User account exists in MongoDB on startup.
 */
export const ensureSuperUserExists = async () => {
  const email = getPrimarySuperUserEmail();
  const name = process.env.ADMIN_NAME || "Kshitij N.";
  const initials = process.env.ADMIN_INITIALS || "KN";

  const existing = await User.findOne({ email });
  if (!existing) {
    const passwordHash = process.env.ADMIN_PASSWORD_HASH
      ? process.env.ADMIN_PASSWORD_HASH
      : await bcrypt.hash(process.env.ADMIN_PASSWORD || "imac@2026", 10);

    await User.create({
      name,
      initials,
      email,
      password: passwordHash,
      role: "super_user",
      permissions: ROLE_DEFAULTS.super_user.permissions,
      modules: ROLE_DEFAULTS.super_user.modules,
      leadVisibility: "all",
      mustChangePassword: false,
      isActive: true,
      createdBy: "System",
    });
    logger.info("Bootstrapped primary Super User", { email });
    return;
  }

  // Ensure primary Super User retains full super_user privileges and remains active
  if (existing.role !== "super_user" || !existing.isActive) {
    existing.role = "super_user";
    existing.isActive = true;
    existing.permissions = ROLE_DEFAULTS.super_user.permissions;
    existing.modules = ROLE_DEFAULTS.super_user.modules;
    await existing.save();
  }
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

const signAccessToken = (user) =>
  jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
      tokenVersion: user.tokenVersion || 0,
      type: "access",
    },
    process.env.JWT_ACCESS_SECRET,
    { ...JWT_OPTIONS, expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "1h" }
  );

const signRefreshToken = (user) =>
  jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      tokenVersion: user.tokenVersion || 0,
      type: "refresh",
      jti: crypto.randomUUID(),
    },
    process.env.JWT_REFRESH_SECRET,
    { ...JWT_OPTIONS, expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d" }
  );

/**
 * Authenticate an active user (Super User, Business Head, or Employee).
 */
export const loginUserService = async ({ email, password, clientKey = "global", ip = "" }) => {
  if (!email || !password) {
    throw new ApiError(400, "Work email and password are required");
  }

  assertNotLockedOut(clientKey);

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select("+password");

  const validPassword = user ? await bcrypt.compare(String(password), user.password) : false;

  if (!user || !validPassword) {
    recordFailedAttempt(clientKey);
    await recordAuditLog({
      actor: { id: user?._id?.toString() || "unknown", name: user?.name || normalizedEmail, email: normalizedEmail, role: user?.role || "unknown" },
      action: "FAILED_LOGIN",
      resource: "Auth",
      summary: `Failed sign-in attempt for ${normalizedEmail}`,
      ip,
    });
    throw new ApiError(401, "Invalid email or password");
  }

  if (!user.isActive) {
    throw new ApiError(403, "Your account is deactivated. Contact the Super User.");
  }

  failedAttempts.delete(clientKey);
  user.lastLoginAt = new Date();
  await user.save();

  const sanitized = sanitizeUser(user);
  await recordAuditLog({
    actor: sanitized,
    action: "LOGIN",
    resource: "Auth",
    resourceId: sanitized.id,
    summary: `${sanitized.name} (${sanitized.role}) signed in`,
    ip,
  });

  return {
    accessToken: signAccessToken(user),
    refreshToken: signRefreshToken(user),
    user: sanitized,
  };
};

export const refreshUserTokenService = async (refreshToken) => {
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

  if (decoded.type !== "refresh" || (decoded.jti && revokedRefreshJtis.has(decoded.jti))) {
    throw new ApiError(403, "Refresh token is no longer valid");
  }

  const user = await User.findById(decoded.sub);
  if (!user || !user.isActive || (decoded.tokenVersion ?? 0) !== (user.tokenVersion || 0)) {
    throw new ApiError(403, "Refresh token is no longer valid");
  }

  return {
    accessToken: signAccessToken(user),
    user: sanitizeUser(user),
  };
};

export const logoutUserService = (refreshToken) => {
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
    // Ignore expired/invalid tokens on logout
  }
};

export const getUserProfileService = async (userId) => {
  const user = await User.findById(userId).lean();
  if (!user || !user.isActive) {
    throw new ApiError(401, "Account not found or inactive");
  }
  return { ...user, id: user._id.toString() };
};

export const changePasswordService = async (userId, { oldPassword, newPassword }, ip = "") => {
  if (!oldPassword || !newPassword) {
    throw new ApiError(400, "Old password and new password are required");
  }
  if (String(newPassword).length < 8) {
    throw new ApiError(400, "New password must be at least 8 characters");
  }
  if (String(oldPassword) === String(newPassword)) {
    throw new ApiError(400, "New password must be different from the old password");
  }

  const user = await User.findById(userId).select("+password");
  if (!user || !user.isActive) {
    throw new ApiError(404, "User account not found");
  }

  const isOldValid = await bcrypt.compare(String(oldPassword), user.password);
  if (!isOldValid) {
    throw new ApiError(401, "Current (old) password is incorrect");
  }

  user.password = await bcrypt.hash(String(newPassword), 10);
  user.mustChangePassword = false;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();

  const sanitized = sanitizeUser(user);
  await recordAuditLog({
    actor: sanitized,
    action: "CHANGE_PASSWORD",
    resource: "User",
    resourceId: sanitized.id,
    summary: `${sanitized.name} updated their password`,
    ip,
  });

  return {
    accessToken: signAccessToken(user),
    refreshToken: signRefreshToken(user),
    user: sanitized,
  };
};

export const listUsersService = async () => {
  const users = await User.find().sort({ createdAt: 1 }).lean();
  return users.map((u) => ({ ...u, id: u._id.toString() }));
};

export const createUserService = async (payload, actor, ip = "") => {
  const { name, email, role = "employee", permissions, modules, leadVisibility = "all" } = payload;

  if (!name?.trim() || !email?.trim()) {
    throw new ApiError(400, "Name and work email are required");
  }
  if (!USER_ROLES.includes(role)) {
    throw new ApiError(400, "Invalid role specified");
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const exists = await User.exists({ email: normalizedEmail });
  if (exists) {
    throw new ApiError(409, "A user with this email already exists");
  }

  if (payload.password !== undefined && String(payload.password).trim() !== "" && String(payload.password).length < 8) {
    throw new ApiError(400, "Password must be at least 8 characters");
  }

  const temporaryPassword =
    payload.password && String(payload.password).trim().length >= 8
      ? String(payload.password).trim()
      : generateTempPassword(12);

  const hashedPassword = await bcrypt.hash(temporaryPassword, 10);
  const resolved = normalizePermissionsAndModules(role, permissions, modules);

  const created = await User.create({
    name: name.trim(),
    initials: computeInitials(name),
    email: normalizedEmail,
    password: hashedPassword,
    role,
    permissions: resolved.permissions,
    modules: resolved.modules,
    leadVisibility: leadVisibility === "assigned" ? "assigned" : "all",
    mustChangePassword:
      payload.mustChangePassword !== undefined ? Boolean(payload.mustChangePassword) : true,
    isActive: true,
    createdBy: actor?.name || "Super User",
  });

  const sanitized = sanitizeUser(created);
  const emailDispatch = await sendWelcomeCredentialsEmail({
    user: sanitized,
    temporaryPassword,
    isReset: false,
  });

  await recordAuditLog({
    actor,
    action: "USER_CREATE",
    resource: "User",
    resourceId: sanitized.id,
    summary: `Created ${sanitized.role} account for ${sanitized.name} (${sanitized.email})`,
    after: {
      name: sanitized.name,
      email: sanitized.email,
      role: sanitized.role,
      permissions: sanitized.permissions,
      modules: sanitized.modules,
      leadVisibility: sanitized.leadVisibility,
    },
    ip,
  });

  return {
    user: sanitized,
    emailDispatch,
    temporaryPassword,
  };
};

export const updateUserService = async (targetId, payload, actor, ip = "") => {
  const user = await User.findById(targetId);
  if (!user) throw new ApiError(404, "User not found");

  const primaryEmail = getPrimarySuperUserEmail();
  if (user.email === primaryEmail && (payload.isActive === false || (payload.role && payload.role !== "super_user"))) {
    throw new ApiError(400, "Primary Super User cannot be deactivated or demoted");
  }

  const before = {
    name: user.name,
    role: user.role,
    permissions: user.permissions?.toObject ? user.permissions.toObject() : user.permissions,
    modules: [...(user.modules || [])],
    leadVisibility: user.leadVisibility,
    isActive: user.isActive,
  };

  if (payload.name !== undefined && payload.name.trim()) {
    user.name = payload.name.trim();
    user.initials = computeInitials(user.name);
  }

  const nextRole = payload.role && USER_ROLES.includes(payload.role) ? payload.role : user.role;
  user.role = nextRole;

  if (payload.permissions !== undefined || payload.modules !== undefined || payload.role !== undefined) {
    const resolved = normalizePermissionsAndModules(
      nextRole,
      payload.permissions !== undefined ? payload.permissions : user.permissions,
      payload.modules !== undefined ? payload.modules : user.modules
    );
    user.permissions = resolved.permissions;
    user.modules = resolved.modules;
  }

  if (payload.leadVisibility === "all" || payload.leadVisibility === "assigned") {
    user.leadVisibility = payload.leadVisibility;
  }

  let passwordUpdated = false;
  if (payload.password !== undefined && String(payload.password).trim() !== "") {
    if (String(payload.password).trim().length < 8) {
      throw new ApiError(400, "Password must be at least 8 characters");
    }
    user.password = await bcrypt.hash(String(payload.password).trim(), 10);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    passwordUpdated = true;
  }

  if (payload.mustChangePassword !== undefined) {
    user.mustChangePassword = Boolean(payload.mustChangePassword);
  }

  if (payload.isActive !== undefined) {
    const nextActive = Boolean(payload.isActive);
    if (!nextActive && user.isActive) {
      user.tokenVersion = (user.tokenVersion || 0) + 1;
    }
    user.isActive = nextActive;
  }

  await user.save();
  const sanitized = sanitizeUser(user);

  const after = {
    name: sanitized.name,
    role: sanitized.role,
    permissions: sanitized.permissions,
    modules: sanitized.modules,
    leadVisibility: sanitized.leadVisibility,
    isActive: sanitized.isActive,
    ...(passwordUpdated ? { passwordUpdated: true } : {}),
  };

  await recordAuditLog({
    actor,
    action: "USER_UPDATE",
    resource: "User",
    resourceId: sanitized.id,
    summary: `Updated user ${sanitized.name} (${sanitized.role})`,
    before,
    after,
    ip,
  });

  return sanitized;
};

export const resetUserPasswordService = async (targetId, actor, ip = "", customPassword = "") => {
  const user = await User.findById(targetId);
  if (!user) throw new ApiError(404, "User not found");

  if (customPassword && String(customPassword).trim().length < 8) {
    throw new ApiError(400, "Password must be at least 8 characters");
  }

  const temporaryPassword =
    customPassword && String(customPassword).trim().length >= 8
      ? String(customPassword).trim()
      : generateTempPassword(12);
  user.password = await bcrypt.hash(temporaryPassword, 10);
  user.mustChangePassword = true;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();

  const sanitized = sanitizeUser(user);
  const emailDispatch = await sendWelcomeCredentialsEmail({
    user: sanitized,
    temporaryPassword,
    isReset: true,
  });

  await recordAuditLog({
    actor,
    action: "USER_PASSWORD_RESET",
    resource: "User",
    resourceId: sanitized.id,
    summary: `Reset temporary password for ${sanitized.name} (${sanitized.email})`,
    ip,
  });

  return {
    user: sanitized,
    emailDispatch,
    temporaryPassword,
  };
};
