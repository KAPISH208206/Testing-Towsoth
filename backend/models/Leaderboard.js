const mongoose = require("mongoose");

/**
 * Leaderboard Model
 * Stores a student's rank entry for a given category + period.
 * Recalculated periodically (weekly/monthly) or on test submission.
 */
const leaderboardSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    studentName: { type: String, required: true },
    // Category: "overall" | "physics" | "chemistry" | "math"
    category: { type: String, required: true },
    // Period: "weekly" | "monthly" | "allTime"
    period: {
      type: String,
      enum: ["weekly", "monthly", "allTime"],
      default: "allTime",
    },
    rank: { type: Number, required: true },
    score: { type: Number, default: 0 },
    percentile: { type: Number, default: 0 },
    totalParticipants: { type: Number, default: 0 },
    // Change from last period
    rankChange: { type: Number, default: 0 }, // positive = improved
    periodLabel: { type: String, default: "" }, // "Jun W1", "May 2024"
  },
  { timestamps: true }
);

leaderboardSchema.index({ category: 1, period: 1, rank: 1 });
leaderboardSchema.index({ studentId: 1, category: 1, period: 1 });

module.exports = mongoose.model("Leaderboard", leaderboardSchema);
