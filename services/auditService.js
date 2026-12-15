import AuditLog from "../models/auditLog.js";
import logger from "../utils/logger.js";

/**
 * Persist an immutable audit trail entry for security and compliance tracking.
 */
export const recordAuditLog = async ({
  actor = null,
  action,
  resource,
  resourceId = "",
  summary,
  before = null,
  after = null,
  ip = "",
}) => {
  try {
    return await AuditLog.create({
      actorId: actor?.id || actor?._id?.toString?.() || "system",
      actorName: actor?.name || "System",
      actorEmail: actor?.email || "",
      actorRole: actor?.role || "system",
      action,
      resource,
      resourceId: resourceId ? String(resourceId) : "",
      summary,
      before,
      after,
      ip,
    });
  } catch (error) {
    logger.error("Failed to persist audit log", {
      action,
      resource,
      error: error.message,
    });
    return null;
  }
};

export const listAuditLogsService = async (filters = {}) => {
  const query = {};
  if (filters.actorRole) query.actorRole = filters.actorRole;
  if (filters.resource) query.resource = filters.resource;
  if (filters.action) query.action = filters.action;

  if (filters.from || filters.to) {
    query.createdAt = {};
    if (filters.from) query.createdAt.$gte = new Date(filters.from);
    if (filters.to) query.createdAt.$lte = new Date(filters.to);
  }

  if (filters.q && String(filters.q).trim()) {
    const regex = new RegExp(
      String(filters.q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    );
    query.$or = [
      { actorName: regex },
      { actorEmail: regex },
      { summary: regex },
      { resourceId: regex },
    ];
  }

  const limit = Math.min(200, Math.max(1, Number(filters.limit) || 80));
  return AuditLog.find(query).sort({ createdAt: -1 }).limit(limit).lean();
};
