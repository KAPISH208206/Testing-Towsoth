const Content = require("../models/Content");
const WeakTopic = require("../models/WeakTopic");
const Subject = require("../models/Subject");
const RevisionItem = require("../models/RevisionItem");
const { studentContentScope } = require("../utils/institutionScope");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");

// ── Helper: query content by category (+ optional subject/topic) ──
// Always scoped to what this student may see: their own institution's
// content, either shared with every batch or targeted at their batch or
// at them personally.
const getContent = async (req, category, filter = {}) => {
  return Content.find({ category, isActive: true, ...filter, ...studentContentScope(req) })
    .sort({ sortOrder: 1, createdAt: 1 })
    .lean()
    .then((docs) => docs.map((d) => d.payload));
};

// GET /api/subjects/learning-hub
// Built from the student's own records (subjects, due revisions, weak
// topics) plus their institution's published content — nothing invented.
const daysAgoLabel = (date) => {
  if (!date) return "Not yet";
  const days = Math.floor((Date.now() - new Date(date).getTime()) / (24 * 60 * 60 * 1000));
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;
};

const getLearningHub = async (req, res) => {
  try {
    const studentId = req.user._id;
    const today = new Date().toISOString().split("T")[0];
    const [subjects, dueRevisions, weakTopics, curated, resources] = await Promise.all([
      Subject.find({ studentId }).sort({ lastStudied: -1, mastery: 1 }).limit(8).lean(),
      RevisionItem.find({ studentId, isCompleted: false, dueDate: { $lte: today } }).sort({ dueDate: 1 }).limit(8).lean(),
      WeakTopic.find({ studentId, isResolved: false }).sort({ frequency: -1, accuracy: 1 }).limit(8).lean(),
      getContent(req, "learning_hub", { topic: "recommendedForYou" }),
      Content.find({ category: { $in: ["note", "video", "resource_pdf", "resource_link"] }, isActive: true, ...studentContentScope(req) })
        .sort({ createdAt: -1 }).limit(8).lean(),
    ]);

    const continueLearning = subjects.map((s) => ({
      id: String(s._id),
      title: s.currentFocus || s.chapter || s.name,
      subject: s.name,
      progress: s.mastery || 0,
      lastTopic: s.weakClusters?.[0] || s.currentFocus || "—",
      timeLeft: s.lastStudied ? `studied ${daysAgoLabel(s.lastStudied).toLowerCase()}` : "not started",
    }));

    const accuracyByTopic = new Map(weakTopics.map((w) => [`${w.subjectName}::${w.topic}`, w.accuracy]));
    const revisionBoost = dueRevisions.map((r) => {
      const overdueDays = Math.floor((Date.now() - new Date(`${r.dueDate}T00:00:00Z`).getTime()) / (24 * 60 * 60 * 1000));
      return {
        id: String(r._id),
        title: r.topic,
        subject: r.subjectName,
        urgency: r.priority === "high" || overdueDays >= 3 ? "High" : r.priority === "medium" || overdueDays >= 1 ? "Medium" : "Low",
        accuracy: accuracyByTopic.get(`${r.subjectName}::${r.topic}`) ?? null,
        lastStudied: r.completedAt ? daysAgoLabel(r.completedAt) : overdueDays > 0 ? `due ${overdueDays} day(s) ago` : "due today",
      };
    });

    const practiceNow = weakTopics.map((w) => ({
      id: String(w._id),
      title: w.topic,
      subject: w.subjectName,
      accuracy: w.accuracy,
      difficulty: w.severity === "critical" ? "Advanced" : w.severity === "moderate" ? "Intermediate" : "Beginner",
      questions: 10,
    }));

    const quickResources = resources.map((c) => ({
      id: String(c._id),
      title: c.payload?.title || c.topic || `${c.category} resource`,
      subject: c.subjectName || "General",
      type: c.category === "video" ? "Video" : c.category === "resource_link" ? "Link" : "Notes",
      url: c.payload?.url || null,
      duration: c.payload?.duration || c.subjectName || "",
      size: c.payload?.size || "",
    }));

    // Rule-based next step from the same real data, most urgent first.
    const weakestSubject = [...subjects].sort((a, b) => (a.mastery || 0) - (b.mastery || 0))[0];
    const suggestion = revisionBoost[0]
      ? { title: `Revise ${revisionBoost[0].title}`, subtitle: revisionBoost[0].subject, reason: `This revision is ${revisionBoost[0].lastStudied}. Reviewing on schedule keeps it from fading.`, action: "Start revision", target: "revision-plan" }
      : practiceNow[0]
        ? { title: `Practice ${practiceNow[0].title}`, subtitle: practiceNow[0].subject, reason: `Your recent tests flagged this topic ${weakTopics[0].frequency} time(s) at ${weakTopics[0].accuracy}% accuracy.`, action: "Practice now", target: "tests-guidelines" }
        : weakestSubject
          ? { title: `Continue ${weakestSubject.name}`, subtitle: `Mastery ${weakestSubject.mastery || 0}%`, reason: "This is your lowest-mastery subject right now.", action: "Continue", target: "my-subjects" }
          : { title: "Take your first test", subtitle: "Build your learning profile", reason: "Once you submit a test, your weak topics and suggestions appear here.", action: "Go to tests", target: "tests-guidelines" };

    return sendSuccess(res, 200, "Learning hub data", {
      suggestion,
      continueLearning,
      recommendedForYou: curated,
      revisionBoost,
      practiceNow,
      quickResources,
    });
  } catch (err) {
    return sendServerError(res, err);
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

    const recommendations = await getContent(req, "ai_recommendation");

    // Assign real priorities based on weak topics
    const enriched = recommendations.map((r, i) => ({
      ...r,
      priority: weakTopics.length > 0 && i === 0 ? "high" : i === 1 ? "medium" : "low",
    }));

    return sendSuccess(res, 200, "AI recommendations", { recommendations: enriched });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/subjects/divided-learn
const getDividedLearnContent = async (req, res) => {
  try {
    const [videoLectures, notesResources] = await Promise.all([
      getContent(req, "video"),
      getContent(req, "note"),
    ]);
    return sendSuccess(res, 200, "Divided learn content", { videoLectures, notesResources });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/subjects/topic/:topic
const getEnterpriseTopicContent = async (req, res) => {
  try {
    const topic = decodeURIComponent(req.params.topic);
    const [videoLectures, studyMaterials] = await Promise.all([
      getContent(req, "topic_video", { topic }),
      getContent(req, "topic_note", { topic }),
    ]);
    return sendSuccess(res, 200, "Topic content", {
      videoLectures: videoLectures.map((v) => ({ ...v, completed: false })),
      studyMaterials,
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/subjects/topic-resources/:topicTitle
const getTopicResources = async (req, res) => {
  try {
    const topic = decodeURIComponent(req.params.topicTitle);
    const [videoResources, noteResources] = await Promise.all([
      getContent(req, "topic_video", { topic }),
      getContent(req, "topic_note", { topic }),
    ]);
    return sendSuccess(res, 200, "Topic resources", { videoResources, noteResources });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/subjects/resource-viewer
const getResourceViewer = async (req, res) => {
  try {
    const [formulaData, conceptData, diagramData, mistakeData, strategyData, quickFactsRaw, keyEquationsRaw] =
      await Promise.all([
        getContent(req, "formula"),
        getContent(req, "concept"),
        getContent(req, "diagram"),
        getContent(req, "mistake"),
        getContent(req, "strategy"),
        getContent(req, "quick_fact"),
        getContent(req, "key_equation"),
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
    return sendServerError(res, err);
  }
};

// GET /api/subjects/video-player/support
const getVideoPlayerSupport = async (req, res) => {
  try {
    const [discussionThreads, transcript] = await Promise.all([
      getContent(req, "discussion"),
      getContent(req, "transcript"),
    ]);
    return sendSuccess(res, 200, "Video player support", { discussionThreads, transcript });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/subjects/notes-resources/content
const getNotesResourcesContent = async (req, res) => {
  try {
    const notesSectionsRaw = await getContent(req, "notes_section");
    const [videos, pdfs, practice, links] = await Promise.all([
      getContent(req, "resource_video"),
      getContent(req, "resource_pdf"),
      getContent(req, "resource_practice"),
      getContent(req, "resource_link"),
    ]);
    const relatedTopicsRaw = await getContent(req, "related_topic");

    return sendSuccess(res, 200, "Notes resources content", {
      notesSections: notesSectionsRaw,
      resources: { videos, pdfs, practice, links },
      relatedTopics: relatedTopicsRaw.map((r) => r.title || r),
    });
  } catch (err) {
    return sendServerError(res, err);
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
    return sendServerError(res, err);
  }
};

// GET /api/subjects/learning-path
const getLearningPath = async (req, res) => {
  try {
    const modules = await getContent(req, "learning_path");
    const aiInsightRaw = await getContent(req, "ai_insight");
    const aiInsight = aiInsightRaw[0] || { message: "Keep going!", type: "info" };
    return sendSuccess(res, 200, "Learning path", { modules, aiInsight });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/subjects/analytics-view
const getAnalyticsView = async (req, res) => {
  try {
    const snapshotRaw = await getContent(req, "analytics_snapshot");
    const topics = await getContent(req, "analytics_heatmap_topic");
    const snapshot = snapshotRaw[0] || {};
    return sendSuccess(res, 200, "Analytics view", { snapshot, topics });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/subjects/test-analytics/resources/:topic
const getTestAnalyticsResources = async (req, res) => {
  try {
    const topic = decodeURIComponent(req.params.topic);
    const [videos, notes] = await Promise.all([
      getContent(req, "test_analytics_video", { topic }),
      getContent(req, "test_analytics_note", { topic }),
    ]);
    return sendSuccess(res, 200, "Test analytics resources", { videos, notes });
  } catch (err) {
    return sendServerError(res, err);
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
