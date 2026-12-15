import { listAuditLogsService } from "../services/auditService.js";

export const listAuditLogs = async (req, res, next) => {
  try {
    const logs = await listAuditLogsService(req.query);
    return res.status(200).json({
      success: true,
      response: logs,
    });
  } catch (error) {
    return next(error);
  }
};
