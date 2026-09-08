const mongoose = require("mongoose");

/**
 * FixPlan Model
 * Auto-generated after a test result is submitted.
 * Contains actionable steps to fix a student's weak areas.
 */
const fixStepSchema = new mongoose.Schema(
  {
    step: Number,
    action: String,
    impact: { type: String, enum: ["High", "Medium", "Low"] },
  },
  { _id: false }
);

const fixPlanSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    testResultId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TestResult",
      required: true,
    },
    subjectName: { type: String, required: true },
    weakConcepts: { type: [String], default: [] },
    steps: { type: [fixStepSchema], default: [] },
    isCompleted: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

fixPlanSchema.index({ studentId: 1, testResultId: 1 });

module.exports = mongoose.model("FixPlan", fixPlanSchema);
