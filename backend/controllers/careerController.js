const Anthropic = require("@anthropic-ai/sdk");
const { logAIUsage } = require("../utils/logAIUsage");
const Subject = require("../models/Subject");
const TestResult = require("../models/TestResult");
const Task = require("../models/Task");
const { sendSuccess, sendError } = require("../utils/apiResponse");

// Career path subject-weighting — the computational input behind the
// match percentages shown on FutureIntelligencePage.tsx. Mirrors the
// same subjectAlignment importance the frontend already displays as
// reference content for each path, kept here as the source of truth for
// the actual calculation (the frontend's copy stays purely descriptive).
const CAREER_SUBJECT_WEIGHTS = {
  engineering: { math: 95, physics: 90, chemistry: 65 },
  medicine: { biology: 95, chemistry: 85, physics: 50 },
  aitech: { math: 90, physics: 40 },
};

const findMastery = (subjects, pattern) => {
  const match = subjects.find((s) => pattern.test(s.name));
  return match ? match.mastery : null;
};

// Weighted average of the student's real subject mastery, using each
// career's subject-importance weights. Falls back to the student's
// overall average mastery for any weighted subject they don't have real
// data for yet, rather than silently dropping it from the average.
const computeMatch = (subjects, weights, avgMastery) => {
  let weightedSum = 0;
  let totalWeight = 0;
  for (const [key, importance] of Object.entries(weights)) {
    const pattern = new RegExp(key === "math" ? "math" : key, "i");
    const mastery = findMastery(subjects, pattern) ?? avgMastery;
    weightedSum += mastery * importance;
    totalWeight += importance;
  }
  return totalWeight > 0 ? Math.round(weightedSum / totalWeight) : avgMastery;
};

// GET /api/student/career/fit
// Real replacement for FutureIntelligencePage's hardcoded
// aiMatchConfidence/skillMatch numbers — every value below is computed
// from the student's actual Subject.mastery and recent TestResult data,
// not fabricated per-career constants.
const getCareerFit = async (req, res) => {
  try {
    const [subjects, recentResults, tasks] = await Promise.all([
      Subject.find({ studentId: req.user._id }),
      TestResult.find({ studentId: req.user._id }).sort({ takenAt: -1 }).limit(10).select("score"),
      Task.find({ studentId: req.user._id }).select("status"),
    ]);

    if (subjects.length === 0) {
      return sendSuccess(res, 200, "Career fit computed", { fits: [], hasData: false });
    }

    const avgMastery = Math.round(subjects.reduce((sum, s) => sum + s.mastery, 0) / subjects.length);
    const avgAccuracy = recentResults.length
      ? Math.round(recentResults.reduce((sum, r) => sum + r.score, 0) / recentResults.length)
      : avgMastery;

    const fits = Object.entries(CAREER_SUBJECT_WEIGHTS).map(([careerId, weights]) => ({
      careerId,
      matchPercentage: computeMatch(subjects, weights, avgMastery),
      // Best-available real proxies for each skill dimension — not a
      // validated psychometric instrument, but genuinely derived from
      // real performance data rather than a fabricated per-career number.
      skillMatch: {
        mathReasoning: findMastery(subjects, /math/i) ?? avgMastery,
        analyticalDepth: findMastery(subjects, /physics|chemistry/i) ?? avgMastery,
        memoryRetention: findMastery(subjects, /bio/i) ?? avgMastery,
        consistency: avgMastery,
        focusStamina: avgMastery,
        applicationSpeed: avgAccuracy,
      },
    }));

    // Real replacement for CareerAssessmentSystem.tsx's mockScoreAnalysis
    // constant — same honest-approximation approach as skillMatch above.
    const risingCount = subjects.filter((s) => s.trend === "rising").length;
    const scoreAnalysis = {
      overallPerformance: avgAccuracy,
      physicsStrength: findMastery(subjects, /physics/i) ?? avgMastery,
      chemistryStrength: findMastery(subjects, /chem/i) ?? avgMastery,
      mathsStrength: findMastery(subjects, /math/i) ?? avgMastery,
      improvingSubjectsPct: Math.round((risingCount / subjects.length) * 100),
    };

    // Real replacement for mockDisciplineData — task completion rate is
    // genuinely tracked; the rest (punctuality, revision frequency, etc.)
    // has no equivalent real tracking yet, so only what's honestly
    // computable is included here rather than padding out the full
    // original shape with more fabricated numbers.
    const completedTasks = tasks.filter((t) => t.status === "completed").length;
    const disciplineSignals = {
      taskCompletionRate: tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0,
      testParticipation: Math.min(100, recentResults.length * 10),
    };

    return sendSuccess(res, 200, "Career fit computed", { fits, hasData: true, scoreAnalysis, disciplineSignals });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/student/career/insight
// Body: { careerId, careerTitle }
// Real replacement for the hardcoded per-career "aiInsight" sentence.
// Generated on-demand (not eagerly for every card) from the student's
// actual subject mastery and weak areas — same Anthropic integration
// pattern as facultyController.js's generateContent.
const getCareerInsight = async (req, res) => {
  try {
    if (!process.env.ANTHROPIC_API_KEY) {
      return sendError(res, 503, "AI insights aren't configured yet — ask your admin to add an Anthropic API key.");
    }

    const { careerId, careerTitle } = req.body;
    if (!careerId || !careerTitle) return sendError(res, 400, "careerId and careerTitle are required.");
    if (!CAREER_SUBJECT_WEIGHTS[careerId]) return sendError(res, 400, "Unknown career path.");

    const subjects = await Subject.find({ studentId: req.user._id });
    const subjectSummary = subjects.length
      ? subjects.map((s) => `${s.name}: ${s.mastery}% mastery, trend ${s.trend}`).join("; ")
      : "no subject performance data yet";
    const weakAreas = subjects.flatMap((s) => s.weakClusters).slice(0, 5);

    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 150,
      messages: [
        {
          role: "user",
          content: `A student is exploring "${careerTitle}" as a possible career path. Their real academic performance: ${subjectSummary}.${
            weakAreas.length ? ` Known weak areas: ${weakAreas.join(", ")}.` : ""
          }\n\nWrite ONE short, honest, encouraging sentence (max 25 words) about how their current academic performance aligns with this career path. Be specific to their actual data — reference a real subject or trend if relevant. No preamble, just the sentence.`,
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
    return sendError(res, 500, err.message || "AI insight generation failed.");
  }
};

module.exports = { getCareerFit, getCareerInsight };
