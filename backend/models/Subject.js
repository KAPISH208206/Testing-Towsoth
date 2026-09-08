const mongoose = require("mongoose");

/**
 * Subject Model
 * Represents a subject assigned to a student (Physics, Chemistry, Maths etc.)
 * Progress updates every time a test result is submitted.
 */
const subjectSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    // Overall mastery % (0-100), recalculated after each test
    mastery: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    trend: {
      type: String,
      enum: ["rising", "stable", "dropping"],
      default: "stable",
    },
    currentFocus: {
      type: String,
      default: "",
    },
    chapter: {
      type: String,
      default: "",
    },
    nextAction: {
      type: String,
      default: "",
    },
    weakClusters: {
      type: [String],
      default: [],
    },
    // Learning loop stats
    learningLoop: {
      watched: { current: { type: Number, default: 0 }, total: { type: Number, default: 0 } },
      practiced: { current: { type: Number, default: 0 }, total: { type: Number, default: 0 } },
      revised: { current: { type: Number, default: 0 }, total: { type: Number, default: 0 } },
      tested: { current: { type: Number, default: 0 }, total: { type: Number, default: 0 } },
    },
    retention: {
      type: Number,
      default: 0,
    },
    lastStudied: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Compound index: one subject per student
subjectSchema.index({ studentId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model("Subject", subjectSchema);
