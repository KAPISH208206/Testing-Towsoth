const mongoose = require("mongoose");

/**
 * RevisionItem Model
 * Tracks items in a student's spaced revision queue.
 * Each item is a concept/topic due for revision.
 */
const revisionItemSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    subjectName: { type: String, required: true },
    topic: { type: String, required: true },
    chapter: { type: String, default: "" },
    // Spaced repetition fields
    intervalDays: { type: Number, default: 1 }, // next review in N days
    dueDate: { type: String, required: true },  // "YYYY-MM-DD"
    repetitions: { type: Number, default: 0 },  // how many times reviewed
    easeFactor: { type: Number, default: 2.5 }, // SM-2 algorithm ease
    isCompleted: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
    priority: {
      type: String,
      enum: ["high", "medium", "low"],
      default: "medium",
    },
  },
  { timestamps: true }
);

revisionItemSchema.index({ studentId: 1, dueDate: 1 });
revisionItemSchema.index({ studentId: 1, isCompleted: 1 });

module.exports = mongoose.model("RevisionItem", revisionItemSchema);
