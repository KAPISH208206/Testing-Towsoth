const TestResult = require("../models/TestResult");
const WeakTopic = require("../models/WeakTopic");
const FixPlan = require("../models/FixPlan");
const Question = require("../models/Question");
const Subject = require("../models/Subject");
const Assessment = require("../models/Assessment");
const { generateFixPlan } = require("../utils/fixPlanGenerator");
const { studentContentScope } = require("../utils/institutionScope");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const Task = require("../models/Task");

const asString = (val) => val == null ? "" : String(val);

const isCorrectAnswerForQuestion = (question, selectedAnswer) => {
  if (question == null) return false;
  const normalizedSelected = asString(selectedAnswer).trim();
  if (normalizedSelected !== "") {
    const numericIndex = Number(selectedAnswer);
    if (Number.isInteger(numericIndex) && question.options && question.options[numericIndex] != null) {
      return String(question.options[numericIndex]).trim() === String(question.correctAnswer).trim();
    }
  }
  return String(selectedAnswer).trim() === String(question.correctAnswer).trim();
};

const normaliseQuestionForStudent = (q, index) => ({
  id: String(q._id),
  number: index + 1,
  text: q.questionText,
  options: q.options || [],
  topic: q.topicName || "General",
  difficulty: q.difficulty,
  explanation: q.explanation || "",
});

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

