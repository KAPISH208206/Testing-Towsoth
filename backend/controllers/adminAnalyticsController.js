const Anthropic = require("@anthropic-ai/sdk");
const { AI_MODEL } = require("../utils/aiModel");
const { logAIUsage } = require("../utils/logAIUsage");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const { loadInstitutionProfile } = require("../utils/institutionProfile");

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
    const count = (v) => (Number.isInteger(v) && v >= 0 && v <= 1_000_000 ? v : null);
    if (count(totalStudents) === null || count(highRiskCount) === null || count(mediumRiskCount) === null) {
      return sendError(res, 400, "totalStudents, highRiskCount and mediumRiskCount must be whole numbers.");
    }
    const list = (v) => (Array.isArray(v) ? v.slice(0, 40) : []);
    const label = (v) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 60) : "");
    const metric = (v, digits, suffix = "") => (typeof v === "number" && Number.isFinite(v) ? `${v.toFixed(digits)}${suffix}` : "no data yet");

    // Described in the institution's own terms and grading scale.
    const { template, academicPolicy } = await loadInstitutionProfile(req.user?.institutionId);
    const { scale } = academicPolicy;
    const gradeMetric = (v) => (scale.usesPoints ? `${metric(v, 2)} out of ${scale.maxPoints}` : metric(v, 1, "%"));
    const batchSummary = list(batchPerformance)
      .filter((b) => b && label(b.name))
      .map((b) => `${label(b.name)}: ${scale.short} ${gradeMetric(b.gpa)}, attendance ${metric(b.attendance, 1, "%")}`)
      .join("; ") || "no batch data yet";
    const subjectSummary = list(subjectPerformance)
      .filter((s) => s && label(s.name))
      .map((s) => `${label(s.name)}: avg score ${metric(s.avgScore, 0, "%")}, pass rate ${metric(s.passRate, 0, "%")}`)
      .join("; ") || "no subject assessment data yet";

    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const message = await anthropic.messages.create({
      model: AI_MODEL,
      max_tokens: 400,
      messages: [
        {
          role: "user",
          content: `You are analyzing real data for the admin dashboard of an education provider of this kind: ${template.name}. It calls its groups "${template.terms.batches}" and its subjects "${template.terms.subjects}"; the minimum attendance is ${academicPolicy.attendanceMinimum}% and the pass mark is ${academicPolicy.passPercentage}%. Real numbers: ${totalStudents} total ${template.terms.students.toLowerCase()}, ${highRiskCount} currently at high risk (failing or below the minimum attendance), ${mediumRiskCount} at medium risk (close to either). Real ${template.terms.batch.toLowerCase()} performance: ${batchSummary}. Real ${template.terms.subject.toLowerCase()} performance: ${subjectSummary}.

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
    return sendServerError(res, err);
  }
};

module.exports = { getAnalyticsInsights };
