const express = require("express");
const router = express.Router();
const multer = require("multer");
const { protect, requireAdmin } = require("../middleware/authMiddleware");
const ctrl = require("../controllers/adminWriteController");
const contentCtrl = require("../controllers/contentManagementController");
const joiningLinkCtrl = require("../controllers/joiningLinkController");
const brandingCtrl = require("../controllers/brandingController");
const institutionProfileCtrl = require("../controllers/institutionProfileController");
const { validateCreateJoiningLink } = require("../validators/joiningLinkValidator");

// Content files (lecture notes PDFs, lecture videos) — 50MB cap, broad
// accepted types since a "note" could be a PDF or image, a "video" is
// video, etc.
const uploadContentAsset = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!/^(image\/(png|jpeg|gif)|video\/(webm|mp4)|application\/pdf)$/.test(file.mimetype)) {
      return cb(new Error("Only PNG, JPEG, GIF, MP4, WEBM, or PDF files are allowed."));
    }
    cb(null, true);
  },
});

// Every route here requires a valid admin or super_admin session
router.use(protect, requireAdmin);

// ── Institution branding (own institution) ─────────────────
router.put("/institution/branding", brandingCtrl.updateBranding);
// ── Academic policy (own institution): grading scale, pass mark, attendance ──
router.put("/institution/academic-policy", institutionProfileCtrl.updateAcademicPolicy);

// ── Streams ──────────────────────────────────────────────────
router.post("/streams", ctrl.createStream);
router.put("/streams/:id", ctrl.updateStream);
router.delete("/streams/:id", ctrl.deleteStream);

// ── Batches ──────────────────────────────────────────────────
router.post("/batches", ctrl.createBatch);
router.put("/batches/:id", ctrl.updateBatch);
router.delete("/batches/:id", ctrl.deleteBatch);

// ── Subjects ─────────────────────────────────────────────────
router.post("/subjects", ctrl.createSubject);
router.put("/subjects/:id", ctrl.updateSubject);
router.delete("/subjects/:id", ctrl.deleteSubject);

// ── Students ─────────────────────────────────────────────────
router.post("/students", ctrl.createStudent);
router.put("/students/:id", ctrl.updateStudent);
router.delete("/students/:id", ctrl.deleteStudent);
router.patch("/students/:id/risk-flag", ctrl.setStudentRiskFlag);
router.post("/students/:id/notify-faculty", ctrl.notifyFacultyAboutStudent);

// ── Student Joining Links ────────────────────────────────────
router.post("/joining-links", validateCreateJoiningLink, joiningLinkCtrl.createJoiningLink);
router.get("/joining-links", joiningLinkCtrl.listJoiningLinks);
router.patch("/joining-links/:id/revoke", joiningLinkCtrl.revokeJoiningLink);
router.post("/joining-links/:id/send-email", joiningLinkCtrl.sendJoiningLinkEmailAction);

// ── Faculty ──────────────────────────────────────────────────
router.post("/faculty", ctrl.createFaculty);
router.put("/faculty/:id", ctrl.updateFaculty);
router.delete("/faculty/:id", ctrl.deleteFaculty);

// ── Staff ────────────────────────────────────────────────────
router.post("/staff", ctrl.createStaff);
router.put("/staff/:id", ctrl.updateStaff);
router.delete("/staff/:id", ctrl.deleteStaff);
router.get("/staff-performance", ctrl.getStaffPerformanceOverview);
router.get("/faculty-ratings", ctrl.getFacultyRatingsOverview);
router.post("/time-slots", ctrl.createTimeSlot);
router.post("/timetable-entries", ctrl.createTimetableEntry);
router.delete("/timetable-entries/:id", ctrl.deleteTimetableEntry);
router.post("/staff/:id/performance-reviews", ctrl.createStaffPerformanceReview);

// ── Subject Assignments (faculty ↔ subject ↔ batch) ────────────
router.post("/subject-assignments", ctrl.createSubjectAssignment);
router.delete("/subject-assignments/:id", ctrl.deleteSubjectAssignment);

// ── Content Management ──────────────────────────────────────
router.get("/content", contentCtrl.getContentList);
router.post("/content", contentCtrl.createContent);
router.put("/content/:id", contentCtrl.updateContent);
router.delete("/content/:id", contentCtrl.deleteContent);
router.post("/content/upload", (req, res, next) => {
  uploadContentAsset.single("file")(req, res, (err) => {
    if (err) return res.status(400).json({ success: false, message: err.message });
    next();
  });
}, contentCtrl.uploadContentFile);

module.exports = router;
