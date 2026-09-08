const express = require("express");
const router = express.Router();
const { protect, requireStudent } = require("../middleware/authMiddleware");
const subjectCtrl = require("../controllers/subjectController");
const contentCtrl = require("../controllers/contentController");

// ── Subject data routes ───────────────────────────────────
router.get("/", protect, requireStudent, subjectCtrl.getSubjects);
router.get("/summary", protect, requireStudent, subjectCtrl.getMySummary);
router.get("/my-faculty", protect, requireStudent, subjectCtrl.getMyFaculty);
router.post("/faculty-ratings", protect, requireStudent, subjectCtrl.submitFacultyRating);
router.put("/:id/learning-loop", protect, requireStudent, subjectCtrl.updateLearningLoop);
router.put("/:id/mastery", protect, requireStudent, subjectCtrl.updateMastery);

// ── Content / resource routes (order matters — specific before :id) ──
router.get("/learning-hub", protect, requireStudent, contentCtrl.getLearningHub);
router.get("/ai-recommendations", protect, requireStudent, contentCtrl.getAIRecommendations);
router.get("/divided-learn", protect, requireStudent, contentCtrl.getDividedLearnContent);
router.get("/resource-viewer", protect, requireStudent, contentCtrl.getResourceViewer);
router.get("/video-player/support", protect, requireStudent, contentCtrl.getVideoPlayerSupport);
router.get("/notes-resources/content", protect, requireStudent, contentCtrl.getNotesResourcesContent);
router.get("/revision-planner/content", protect, requireStudent, contentCtrl.getRevisionPlannerContent);
router.get("/learning-path", protect, requireStudent, contentCtrl.getLearningPath);
router.get("/analytics-view", protect, requireStudent, contentCtrl.getAnalyticsView);
router.get("/topic/:topic", protect, requireStudent, contentCtrl.getEnterpriseTopicContent);
router.get("/topic-resources/:topicTitle", protect, requireStudent, contentCtrl.getTopicResources);
router.get("/test-analytics/resources/:topic", protect, requireStudent, contentCtrl.getTestAnalyticsResources);

// ── Must be last to avoid swallowing the above ────────────
router.get("/:id", protect, requireStudent, subjectCtrl.getSubjectById);

module.exports = router;
