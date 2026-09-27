const TestResult = require("../models/TestResult");
const WeakTopic = require("../models/WeakTopic");
const FixPlan = require("../models/FixPlan");
const Subject = require("../models/Subject");
const { generateFixPlan } = require("../utils/fixPlanGenerator");
const { studentContentScope } = require("../utils/institutionScope");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const Task = require("../models/Task");

// GET /api/tests/pyq-sets
// Returns PYQ sets uploaded by admin into Content collection
const getPYQSets = async (req, res) => {
  try {
    const Content = require("../models/Content");
    const docs = await Content.find({ category: "pyq_set", isActive: true, ...studentContentScope(req) })
      .sort({ sortOrder: 1 })
      .lean();
    const pyqSets = docs.map((d) => d.payload);
    return sendSuccess(res, 200, "PYQ sets", { pyqSets });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/tests/upcoming
const getUpcomingTests = async (req, res) => {
  try {
    const today = new Date().toISOString().split("T")[0];
    const upcoming = await Task.find({
      studentId: req.user._id,
      type: "test",
      status: { $ne: "completed" },
      dueDate: { $gte: today },
    }).sort({ dueDate: 1 });

    return sendSuccess(res, 200, "Upcoming tests", { tests: upcoming });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/tests/completed
const getCompletedTests = async (req, res) => {
  try {
    const results = await TestResult.find({ studentId: req.user._id })
      .sort({ takenAt: -1 })
      .limit(20);

    return sendSuccess(res, 200, "Completed tests", { tests: results });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/tests/recent
// Returns last 5 results with trend info (for analytics mini-chart)
const getRecentResults = async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
    const results = await TestResult.find({ studentId: req.user._id })
      .sort({ takenAt: -1 })
      .limit(limit + 20) // extra history so each result can be compared with its previous attempt
      .select("testName score maxScore percentile accuracy takenAt subjectName testType attemptNumber topicBreakdown weakConcepts fixPlanGenerated")
      .lean();

    // Change vs. the student's previous result in the same subject (real
    // history, not position in this list). No previous result → no delta.
    const withTrend = results.slice(0, limit).map((r, i) => {
      const previous = results.slice(i + 1).find((p) => p.subjectName === r.subjectName);
      const delta = previous ? Math.round((r.score - previous.score) * 10) / 10 : null;
      return {
        ...r,
        trend: delta === null ? null : delta >= 0 ? "up" : "down",
        improvement: delta === null ? null : `${delta >= 0 ? "+" : ""}${delta}`,
      };
    });

    return sendSuccess(res, 200, "Recent test results", { results: withTrend });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// POST /api/tests/submit
// Main endpoint: saves result, updates weak topics, generates fix plan
const submitTestResult = async (req, res) => {
  try {
    const studentId = req.user._id;
    const {
      testName,
      subjectName,
      testType = "mock",
      score,
      maxScore = 100,
      percentile,
      rank,
      accuracy,
      speed,
      marksLostReason,
      topicBreakdown = [],
      weakConcepts = [],
    } = req.body;

    // 1. Find matching subject — create it if this is the first time this
    // student has ever had a result for this subject name (e.g. an
    // elective outside their batch's seeded list), so mastery/trend never
    // silently fails to update just because no doc existed yet.
    let subject = await Subject.findOne({ studentId, name: subjectName });
    if (!subject) {
      subject = await Subject.create({ studentId, name: subjectName });
    }

    // 2. Count previous attempts for this test
    const attemptNumber = (await TestResult.countDocuments({ studentId, testName })) + 1;

    // 3. Save test result
    const testResult = await TestResult.create({
      studentId,
      subjectId: subject?._id || null,
      subjectName,
      testName,
      testType,
      score,
      maxScore,
      percentile,
      rank,
      accuracy,
      speed,
      marksLostReason,
      topicBreakdown,
      weakConcepts,
      attemptNumber,
    });

    // 4. Upsert weak topics — severity is now driven by how many times this
    // topic has actually been flagged (frequency), not by where it happened
    // to land in this one test's weakConcepts array.
    const accuracyByTopic = new Map(
      (Array.isArray(topicBreakdown) ? topicBreakdown : [])
        .filter((t) => t && typeof t.topic === "string" && Number.isFinite(Number(t.accuracy)))
        .map((t) => [t.topic, Math.max(0, Math.min(100, Number(t.accuracy)))])
    );
    for (const concept of weakConcepts.filter((c) => typeof c === "string" && c.trim())) {
      const updated = await WeakTopic.findOneAndUpdate(
        { studentId, topic: concept, subjectName },
        {
          $inc: { frequency: 1 },
          // Flagged again → it's weak again, even if previously resolved.
          $set: { lastSeenAt: new Date(), isResolved: false, resolvedAt: null, ...(accuracyByTopic.has(concept) && { accuracy: accuracyByTopic.get(concept) }) },
        },
        { upsert: true, new: true }
      );
      updated.severity = updated.frequency >= 3 ? "critical" : updated.frequency === 2 ? "moderate" : "mild";
      await updated.save();
    }

    // A previously weak topic answered well (≥70%) in this test is resolved.
    const RESOLVE_AT = 70;
    for (const [topic, accuracy] of accuracyByTopic) {
      if (accuracy < RESOLVE_AT || weakConcepts.includes(topic)) continue;
      await WeakTopic.updateOne(
        { studentId, topic, subjectName, isResolved: false },
        { $set: { isResolved: true, resolvedAt: new Date(), accuracy, lastSeenAt: new Date() } }
      );
    }

    // 5. Update subject mastery
    if (subject) {
      const prevMastery = subject.mastery;
      const newMastery = Math.round((prevMastery + score) / 2); // rolling average
      const trend = newMastery > prevMastery ? "rising" : newMastery < prevMastery ? "dropping" : "stable";
      subject.mastery = newMastery;
      subject.trend = trend;
      subject.weakClusters = weakConcepts.slice(0, 3);
      subject.lastStudied = new Date();
      await subject.save();
    }

    // 6. Auto-generate fix plan if there are weak concepts
    let fixPlan = null;
    if (weakConcepts.length > 0) {
      const steps = generateFixPlan(weakConcepts, subjectName);
      fixPlan = await FixPlan.create({
        studentId,
        testResultId: testResult._id,
        subjectName,
        weakConcepts,
        steps,
      });
      testResult.fixPlanGenerated = true;
      await testResult.save();
    }

    return sendSuccess(res, 201, "Test result submitted successfully", {
      testResult,
      fixPlan,
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/tests/:id/fix-plan
const getFixPlan = async (req, res) => {
  try {
    const fixPlan = await FixPlan.findOne({
      testResultId: req.params.id,
      studentId: req.user._id,
    });

    if (!fixPlan) return sendError(res, 404, "Fix plan not found for this test.");

    return sendSuccess(res, 200, "Fix plan", { fixPlan });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/student/tests/fix-plans
// The fix plans generated from this student's own test results.
const listFixPlans = async (req, res) => {
  try {
    const plans = await FixPlan.find({ studentId: req.user._id }).sort({ isCompleted: 1, createdAt: -1 }).limit(30).lean();
    const results = await TestResult.find({ _id: { $in: plans.map((p) => p.testResultId) } }).select("testName score takenAt").lean();
    const byId = new Map(results.map((r) => [String(r._id), r]));
    return sendSuccess(res, 200, "Fix plans", {
      plans: plans.map((p) => {
        const r = byId.get(String(p.testResultId));
        return {
          id: String(p._id),
          subjectName: p.subjectName,
          weakConcepts: p.weakConcepts,
          steps: p.steps,
          isCompleted: p.isCompleted,
          completedAt: p.completedAt,
          createdAt: p.createdAt,
          testName: r?.testName || null,
          testScore: r?.score ?? null,
        };
      }),
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// PATCH /api/student/tests/fix-plans/:id/complete
const completeFixPlan = async (req, res) => {
  try {
    const plan = await FixPlan.findOne({ _id: req.params.id, studentId: req.user._id });
    if (!plan) return sendError(res, 404, "Fix plan not found.");
    if (plan.isCompleted) return sendError(res, 400, "This fix plan is already complete.");
    plan.isCompleted = true;
    plan.completedAt = new Date();
    await plan.save();
    return sendSuccess(res, 200, "Fix plan completed", { id: String(plan._id), completedAt: plan.completedAt });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = {
  listFixPlans,
  completeFixPlan,
  getPYQSets,
  getUpcomingTests,
  getCompletedTests,
  getRecentResults,
  submitTestResult,
  getFixPlan,
};
