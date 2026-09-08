const Analytics = require("../models/Analytics");
const DailyPoints = require("../models/DailyPoints");
const Subject = require("../models/Subject");
const TestResult = require("../models/TestResult");
const { sendSuccess, sendError } = require("../utils/apiResponse");

// GET /api/analytics
// Returns the last 8 weeks of analytics for the charts
const getAnalytics = async (req, res) => {
  try {
    const studentId = req.user._id;

    // ── Weekly progress (last 8 weeks from DB)
    const weeklyData = await Analytics.find({ studentId })
      .sort({ weekStart: -1 })
      .limit(8)
      .select("weekLabel avgScore totalStudyHours");

    const weeklyProgress = weeklyData.reverse().map((w) => ({
      week: w.weekLabel,
      score: w.avgScore,
      hours: w.totalStudyHours,
    }));

    // ── Subject mastery (live from Subject collection)
    const subjects = await Subject.find({ studentId });
    const subjectMastery = subjects.map((s) => ({
      subject: s.name,
      mastery: s.mastery,
      trend: s.trend,
      delta: s.trend === "rising" ? "+5%" : s.trend === "dropping" ? "-3%" : "0%",
    }));

    // ── Activity distribution (from DailyPoints, last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const dp = await DailyPoints.find({
      studentId,
      date: { $gte: thirtyDaysAgo.toISOString().split("T")[0] },
    });

    const totals = dp.reduce(
      (acc, d) => {
        acc.study += d.breakdown.study || 0;
        acc.test += d.breakdown.test || 0;
        acc.assignment += d.breakdown.assignment || 0;
        acc.personal += d.breakdown.personal || 0;
        acc.totalHours += d.studyHours || 0;
        return acc;
      },
      { study: 0, test: 0, assignment: 0, personal: 0, totalHours: 0 }
    );

    const total = totals.study + totals.test + totals.assignment + totals.personal || 1;
    const activityDistribution = [
      { name: "Study", value: Math.round((totals.study / total) * 100), hours: totals.totalHours * 0.6, color: "#6366f1" },
      { name: "Tests", value: Math.round((totals.test / total) * 100), hours: totals.totalHours * 0.2, color: "#f59e0b" },
      { name: "Revision", value: Math.round((totals.assignment / total) * 100), hours: totals.totalHours * 0.15, color: "#10b981" },
      { name: "Other", value: Math.round((totals.personal / total) * 100), hours: totals.totalHours * 0.05, color: "#8b5cf6" },
    ];

    // ── Daily activity this week (Mon-Sun)
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const thisWeekData = dp.slice(-7);
    const dailyActivity = days.map((day, i) => ({
      day,
      hours: thisWeekData[i]?.studyHours || 0,
      accuracy: 0, // would need test results per day to compute
    }));

    // ── Concept progress (weak clusters from subjects)
    const conceptProgress = subjects.flatMap((s) =>
      s.weakClusters.slice(0, 2).map((topic) => ({
        topic,
        progress: Math.max(10, s.mastery - 20),
        status: s.mastery >= 75 ? "good" : "weak",
      }))
    );

    return sendSuccess(res, 200, "Analytics data", {
      weeklyProgress,
      subjectMastery,
      activityDistribution,
      dailyActivity,
      conceptProgress,
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

module.exports = { getAnalytics };
