const Topic = require("../models/Topic");
const StudentTopicProgress = require("../models/StudentTopicProgress");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");

// Fallback catalog generator — used only the first time a given subjectName
// is requested and no Topic docs exist for it yet, so any subject an admin
// creates (any name) gets a real, working topic list instead of a 404/empty
// screen. Admin-authored topic management can override/extend this later.
function defaultTopicsFor(subjectName, institutionId = null) {
  const base = [
    { title: "Foundations", difficulty: "Beginner", estimatedTime: "2h 00m", subtopicTitles: ["Core Concepts", "Key Definitions", "Worked Examples"] },
    { title: "Core Principles", difficulty: "Intermediate", estimatedTime: "3h 00m", subtopicTitles: ["Principle Overview", "Applications", "Common Mistakes", "Practice Set"] },
    { title: "Advanced Applications", difficulty: "Advanced", estimatedTime: "3h 30m", subtopicTitles: ["Advanced Theory", "Problem Solving", "Case Studies"] },
    { title: "Exam-Level Mastery", difficulty: "Expert", estimatedTime: "4h 00m", subtopicTitles: ["Past Paper Patterns", "Timed Practice", "Full Revision"] },
  ];

  return base.map((t, i) => ({
    institutionId,
    subjectName,
    title: `${subjectName}: ${t.title}`,
    description: `${t.title} in ${subjectName} — build up from fundamentals to exam-level application.`,
    estimatedTime: t.estimatedTime,
    difficulty: t.difficulty,
    order: i,
    subtopics: t.subtopicTitles.map((title, j) => ({
      subtopicId: `${i}-${j}`,
      title,
      duration: "30 min",
    })),
  }));
}

// GET /api/student/topics/:subjectName
const getTopicsForSubject = async (req, res) => {
  try {
    const { subjectName } = req.params;
    if (!subjectName) return sendError(res, 400, "subjectName is required");

    const institutionId = req.user.institutionId ? String(req.user.institutionId) : null;
    let topics = await Topic.find({ subjectName, institutionId }).sort({ order: 1 });

    if (topics.length === 0 && institutionId) {
      topics = await Topic.find({ subjectName, institutionId: null }).sort({ order: 1 });
    }

    if (topics.length === 0) {
      topics = await Topic.insertMany(defaultTopicsFor(subjectName, institutionId));
    }

    const topicIds = topics.map((t) => t._id);
    const progressDocs = await StudentTopicProgress.find({
      studentId: req.user._id,
      topicId: { $in: topicIds },
    });
    const progressByTopic = new Map(progressDocs.map((p) => [String(p.topicId), p]));

    const merged = topics.map((t) => {
      const p = progressByTopic.get(String(t._id));
      const completedIds = new Set(p ? p.completedSubtopicIds : []);
      return {
        id: String(t._id),
        title: t.title,
        description: t.description,
        estimatedTime: t.estimatedTime,
        difficulty: t.difficulty,
        progress: p ? p.progress : 0,
        status: p ? p.status : "not-started",
        subtopics: t.subtopics.map((s) => ({
          id: s.subtopicId,
          title: s.title,
          duration: s.duration,
          completed: completedIds.has(s.subtopicId),
        })),
      };
    });

    return sendSuccess(res, 200, "Topics fetched", { topics: merged });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// PUT /api/student/topics/:topicId/subtopics/:subtopicId
// Body: { completed: boolean }
const toggleSubtopic = async (req, res) => {
  try {
    const { topicId, subtopicId } = req.params;
    const { completed } = req.body;

    const topic = await Topic.findById(topicId);
    if (!topic) return sendError(res, 404, "Topic not found");

    const validSubtopic = topic.subtopics.some((s) => s.subtopicId === subtopicId);
    if (!validSubtopic) return sendError(res, 400, "Invalid subtopic for this topic");

    let progress = await StudentTopicProgress.findOne({
      studentId: req.user._id,
      topicId,
    });

    if (!progress) {
      progress = new StudentTopicProgress({
        studentId: req.user._id,
        topicId,
        subjectName: topic.subjectName,
        completedSubtopicIds: [],
      });
    }

    const set = new Set(progress.completedSubtopicIds);
    if (completed) set.add(subtopicId);
    else set.delete(subtopicId);
    progress.completedSubtopicIds = Array.from(set);

    const total = topic.subtopics.length || 1;
    const pct = Math.round((progress.completedSubtopicIds.length / total) * 100);
    progress.progress = pct;
    progress.status = pct === 0 ? "not-started" : pct === 100 ? "completed" : "in-progress";
    progress.lastAccessedAt = new Date();

    await progress.save();

    return sendSuccess(res, 200, "Progress updated", {
      topic: {
        id: String(topic._id),
        title: topic.title,
        progress: progress.progress,
        status: progress.status,
        subtopics: topic.subtopics.map((s) => ({
          id: s.subtopicId,
          title: s.title,
          duration: s.duration,
          completed: progress.completedSubtopicIds.includes(s.subtopicId),
        })),
      },
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { getTopicsForSubject, toggleSubtopic };