// GET /api/student/tests/questions
const getQuestionBank = async (req, res) => {
  try {
    const { subjectName, topicName, subjectId, topicId, limit = 20, assessmentId } = req.query;

    if (assessmentId) {
      const assessment = await Assessment.findById(assessmentId).lean();
      if (!assessment) return sendError(res, 404, "Assessment not found.");
      if (String(assessment.institutionId || "") !== String(req.user.institutionId || "")) {
        return sendError(res, 403, "This assessment does not belong to your institution.");
      }
      if (String(assessment.batchId || "") !== String(req.user.batchId || "")) {
        return sendError(res, 403, "This assessment is not available to your batch.");
      }

      const ids = Array.isArray(assessment.questionIds) ? assessment.questionIds.filter(Boolean) : [];
      if (ids.length === 0) {
        return sendSuccess(res, 200, "This assessment is not ready yet.", { questions: [], message: "This assessment is not ready yet." });
      }

      const docs = await Question.find({
        _id: { $in: ids },
        institutionId: req.user.institutionId ?? null,
        isActive: true,
        status: "Published",
      }).sort({ createdAt: -1 }).limit(Math.min(Math.max(Number(limit) || 20, 1), 50)).lean();

      if (docs.length === 0) {
        return sendSuccess(res, 200, "This assessment is not ready yet.", { questions: [], message: "This assessment is not ready yet." });
      }

      const questions = docs.map(normaliseQuestionForStudent);
      return sendSuccess(res, 200, "Assessment questions loaded", { questions });
    }

    const filter = {
      institutionId: req.user.institutionId ?? null,
      isActive: true,
      status: "Published",
    };
    if (subjectName) filter.subjectName = new RegExp(`^${String(subjectName).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
    if (topicName) filter.topicName = new RegExp(`^${String(topicName).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
    if (subjectId) filter.subjectId = subjectId;
    if (topicId) filter.topicId = topicId;

    const docs = await Question.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(Math.max(Number(limit) || 20, 1), 50))
      .lean();

    const questions = docs.map(normaliseQuestionForStudent);

    return sendSuccess(res, 200, "Question bank loaded", { questions });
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
    const studentInstitutionId = req.user.institutionId ?? null;
    const studentBatchId = req.user.batchId ?? null;
    const {
      assessmentId,
      testName,
      subjectName,
      testType = "mock",
      score: clientScore,
      maxScore: clientMaxScore = 100,
      percentile,
      rank,
      accuracy: clientAccuracy,
      speed,
      marksLostReason,
      topicBreakdown = [],
      weakConcepts = [],
      answers = [],
    } = req.body;

    let assessment = null;
    let questionIds = [];
    let dbQuestions = [];

    if (assessmentId) {
      assessment = await Assessment.findById(assessmentId).lean();
      if (!assessment) return sendError(res, 404, "Assessment not found.");
      if (String(assessment.institutionId || "") !== String(studentInstitutionId || "")) {
        return sendError(res, 403, "This assessment does not belong to your institution.");
      }
      if (String(assessment.batchId || "") !== String(studentBatchId || "")) {
        return sendError(res, 403, "This assessment is not available to your batch.");
      }
      questionIds = Array.isArray(assessment.questionIds) ? assessment.questionIds.filter(Boolean) : [];
      if (questionIds.length === 0) {
        return sendError(res, 400, "This assessment is not ready yet.");
      }
      dbQuestions = await Question.find({
        _id: { $in: questionIds },
        institutionId: studentInstitutionId ?? null,
        isActive: true,
        status: "Published",
      }).lean();
      if (dbQuestions.length === 0) {
        return sendError(res, 400, "This assessment is not ready yet.");
      }
    } else {
      const fallbackQuestionIds = Array.isArray(req.body?.questions) ? req.body.questions.map((q) => String(q?.id || q?._id || q?.questionId || q?.number || "")).filter(Boolean) : [];
      if (fallbackQuestionIds.length > 0) {
        dbQuestions = await Question.find({
          _id: { $in: fallbackQuestionIds },
          institutionId: studentInstitutionId ?? null,
          isActive: true,
          status: "Published",
        }).lean();
      }
      questionIds = dbQuestions.map((q) => String(q._id));
    }

    const resolvedSubjectName = subjectName || dbQuestions[0]?.subjectName || "General";

    if (dbQuestions.length === 0) {
      return sendError(res, 400, "This assessment is not ready yet.");
    }

    const byQuestionId = new Map(dbQuestions.map((q) => [String(q._id), q]));
    const answerByQuestionId = new Map();

    for (const answer of Array.isArray(answers) ? answers : []) {
      const questionId = String(answer?.questionId ?? answer?.id ?? answer?.question ?? "");
      if (!questionId) continue;
      if (!byQuestionId.has(questionId)) {
        return sendError(res, 400, "Answer references a question not in this assessment.");
      }
      answerByQuestionId.set(questionId, answer);
    }

    let correctCount = 0;
    const topicMap = new Map();
    const wrongTopics = new Set();

    for (const question of dbQuestions) {
      const topic = question.topicName || "General";
      const current = topicMap.get(topic) || { topic, correct: 0, total: 0 };
      current.total += 1;

      const answer = answerByQuestionId.get(String(question._id));
      const selectedAnswer = answer ? (answer.selectedAnswer ?? answer.selectedOption ?? answer.answerIndex ?? null) : null;
      const isCorrect = isCorrectAnswerForQuestion(question, selectedAnswer);
      if (isCorrect) {
        current.correct += 1;
        correctCount += 1;
      } else if (selectedAnswer !== null && selectedAnswer !== undefined && selectedAnswer !== "") {
        wrongTopics.add(topic);
      }
      topicMap.set(topic, current);
    }

    const computedMaxScore = dbQuestions.length || Number(clientMaxScore) || 100;
    const computedScore = computedMaxScore > 0 ? Math.round((correctCount / computedMaxScore) * 100) : 0;
    const computedAccuracy = computedMaxScore > 0 ? Math.round((correctCount / computedMaxScore) * 100) : 0;
    const computedTopicBreakdown = Array.from(topicMap.values()).map((entry) => ({
      topic: entry.topic,
      correct: entry.correct,
      total: entry.total,
      accuracy: entry.total > 0 ? Math.round((entry.correct / entry.total) * 100) : 0,
      trend: "stable",
    }));
    const computedWeakConcepts = Array.from(wrongTopics).filter(Boolean);

    let computedScoreValue = computedScore;
    let computedAccuracyValue = computedAccuracy;
    let computedWeakConceptsValue = computedWeakConcepts;
    let computedTopicBreakdownValue = computedTopicBreakdown;

    if (!assessment && Array.isArray(topicBreakdown) && topicBreakdown.length > 0) {
      computedTopicBreakdownValue = topicBreakdown;
    }
    if (!assessment && Array.isArray(weakConcepts) && weakConcepts.length > 0) {
      computedWeakConceptsValue = weakConcepts;
    }
    if (!assessment && Number.isFinite(Number(clientScore)) && Number(clientScore) >= 0 && Number(clientScore) <= 100) {
      computedScoreValue = Number(clientScore);
    }
    if (!assessment && Number.isFinite(Number(clientAccuracy)) && Number(clientAccuracy) >= 0 && Number(clientAccuracy) <= 100) {
      computedAccuracyValue = Number(clientAccuracy);
    }

    // 1. Find matching subject — create it if this is the first time this
    // student has ever had a result for this subject name (e.g. an
    // elective outside their batch's seeded list), so mastery/trend never
    // silently fails to update just because no doc existed yet.
    let subject = await Subject.findOne({ studentId, name: resolvedSubjectName });
    if (!subject) {
      subject = await Subject.create({ studentId, name: resolvedSubjectName });
    }

    // 2. Count previous attempts for this test
    const attemptNumber = (await TestResult.countDocuments({ studentId, testName })) + 1;

    // 3. Save test result
    const testResult = await TestResult.create({
      studentId,
      subjectId: subject?._id || null,
      subjectName: resolvedSubjectName,
      testName,
      testType,
      score: Math.min(100, Math.max(0, computedScoreValue)),
      maxScore: Number.isFinite(computedMaxScore) ? computedMaxScore : 100,
      percentile,
      rank,
      accuracy: Number.isFinite(computedAccuracyValue) ? Math.min(100, Math.max(0, computedAccuracyValue)) : 0,
      speed,
      marksLostReason,
      topicBreakdown: computedTopicBreakdownValue,
      weakConcepts: computedWeakConceptsValue,
      attemptNumber,
    });

    // 4. Upsert weak topics — severity is now driven by how many times this
    // topic has actually been flagged (frequency), not by where it happened
    // to land in this one test's weakConcepts array.
    const accuracyByTopic = new Map(
      computedTopicBreakdownValue
        .filter((t) => t && typeof t.topic === "string" && Number.isFinite(Number(t.accuracy)))
        .map((t) => [t.topic, Math.max(0, Math.min(100, Number(t.accuracy)))])
    );
    for (const concept of computedWeakConceptsValue.filter((c) => typeof c === "string" && c.trim())) {
      const updated = await WeakTopic.findOneAndUpdate(
        { studentId, topic: concept, subjectName: resolvedSubjectName },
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
      if (accuracy < RESOLVE_AT || computedWeakConceptsValue.includes(topic)) continue;
      await WeakTopic.updateOne(
        { studentId, topic, subjectName: resolvedSubjectName, isResolved: false },
        { $set: { isResolved: true, resolvedAt: new Date(), accuracy, lastSeenAt: new Date() } }
      );
    }

    // 5. Update subject mastery
    if (subject) {
      const prevMastery = subject.mastery;
      const newMastery = Math.round((prevMastery + testResult.score) / 2); // rolling average
      const trend = newMastery > prevMastery ? "rising" : newMastery < prevMastery ? "dropping" : "stable";
      subject.mastery = newMastery;
      subject.trend = trend;
      subject.weakClusters = computedWeakConceptsValue.slice(0, 3);
      subject.lastStudied = new Date();
      await subject.save();
    }

    // 6. Auto-generate fix plan if there are weak concepts
    let fixPlan = null;
    if (computedWeakConceptsValue.length > 0) {
      const steps = generateFixPlan(computedWeakConceptsValue, resolvedSubjectName);
      fixPlan = await FixPlan.create({
        studentId,
        testResultId: testResult._id,
        subjectName: resolvedSubjectName,
        weakConcepts: computedWeakConceptsValue,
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
  getQuestionBank,
  getUpcomingTests,
  getCompletedTests,
  getRecentResults,
  submitTestResult,
  getFixPlan,
};
