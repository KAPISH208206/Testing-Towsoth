const express = require("express");
const router = express.Router();
const { protect, requireStudent } = require("../middleware/authMiddleware");
const {
  getTodayPoints,
  getWeeklyPoints,
  saveDailyPoints,
  getRevisionItems,
  completeRevision,
  createRevisionItem,
} = require("../controllers/plannerController");
const {
  getPlannerTimetable,
  getBestTimeSlots,
  getClassHours,
} = require("../controllers/timetableController");

// Points
router.get("/points/today", protect, requireStudent, getTodayPoints);
router.get("/points/weekly", protect, requireStudent, getWeeklyPoints);
router.post("/points", protect, requireStudent, saveDailyPoints);

// Revisions
router.get("/revisions", protect, requireStudent, getRevisionItems);
router.post("/revisions/create", protect, requireStudent, createRevisionItem);
router.patch("/revisions/:id/complete", protect, requireStudent, completeRevision);

// Timetable / schedule config (admin-fed content)
router.get("/timetable", protect, requireStudent, getPlannerTimetable);
router.get("/best-time-slots", protect, requireStudent, getBestTimeSlots);
router.get("/class-hours", protect, requireStudent, getClassHours);

module.exports = router;
