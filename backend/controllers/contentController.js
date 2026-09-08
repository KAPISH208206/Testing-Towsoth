const Content = require("../models/Content");
const WeakTopic = require("../models/WeakTopic");
const Subject = require("../models/Subject");
const RevisionItem = require("../models/RevisionItem");
const { sendSuccess, sendError } = require("../utils/apiResponse");

// ── Helper: query content by category (+ optional subject/topic) ──
const getContent = async (category, filter = {}) => {
  return Content.find({ category, isActive: true, ...filter })
    .sort({ sortOrder: 1, createdAt: 1 })
    .lean()
    .then((docs) => docs.map((d) => d.payload));
};

// GET /api/subjects/learning-hub
const getLearningHub = async (req, res) => {
  try {
    const [continueLearning, recommendedForYou, revisionBoost, practiceNow, quickResources] =
      await Promise.all([
        getContent("learning_hub", { topic: "continueLearning" }),
        getContent("learning_hub", { topic: "recommendedForYou" }),
        getContent("learning_hub", { topic: "revisionBoost" }),
        getContent("learning_hub", { topic: "practiceNow" }),
        getContent("learning_hub", { topic: "quickResources" }),
      ]);

    return sendSuccess(res, 200, "Learning hub data", {
      continueLearning,
      recommendedForYou,
      revisionBoost,
      practiceNow,
      quickResources,
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/subjects/ai-recommendations
const getAIRecommendations = async (req, res) => {
  try {
    // Pull weak topics for this student to set priority
    const weakTopics = await WeakTopic.find({
      studentId: req.user._id,
      isResolved: false,
    }).sort({ frequency: -1 }).limit(3);

    const recommendations = await getContent("ai_recommendation");

    // Assign real priorities based on weak topics
    const enriched = recommendations.map((r, i) => ({
      ...r,
      priority: weakTopics.length > 0 && i === 0 ? "high" : i === 1 ? "medium" : "low",
    }));

    return sendSuccess(res, 200, "AI recommendations", { recommendations: enriched });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/subjects/divided-learn
const getDividedLearnContent = async (req, res) => {
  try {
    const [videoLectures, notesResources] = await Promise.all([
      getContent("video"),
      getContent("note"),
    ]);
    return sendSuccess(res, 200, "Divided learn content", { videoLectures, notesResources });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/subjects/topic/:topic
const getEnterpriseTopicContent = async (req, res) => {
  try {
    const topic = decodeURIComponent(req.params.topic);
    const [videoLectures, studyMaterials] = await Promise.all([
      getContent("topic_video", { topic }),
      getContent("topic_note", { topic }),
    ]);
    return sendSuccess(res, 200, "Topic content", {
      videoLectures: videoLectures.map((v) => ({ ...v, completed: false })),
      studyMaterials,
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/subjects/topic-resources/:topicTitle
const getTopicResources = async (req, res) => {
  try {
    const topic = decodeURIComponent(req.params.topicTitle);
    const [videoResources, noteResources] = await Promise.all([
      getContent("topic_video", { topic }),
      getContent("topic_note", { topic }),
    ]);
    return sendSuccess(res, 200, "Topic resources", { videoResources, noteResources });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/subjects/resource-viewer
const getResourceViewer = async (req, res) => {
  try {
    const [formulaData, conceptData, diagramData, mistakeData, strategyData, quickFactsRaw, keyEquationsRaw] =
      await Promise.all([
        getContent("formula"),
        getContent("concept"),
        getContent("diagram"),
        getContent("mistake"),
        getContent("strategy"),
        getContent("quick_fact"),
        getContent("key_equation"),
      ]);

    return sendSuccess(res, 200, "Resource viewer content", {
      formulaData,
      conceptData,
      diagramData,
      mistakeData,
      strategyData,
      quickFacts: quickFactsRaw.map((q) => q.text || q),
      keyEquations: keyEquationsRaw.map((q) => q.text || q),
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/subjects/video-player/support
const getVideoPlayerSupport = async (req, res) => {
  try {
    const [discussionThreads, transcript] = await Promise.all([
      getContent("discussion"),
      getContent("transcript"),
    ]);
    return sendSuccess(res, 200, "Video player support", { discussionThreads, transcript });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/subjects/notes-resources/content
const getNotesResourcesContent = async (req, res) => {
  try {
    const notesSectionsRaw = await getContent("notes_section");
    const [videos, pdfs, practice, links] = await Promise.all([
      getContent("resource_video"),
      getContent("resource_pdf"),
      getContent("resource_practice"),
      getContent("resource_link"),
    ]);
    const relatedTopicsRaw = await getContent("related_topic");

    return sendSuccess(res, 200, "Notes resources content", {
      notesSections: notesSectionsRaw,
      resources: { videos, pdfs, practice, links },
      relatedTopics: relatedTopicsRaw.map((r) => r.title || r),
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/subjects/revision-planner/content
const getRevisionPlannerContent = async (req, res) => {
  try {
    const studentId = req.user._id;

    // Revision schedule comes from RevisionItem model (real student data)
    const revisionItems = await RevisionItem.find({ studentId }).sort({ dueDate: 1 }).lean();

    const revisionSchedule = revisionItems.map((item) => ({
      id: item._id,
      topic: item.topic,
      subject: item.subjectName,
      scheduledDate: item.dueDate,
      duration: "45 min",
      priority: item.priority,
      revisionNumber: item.repetitions + 1,
      lastRevised: item.updatedAt?.toISOString().split("T")[0] || item.dueDate,
      nextRevision: item.dueDate,
      confidence: Math.min(100, item.repetitions * 20),
      status: item.isCompleted ? "completed" : "pending",
    }));

    // Topics to revise (derived from weak topics)
    const weakTopics = await WeakTopic.find({ studentId, isResolved: false })
      .sort({ frequency: -1 })
      .lean();

    const topicsToRevise = weakTopics.map((wt) => ({
      id: wt._id,
      title: wt.topic,
      subtopics: 3,
      lastStudied: wt.lastSeenAt?.toISOString().split("T")[0] || "",
      mastery: wt.accuracy,
      needsRevision: true,
      difficulty: wt.severity === "critical" ? "Hard" : wt.severity === "moderate" ? "Medium" : "Easy",
    }));

    // Calendar events from revision items
    const eventMap = {};
    revisionItems.forEach((item) => {
      if (!eventMap[item.dueDate]) eventMap[item.dueDate] = { date: item.dueDate, sessions: 0, topics: [] };
      eventMap[item.dueDate].sessions += 1;
      eventMap[item.dueDate].topics.push(item.topic);
    });
    const calendarEvents = Object.values(eventMap);

    return sendSuccess(res, 200, "Revision planner content", {
      revisionSchedule,
      topicsToRevise,
      calendarEvents,
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/subjects/learning-path
const getLearningPath = async (req, res) => {
  try {
    const modules = await getContent("learning_path");
    const aiInsightRaw = await getContent("ai_insight");
    const aiInsight = aiInsightRaw[0] || { message: "Keep going!", type: "info" };
    return sendSuccess(res, 200, "Learning path", { modules, aiInsight });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/subjects/analytics-view
const getAnalyticsView = async (req, res) => {
  try {
    const snapshotRaw = await getContent("analytics_snapshot");
    const topics = await getContent("analytics_heatmap_topic");
    const snapshot = snapshotRaw[0] || {};
    return sendSuccess(res, 200, "Analytics view", { snapshot, topics });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/subjects/test-analytics/resources/:topic
const getTestAnalyticsResources = async (req, res) => {
  try {
    const topic = decodeURIComponent(req.params.topic);
    const [videos, notes] = await Promise.all([
      getContent("test_analytics_video", { topic }),
      getContent("test_analytics_note", { topic }),
    ]);
    return sendSuccess(res, 200, "Test analytics resources", { videos, notes });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

module.exports = {
  getLearningHub,
  getAIRecommendations,
  getDividedLearnContent,
  getEnterpriseTopicContent,
  getTopicResources,
  getResourceViewer,
  getVideoPlayerSupport,
  getNotesResourcesContent,
  getRevisionPlannerContent,
  getLearningPath,
  getAnalyticsView,
  getTestAnalyticsResources,
};
