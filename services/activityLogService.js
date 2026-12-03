import ActivityLog from "../models/activityLog.js";

/**
 * Record an event in the global CMS & outreach log.
 */
export const recordActivityLog = async ({ k, x, leadRef = "", actor = "System", t = new Date() }) => {
  return ActivityLog.create({ t, k, x, leadRef, actor });
};

/**
 * Retrieve the most recent activity entries.
 */
export const getRecentLogsService = async (limit = 60, kind = "") => {
  const filter = kind ? { k: kind } : {};
  return ActivityLog.find(filter).sort({ t: -1 }).limit(Number(limit) || 60).lean();
};
