const express = require("express");
const router = express.Router();
const { protect, requireAdmin } = require("../middleware/authMiddleware");
const ctrl = require("../controllers/adminDataController");
const analyticsCtrl = require("../controllers/adminAnalyticsController");
const benchmarkCtrl = require("../controllers/globalBenchmarkController");
const { aiLimiter } = require("../middleware/rateLimits");

// Every route here requires a valid admin or super_admin session
router.use(protect, requireAdmin);

// ── Institution profile (singular) ──────────────────────────
router.get("/institution", ctrl.getInstitution);
router.get("/recent-activity", ctrl.getRecentActivity);
router.post("/analytics-insights", aiLimiter, analyticsCtrl.getAnalyticsInsights);
router.get("/global-benchmark", benchmarkCtrl.getGlobalBenchmark);

// ── Academic structure ───────────────────────────────────────
router.get("/streams", ctrl.getStreams);
router.get("/batches", ctrl.getBatches);
router.get("/subjects", ctrl.getSubjects);

// ── Users ─────────────────────────────────────────────────────
router.get("/students", ctrl.getStudents);
router.get("/faculty", ctrl.getFaculty);
router.get("/staff", ctrl.getStaff);

// ── Assignments & performance ───────────────────────────────
router.get("/subject-assignments", ctrl.getSubjectAssignments);
router.get("/attendance-records", ctrl.getAttendanceRecords);
router.get("/assessments", ctrl.getAssessments);
router.get("/assessment-marks", ctrl.getAssessmentMarks);

// ── Research & innovation ───────────────────────────────────
router.get("/projects", ctrl.getProjects);
router.get("/research-papers", ctrl.getResearchPapers);
router.get("/patents", ctrl.getPatents);
router.get("/innovation-participations", ctrl.getInnovationParticipations);

// ── Evaluation ────────────────────────────────────────────────
router.get("/faculty-ratings", ctrl.getFacultyRatings);
router.get("/staff-performance", ctrl.getStaffPerformanceRecords);

// ── Timetable ─────────────────────────────────────────────────
router.get("/time-slots", ctrl.getTimeSlots);
router.get("/timetable-entries", ctrl.getTimetableEntries);

module.exports = router;
