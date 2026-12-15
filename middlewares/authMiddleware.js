import jwt from "jsonwebtoken";
import User from "../models/user.js";
import { ApiError } from "../utils/apiError.js";

/**
 * Verify JWT access token and attach the active User + permissions to req.user.
 */
export const verifyAuthToken = async (req, res, next) => {
  let token = null;

  if (req.headers.authorization?.startsWith("Bearer ")) {
    token = req.headers.authorization.split(" ")[1];
  } else if (req.cookies?.imacAccessToken) {
    token = req.cookies.imacAccessToken;
  }

  if (!token) {
    return next(new ApiError(401, "Unauthorized: Missing authentication token"));
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET, {
      algorithms: ["HS256"],
      issuer: "imac-backend",
      audience: "imac-cms",
    });

    if (decoded.type !== "access") {
      return next(new ApiError(401, "Invalid authentication token"));
    }

    const user = await User.findById(decoded.sub).lean();
    if (!user || !user.isActive || (decoded.tokenVersion ?? 0) !== (user.tokenVersion || 0)) {
      return next(new ApiError(401, "Session is no longer valid. Please sign in again."));
    }

    const actor = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      initials: user.initials,
      role: user.role,
      permissions: user.permissions || {},
      modules: user.modules || [],
      leadVisibility: user.leadVisibility || "all",
      mustChangePassword: Boolean(user.mustChangePassword),
    };

    req.user = actor;
    req.admin = actor;
    req.staff = actor;
    return next();
  } catch (err) {
    const msg =
      err.name === "TokenExpiredError"
        ? "Session expired. Please sign in again."
        : "Invalid authentication token";
    return next(new ApiError(401, msg));
  }
};

export const verifyAdminToken = verifyAuthToken;

/**
 * Require one of the specified roles.
 */
export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) {
    return next(new ApiError(401, "Unauthorized"));
  }
  if (!roles.includes(req.user.role)) {
    return next(new ApiError(403, `Forbidden: Requires role (${roles.join(", ")})`));
  }
  return next();
};

/**
 * Require access to a module and CRUD action ("read" | "write" | "modify" | "delete" | "comment").
 * Super User automatically has full R/W/M/D access.
 */
export const requireAccess = (moduleName, action = "read") => (req, res, next) => {
  const user = req.user;
  if (!user) {
    return next(new ApiError(401, "Unauthorized"));
  }

  if (user.role === "super_user") {
    return next();
  }

  if (moduleName && !(user.modules || []).includes(moduleName)) {
    return next(new ApiError(403, `Forbidden: No access to ${moduleName}`));
  }

  const perms = user.permissions || {};

  if (action === "comment") {
    if (moduleName === "leads" && (perms.commentsOnly || perms.write || perms.modify)) {
      return next();
    }
    return next(new ApiError(403, "Forbidden: Comment permission required"));
  }

  if (user.role === "employee" && perms.commentsOnly && action !== "read") {
    return next(
      new ApiError(403, "Forbidden: Employee login can only view leads and manage lead comments")
    );
  }

  if (!perms[action]) {
    return next(
      new ApiError(403, `Forbidden: Missing "${action}" permission for ${moduleName}`)
    );
  }

  return next();
};
