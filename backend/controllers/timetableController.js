const Content = require("../models/Content");
const { sendSuccess, sendError } = require("../utils/apiResponse");

// GET /api/planner/timetable
const getPlannerTimetable = async (req, res) => {
  try {
    const slots = await Content.find({
      category: "timetable",
      isActive: true,
      $or: [
        { studentId: req.user._id },
        { batchId: req.user.batchId },
        { studentId: null, batchId: null }, // shared for all
      ],
    })
      .sort({ sortOrder: 1 })
      .lean();

    return sendSuccess(res, 200, "Timetable", { timetable: slots.map((s) => s.payload) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/planner/best-time-slots
const getBestTimeSlots = async (req, res) => {
  try {
    const docs = await Content.find({ category: "best_time_slot", isActive: true }).lean();
    return sendSuccess(res, 200, "Best time slots", {
      slots: docs.map((d) => d.payload?.time || d.payload),
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/planner/class-hours
const getClassHours = async (req, res) => {
  try {
    const docs = await Content.find({ category: "class_hours", isActive: true }).lean();
    return sendSuccess(res, 200, "Class hours", {
      classHours: docs.map((d) => d.payload?.time || d.payload),
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

module.exports = { getPlannerTimetable, getBestTimeSlots, getClassHours };
