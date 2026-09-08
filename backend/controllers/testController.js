const TestResult = require("../models/TestResult");
const WeakTopic = require("../models/WeakTopic");
const FixPlan = require("../models/FixPlan");
const Subject = require("../models/Subject");
const { generateFixPlan } = require("../utils/fixPlanGenerator");
const { sendSuccess, sendError } = require("../utils/apiResponse");
const Task = require("../models/Task");

// GET /api/tests/pyq-sets
// Returns PYQ sets uploaded by admin into Content collection
const getPYQSets = async (req, res) => {
  try {
    const Content = require("../models/Content");
    const docs = await Content.find({ category: "pyq_set", isActive: true })
      .sort({ sortOrder: 1 })
      .lean();
    const pyqSets = docs.map((d) => d.payload);
    return sendSuccess(res, 200, "PYQ sets", { pyqSets });
  } catch (err) {
    return sendError(res, 500, err.message);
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
    return sendError(res, 500, err.message);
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
    return sendError(res, 500, err.message);
  }
};

// GET /api/tests/recent
// Returns last 5 results with trend info (for analytics mini-chart)
const getRecentResults = async (req, res) => {
  try {
    const results = await TestResult.find({ studentId: req.user._id })
      .sort({ takenAt: -1 })
      .limit(5)
      .select("testName score percentile takenAt subjectName testType");

    // Compute trend vs previous
    const withTrend = results.map((r, i) => ({
      ...r.toObject(),
      trend: i < results.length - 1 ? (r.score >= results[i + 1].score ? "up" : "down") : "up",
    }));

    return sendSuccess(res, 200, "Recent test results", { results: withTrend });
  } catch (err) {
    return sendError(res, 500, err.message);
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
    for (const concept of weakConcepts) {
      const updated = await WeakTopic.findOneAndUpdate(
        { studentId, topic: concept, subjectName },
        { $inc: { frequency: 1 }, $set: { lastSeenAt: new Date() } },
        { upsert: true, new: true }
      );
      updated.severity = updated.frequency >= 3 ? "critical" : updated.frequency === 2 ? "moderate" : "mild";
      await updated.save();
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
    return sendError(res, 500, err.message);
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
    return sendError(res, 500, err.message);
  }
};

module.exports = {
  getPYQSets,
  getUpcomingTests,
  getCompletedTests,
  getRecentResults,
  submitTestResult,
  getFixPlan,
};
