const mongoose = require("mongoose");

/**
 * Analytics Model
 * Weekly aggregated snapshot of a student's performance.
 * Recalculated when tests or daily points are saved.
 */
const analyticsSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    weekLabel: { type: String, required: true }, // e.g. "Week 1", "Jun W2"
    weekStart: { type: String, required: true }, // "YYYY-MM-DD"

    // Weekly overview
    avgScore: { type: Number, default: 0 },
    totalStudyHours: { type: Number, default: 0 },
    totalPoints: { type: Number, default: 0 },

    // Subject mastery snapshot
    subjectMastery: [
      {
        subject: String,
        mastery: Number,
        trend: String,
        delta: String,
        _id: false,
      },
    ],

    // Activity distribution (study / test / revision / assignment)
    activityDistribution: [
      {
        name: String,
        value: Number, // percentage
        hours: Number,
        color: String,
        _id: false,
      },
    ],

    // Daily activity (Mon-Sun)
    dailyActivity: [
      {
        day: String,
        hours: Number,
        accuracy: Number,
        _id: false,
      },
    ],

    // Concept progress for key topics
    conceptProgress: [
      {
        topic: String,
        progress: Number,
        status: { type: String, enum: ["strong", "good", "weak"] },
        _id: false,
      },
    ],
  },
  { timestamps: true }
);

analyticsSchema.index({ studentId: 1, weekStart: -1 });

module.exports = mongoose.model("Analytics", analyticsSchema);
