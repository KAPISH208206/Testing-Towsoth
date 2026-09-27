const Anthropic = require("@anthropic-ai/sdk");
const { AI_MODEL } = require("../utils/aiModel");
const { logAIUsage } = require("../utils/logAIUsage");
const Subject = require("../models/Subject");
const TestResult = require("../models/TestResult");
const Task = require("../models/Task");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const { loadInstitutionProfile } = require("../utils/institutionProfile");
const { catalogFor } = require("../utils/careerCatalogs");
const { buildResultsReport } = require("./studentResultsController");

const round = (n) => Math.round(n);
const avg = (nums) => (nums.length ? nums.reduce((s, n) => s + n, 0) / nums.length : null);

// A path needs evidence covering at least half of what it weighs, so a
// single minor signal can't produce a "match".
const MIN_COVERAGE = 0.5;

/**
 * The student's evidence per subject: the faculty-graded result where one
 * exists (it's the institution's own assessment), otherwise their practice
 * mastery from in-app tests once they've actually practised the subject.
 */
const collectEvidence = (report, subjects) => {
  const byName = new Map();
  for (const s of report.subjects) {
    if (s.percentage !== null) byName.set(s.name.toLowerCase(), { subject: s.name, score: s.percentage, source: "grades" });
  }
  for (const s of subjects) {
    const key = s.name.toLowerCase();
    if (!byName.has(key) && (s.mastery > 0 || s.lastStudied)) byName.set(key, { subject: s.name, score: s.mastery, source: "practice" });
  }
  return [...byName.values()];
};

/** Fit of one catalog path, or null when there's too little evidence. */
const fitFor = (path, evidence, overallScore) => {
  let weighted = 0;
  let matchedWeight = 0;
  const totalWeight = path.signals.reduce((s, sig) => s + sig.importance, 0);
  const used = new Map();
  for (const signal of path.signals) {
    let score = null;
    if (signal.overall) {
      if (overallScore !== null) {
        score = overallScore;
        used.set("__overall", { subject: "Overall results", score: round(overallScore), source: "overall" });
      }
    } else {
      const hits = evidence.filter((e) => signal.match.test(e.subject));
      if (hits.length) {
        score = avg(hits.map((h) => h.score));
        for (const h of hits) used.set(h.subject.toLowerCase(), { ...h, score: round(h.score) });
      }
    }
    if (score !== null) {
      weighted += score * signal.importance;
      matchedWeight += signal.importance;
    }
  }
  if (!matchedWeight || matchedWeight / totalWeight < MIN_COVERAGE) return null;
  return {
    matchPercentage: round(weighted / matchedWeight),
    coverage: round((matchedWeight / totalWeight) * 100),
    basedOn: [...used.values()].sort((a, b) => b.score - a.score),
  };
};

// GET /api/student/career/fit
// How well each career path in the institution's catalog fits the student,
// from their real results only. Each fit lists exactly which subjects it
// was based on; paths without enough evidence are left out rather than
// given a number from unrelated subjects.
const getCareerFit = async (req, res) => {
  try {
    const profile = await loadInstitutionProfile(req.user.institutionId);
    const catalog = catalogFor(profile.template.careerCatalog);
    const [report, subjects, recentResults, tasks] = await Promise.all([
      buildResultsReport(req.user, profile),
      Subject.find({ studentId: req.user._id }).lean(),
      TestResult.find({ studentId: req.user._id }).sort({ takenAt: -1 }).limit(10).select("score").lean(),
      Task.find({ studentId: req.user._id }).select("status").lean(),
    ]);

    const evidence = collectEvidence(report, subjects);
    const practised = evidence.filter((e) => e.source === "practice").map((e) => e.score);
    const overallScore = report.overall.percentage ?? (practised.length ? avg(practised) : null);
    const testAverage = recentResults.length ? round(avg(recentResults.map((r) => r.score))) : null;
    const completedTasks = tasks.filter((t) => t.status === "completed").length;
    const taskCompletionRate = tasks.length ? round((completedTasks / tasks.length) * 100) : null;
    const attendance = report.attendanceOverall.percentage;

    const fits = catalog
      .map((path) => {
        const fit = fitFor(path, evidence, overallScore);
        if (!fit) return null;
        return {
          careerId: path.id,
          ...fit,
          // The student's own signals next to this path's subject match —
          // null where there's no data yet (never a stand-in value).
          skillMatch: {
            relevantSubjects: fit.matchPercentage,
            overallResults: overallScore === null ? null : round(overallScore),
            testScores: testAverage,
            attendance: attendance === null ? null : round(attendance),
            taskCompletion: taskCompletionRate,
          },
        };
      })
      .filter(Boolean);

    const risingCount = subjects.filter((s) => s.trend === "rising").length;
    return sendSuccess(res, 200, "Career fit computed", {
      catalog: profile.template.careerCatalog,
      fits,
      hasData: evidence.length > 0,
      scoreAnalysis: {
        overallPerformance: overallScore === null ? null : round(overallScore),
        testAverage,
        subjectStrengths: [...evidence].sort((a, b) => b.score - a.score).slice(0, 6).map((e) => ({ ...e, score: round(e.score) })),
        improvingSubjectsPct: subjects.length ? round((risingCount / subjects.length) * 100) : null,
      },
      disciplineSignals: {
        taskCompletionRate,
        testParticipation: recentResults.length ? Math.min(100, recentResults.length * 10) : null,
        attendance: attendance === null ? null : round(attendance),
      },
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// POST /api/student/career/insight
// Body: { careerId }
// One short AI-written sentence on how the student's real results line up
// with a path from their institution's catalog, generated only on request.
const getCareerInsight = async (req, res) => {
  try {
    if (!process.env.ANTHROPIC_API_KEY) {
      return sendError(res, 503, "AI insights aren't configured yet — ask your admin to add an Anthropic API key.");
    }

    const { careerId } = req.body || {};
    if (typeof careerId !== "string" || !careerId) return sendError(res, 400, "careerId is required.");
    const profile = await loadInstitutionProfile(req.user.institutionId);
    const path = catalogFor(profile.template.careerCatalog).find((p) => p.id === careerId);
    if (!path) return sendError(res, 400, "Unknown career path.");

    const [report, subjects] = await Promise.all([
      buildResultsReport(req.user, profile),
      Subject.find({ studentId: req.user._id }).lean(),
    ]);
    const evidence = collectEvidence(report, subjects);
    const subjectSummary = evidence.length
      ? evidence.map((e) => `${e.subject}: ${round(e.score)}% (${e.source === "grades" ? "graded by faculty" : "practice tests"})`).join("; ")
      : "no subject results yet";
    const weakAreas = subjects.flatMap((s) => s.weakClusters || []).slice(0, 5);

    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const message = await anthropic.messages.create({
      model: AI_MODEL,
      max_tokens: 150,
      messages: [
        {
          role: "user",
          content: `A ${profile.template.terms.student.toLowerCase()} at a ${profile.template.name.toLowerCase()} institution is exploring "${path.title}" as a possible path. Their real results: ${subjectSummary}.${
            weakAreas.length ? ` Known weak areas: ${weakAreas.join(", ")}.` : ""
          }\n\nWrite ONE short, honest, encouraging sentence (max 25 words) about how their current results align with this path. Be specific to their actual data — reference a real subject if relevant. Don't predict outcomes, ranks or salaries. No preamble, just the sentence.`,
        },
      ],
    });

    const insight = message.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .trim();

    logAIUsage("career-insights", req.user.institutionId ?? null);
    return sendSuccess(res, 200, "Insight generated", { insight });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { getCareerFit, getCareerInsight };
