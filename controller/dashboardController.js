import { getDashboardSummaryService } from "../services/dashboardService.js";

export const getDashboardSummary = async (req, res, next) => {
  try {
    const summary = await getDashboardSummaryService();
    return res.status(200).json({
      success: true,
      response: summary,
    });
  } catch (error) {
    return next(error);
  }
};
