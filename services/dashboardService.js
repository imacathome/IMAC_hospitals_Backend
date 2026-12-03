import Lead, { LEAD_SOURCES, LEAD_STATUSES } from "../models/lead.js";
import Service from "../models/service.js";
import Area from "../models/area.js";
import ActivityLog from "../models/activityLog.js";

/**
 * Compute Dashboard KPIs, pipeline funnel, breakdown counts, and recent automation activity.
 */
export const getDashboardSummaryService = async () => {
  const now = Date.now();
  const dayMs = 86400000;
  const sevenDaysAgo = new Date(now - 7 * dayMs);
  const fourteenDaysAgo = new Date(now - 14 * dayMs);

  const [leads, services, areas, recentLogs] = await Promise.all([
    Lead.find().sort({ created: -1 }).lean(),
    Service.find().sort({ order: 1, title: 1 }).lean(),
    Area.find().sort({ order: 1, name: 1 }).lean(),
    ActivityLog.find({ k: { $ne: "cms" } }).sort({ t: -1 }).limit(10).lean(),
  ]);

  const in7 = leads.filter((l) => new Date(l.created) >= sevenDaysAgo);
  const prev7 = leads.filter((l) => {
    const t = new Date(l.created);
    return t >= fourteenDaysAgo && t < sevenDaysAgo;
  });

  const deltaPct = prev7.length
    ? Math.round(((in7.length - prev7.length) / prev7.length) * 100)
    : 0;

  const newLeads = leads.filter((l) => l.status === "New");
  const convertedLeads = leads.filter((l) => l.status === "Converted");
  const conversionRate = leads.length
    ? Math.round((convertedLeads.length / leads.length) * 100)
    : 0;
  const bookedValue = convertedLeads.reduce((sum, l) => sum + (Number(l.value) || 0), 0);

  const oldestNew = newLeads.length
    ? [...newLeads].sort((a, b) => new Date(a.created) - new Date(b.created))[0].created
    : null;

  const groupCounts = (key, allowedKeys) => {
    const counts = {};
    for (const item of allowedKeys) counts[item] = 0;
    for (const lead of leads) {
      const k = lead[key] || "Other";
      counts[k] = (counts[k] || 0) + 1;
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([label, count]) => ({ label, count }));
  };

  const pipeline = LEAD_STATUSES.map((status) => ({
    label: status,
    count: leads.filter((l) => l.status === status).length,
  }));

  return {
    kpis: {
      leadsLast7Days: in7.length,
      leadsPrev7Days: prev7.length,
      deltaPct,
      awaitingFirstCall: newLeads.length,
      oldestNewCreated: oldestNew,
      conversionRate,
      convertedCount: convertedLeads.length,
      totalLeads: leads.length,
      bookedValue,
    },
    newLeadsToCall: newLeads.slice(0, 6),
    pipeline,
    byService: groupCounts(
      "service",
      services.map((s) => s.title)
    ),
    byArea: groupCounts(
      "area",
      areas.map((a) => a.name)
    ),
    bySource: groupCounts("source", LEAD_SOURCES),
    recentAutomationActivity: recentLogs,
  };
};
