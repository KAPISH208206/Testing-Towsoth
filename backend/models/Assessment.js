const mongoose = require("mongoose");

const assessmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    subjectId: { type: String, required: true },
    batchId: { type: String, required: true },
    institutionId: { type: String, default: null, index: true },
    type: {
      type: String,
      enum: ["Quiz", "Assignment", "Midterm", "Final", "Project"],
      default: "Quiz",
    },
    totalMarks: { type: Number, default: 100 },
    weightage: { type: Number, default: 0 }, // % contribution to final grade
    date: { type: String, required: true },
    status: {
      type: String,
      enum: ["Draft", "Published"],
      default: "Published", // an assessment is live the moment a faculty member creates it — no separate publish step exists in the UI
    },
    createdBy: { type: String, default: null },
    questionIds: { type: [String], default: [] },
    generatedMode: {
      type: String,
      enum: ["manual", "auto"],
      default: "manual",
    },
    topicIds: { type: [String], default: [] },
  },
  { timestamps: true }
);

assessmentSchema.index({ subjectId: 1 });
assessmentSchema.index({ batchId: 1 });

module.exports = mongoose.model("Assessment", assessmentSchema);
