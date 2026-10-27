const express = require("express");
const router = express.Router();
const { protect, requireFaculty } = require("../middleware/authMiddleware");
const { requireFeature } = require("../utils/institutionScope");
const ctrl = require("../controllers/facultyController");
const { aiLimiter } = require("../middleware/rateLimits");

router.get("/me/subjects", protect, requireFaculty, ctrl.getMySubjects);
router.get("/me/students", protect, requireFaculty, ctrl.getMyStudents);
router.get("/me/assessments", protect, requireFaculty, ctrl.getMyAssessments);
router.get("/questions", protect, requireFaculty, ctrl.getQuestions);
router.post("/questions", protect, requireFaculty, ctrl.createQuestion);
router.get("/questions/:id", protect, requireFaculty, ctrl.getQuestionById);
router.post("/assessments", protect, requireFaculty, ctrl.createAssessment);
router.post("/assessments/:id/marks", protect, requireFaculty, ctrl.submitMarks);
router.get("/me/attendance", protect, requireFaculty, requireFeature("attendance"), ctrl.getAttendance);
router.post("/attendance", protect, requireFaculty, requireFeature("attendance"), ctrl.markAttendance);
router.get("/me/insights", protect, requireFaculty, ctrl.getInsights);
router.post("/ai/generate", protect, requireFaculty, requireFeature("ai-scoring"), aiLimiter, ctrl.generateContent);

module.exports = router;
