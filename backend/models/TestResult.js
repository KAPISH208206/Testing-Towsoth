const mongoose = require("mongoose");

/**
 * TestResult Model
 * Created when a student submits a test.
 * Triggers weak topic detection, fix plans, points, and analytics updates.
 */

const topicBreakdownSchema = new mongoose.Schema(
  {
    topic: String,
    correct: Number,
    total: Number,
    accuracy: Number, // percentage
    trend: { type: String, enum: ["stable", "dropping", "rising"], default: "stable" },
  },
  { _id: false }
);

const testResultSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subject",
      default: null,
    },
    subjectName: {
      type: String,
      required: true,
    },
    testName: {
      type: String,
      required: true,
    },
    testType: {
      type: String,
      enum: ["recursive", "mock", "chapter"],
      default: "mock",
    },
    // Scores
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    maxScore: {
      type: Number,
      default: 100,
    },
    percentile: {
      type: Number,
      default: null,
    },
    rank: {
      type: Number,
      default: null,
    },
    accuracy: {
      type: Number,
      default: null,
    },
    speed: {
      type: Number,
      default: null, // questions per minute or % of time used
    },
    marksLostReason: {
      type: String,
      default: "",
    },
    // Per-topic breakdown
    topicBreakdown: {
      type: [topicBreakdownSchema],
      default: [],
    },
    // Weak concepts identified from this test
    weakConcepts: {
      type: [String],
      default: [],
    },
    // Confidence ratings per question (optional, for future AI use)
    confidenceRatings: {
      type: [Number],
      default: [],
    },
    // Was a fix plan auto-generated for this result?
    fixPlanGenerated: {
      type: Boolean,
      default: false,
    },
    attemptNumber: {
      type: Number,
      default: 1,
    },
    takenAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

testResultSchema.index({ studentId: 1, takenAt: -1 });
testResultSchema.index({ studentId: 1, subjectId: 1 });

module.exports = mongoose.model("TestResult", testResultSchema);
