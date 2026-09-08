const mongoose = require("mongoose");

/**
 * WeakTopic Model
 * Auto-created / updated when a test result is submitted.
 * Tracks which topics a student consistently struggles with.
 */
const weakTopicSchema = new mongoose.Schema(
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
    subjectName: { type: String, required: true },
    topic: { type: String, required: true },
    // How many times this topic appeared as weak
    frequency: { type: Number, default: 1 },
    // Latest accuracy on this topic (0-100)
    accuracy: { type: Number, default: 0 },
    severity: {
      type: String,
      enum: ["critical", "moderate", "mild"],
      default: "moderate",
    },
    isResolved: { type: Boolean, default: false },
    resolvedAt: { type: Date, default: null },
    lastSeenAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

weakTopicSchema.index({ studentId: 1, topic: 1, subjectName: 1 }, { unique: true });

module.exports = mongoose.model("WeakTopic", weakTopicSchema);
