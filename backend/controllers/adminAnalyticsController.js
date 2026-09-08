const Anthropic = require("@anthropic-ai/sdk");
const { logAIUsage } = require("../utils/logAIUsage");
const { sendSuccess, sendError } = require("../utils/apiResponse");

// POST /api/admin/data/analytics-insights
// Body: { highRiskCount, mediumRiskCount, totalStudents, batchPerformance, subjectPerformance }
// All of these are computed client-side from real data the admin
// frontend already has (useData()'s real students/batches/subjects and
// the real getStudentGPA/getStudentAttendance/getStudentRiskLevel
// functions) — this endpoint's only job is turning that real summary
// into real, specific written insights via Claude, the same on-demand
// integration pattern already used by Faculty's AI Assistant and the
// student Career Insight endpoint.
const getAnalyticsInsights = async (req, res) => {
  try {
    if (!process.env.ANTHROPIC_API_KEY) {
      return sendError(res, 503, "AI insights aren't configured yet — ask your platform admin to add an Anthropic API key.");
    }

    const { highRiskCount, mediumRiskCount, totalStudents, batchPerformance, subjectPerformance } = req.body;
    if (typeof totalStudents !== "number") {
      return sendError(res, 400, "totalStudents and risk counts are required.");
    }

    const batchSummary = (batchPerformance || [])
      .map((b) => `${b.name}: GPA ${b.gpa.toFixed(1)}, attendance ${b.attendance.toFixed(1)}%`)
      .join("; ") || "no batch data yet";
    const subjectSummary = (subjectPerformance || [])
      .map((s) => `${s.name}: avg score ${s.avgScore.toFixed(0)}%, pass rate ${s.passRate.toFixed(0)}%`)
      .join("; ") || "no subject assessment data yet";

    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 400,
      messages: [
        {
          role: "user",
          content: `You are analyzing real institutional data for a school admin dashboard. Real numbers: ${totalStudents} total students, ${highRiskCount} currently at high risk (low GPA/attendance), ${mediumRiskCount} at medium risk. Real batch performance: ${batchSummary}. Real subject performance: ${subjectSummary}.

Write 2-3 short, specific, honest insights (max 30 words each) an admin could act on today, based ONLY on the real numbers above — no invented names, no fabricated percentages beyond what's given. If a number suggests a real concern (e.g. a batch or subject notably behind others), name it specifically using the real data given. Return each insight on its own line, no numbering, no preamble.`,
        },
      ],
    });

    const text = message.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .trim();

    const insights = text.split("\n").map((line) => line.trim()).filter(Boolean);

    logAIUsage("analytics-insights", req.user.institutionId ?? null);

    return sendSuccess(res, 200, "Insights generated", { insights });
  } catch (err) {
    return sendError(res, 500, err.message || "AI insight generation failed.");
  }
};

module.exports = { getAnalyticsInsights };
