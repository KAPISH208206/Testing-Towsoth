const mongoose = require("mongoose");

/**
 * DailyPoints Model
 * Tracks total points earned by a student on each calendar day.
 * Used for the points chart in the planner and analytics.
 */
const dailyPointsSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    date: {
      type: String, // "YYYY-MM-DD"
      required: true,
    },
    totalPoints: { type: Number, default: 0 },
    breakdown: {
      study: { type: Number, default: 0 },
      practice: { type: Number, default: 0 },
      revision: { type: Number, default: 0 },
      assignment: { type: Number, default: 0 },
      test: { type: Number, default: 0 },
      deadline: { type: Number, default: 0 },
      personal: { type: Number, default: 0 },
    },
    studyHours: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// One record per student per day
dailyPointsSchema.index({ studentId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("DailyPoints", dailyPointsSchema);
