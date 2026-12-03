import jwt from "jsonwebtoken";
import { ApiError } from "../utils/apiError.js";
import { getAdminConfig } from "../services/authService.js";

/**
 * Verify JWT access token for the single hardcoded Admin.
 */
export const verifyAdminToken = (req, res, next) => {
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

    const admin = getAdminConfig();
    if (
      decoded.type !== "access" ||
      decoded.role !== "Admin" ||
      decoded.email !== admin.email
    ) {
      return next(new ApiError(403, "Forbidden: Admin access required"));
    }

    const actor = {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      initials: admin.initials,
      role: admin.role,
    };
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
