const mongoose = require("mongoose");

/**
 * StudentTopicProgress Model
 * One doc per (student, topic). Tracks which subtopics this specific
 * student has completed. progress/status are derived and stored for fast
 * reads, recomputed on every subtopic toggle.
 */
const studentTopicProgressSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true,
    },
    topicId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Topic",
      required: true,
    },
    subjectName: { type: String, required: true },
    completedSubtopicIds: { type: [String], default: [] },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    status: {
      type: String,
      enum: ["not-started", "in-progress", "completed"],
      default: "not-started",
    },
    lastAccessedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

studentTopicProgressSchema.index({ studentId: 1, topicId: 1 }, { unique: true });

module.exports = mongoose.model("StudentTopicProgress", studentTopicProgressSchema);
