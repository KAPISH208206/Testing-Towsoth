const AIUsageLog = require("../models/AIUsageLog");
const Institution = require("../models/Institution");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const { AI_MODEL } = require("../utils/aiModel");

const MODULE_INFO = {
  "faculty-ai-assistant": {
    name: "Faculty AI Assistant",
    description: "Generates classroom material (quiz questions, explanations, summaries) for a teacher's own subject.",
    gatedBy: "ai-scoring",
  },
  "career-insights": {
    name: "Student Career Insights",
    description: "One-sentence, data-grounded insight on how a student's real academic performance aligns with a career path they're exploring.",
    gatedBy: null,
  },
  "analytics-insights": {
    name: "Admin Analytics Insights",
    description: "2-3 real, data-grounded insights generated from an institution's actual aggregate performance numbers.",
    gatedBy: null,
  },
};

// GET /api/super-admin/ai-usage
// Real replacement for AIControlCenter.tsx's fabricated "5 AI Modules,
// 7.0M requests, GPT-4o / Gemini Pro" content. This platform only
// integrates one AI provider (Anthropic, model from utils/aiModel.js) across
// exactly three real features — no OpenAI or Google model is used
// anywhere in this codebase, and no bias-detection or PII-filtering
// system exists to report on.
const getAIUsage = async (req, res) => {
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [totalAllTime, totalLast30d, byModule, institutionsWithAIScoring] = await Promise.all([
      AIUsageLog.countDocuments(),
      AIUsageLog.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
      AIUsageLog.aggregate([
        { $group: { _id: "$module", total: { $sum: 1 }, last30d: { $sum: { $cond: [{ $gte: ["$createdAt", thirtyDaysAgo] }, 1, 0] } } } },
      ]),
      Institution.countDocuments({ featuresEnabled: "ai-scoring" }),
    ]);

    const countsByModule = new Map(byModule.map((row) => [row._id, row]));
    const modules = Object.entries(MODULE_INFO).map(([id, info]) => {
      const counts = countsByModule.get(id);
      return {
        id,
        name: info.name,
        description: info.description,
        model: AI_MODEL,
        provider: "Anthropic",
        gatedBy: info.gatedBy,
        totalRequests: counts?.total ?? 0,
        requestsLast30d: counts?.last30d ?? 0,
      };
    });

    return sendSuccess(res, 200, "AI usage fetched", {
      totalRequestsAllTime: totalAllTime,
      totalRequestsLast30d: totalLast30d,
      institutionsWithAIScoringEnabled: institutionsWithAIScoring,
      modules,
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { getAIUsage };
