const mongoose = require("mongoose");

/**
 * Task Model
 * Student's daily planner tasks. Created by student, tracked for points.
 */
const taskSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    title: { type: String, required: true, trim: true },
    subject: { type: String, default: null },
    dueDate: { type: String, required: true }, // stored as "YYYY-MM-DD"
    dueTime: { type: String, default: null },
    priority: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium",
    },
    status: {
      type: String,
      enum: ["pending", "in-progress", "completed"],
      default: "pending",
    },
    type: {
      type: String,
      enum: ["study", "practice", "revision", "assignment", "test", "deadline", "personal"],
      default: "study",
    },
    estimatedTime: { type: Number, default: null }, // minutes
    notes: { type: String, default: "" },
    completedAt: { type: Date, default: null },
    pointsEarned: { type: Number, default: 0 },
  },
  { timestamps: true }
);

taskSchema.index({ studentId: 1, dueDate: 1 });
taskSchema.index({ studentId: 1, status: 1 });

module.exports = mongoose.model("Task", taskSchema);
