const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    institutionId: { type: String, default: null, index: true },
    subjectId: { type: String, required: true, index: true },
    subjectName: { type: String, required: true, trim: true },
    topicId: { type: String, default: null, index: true },
    topicName: { type: String, default: "General", trim: true },
    questionText: { type: String, required: true, trim: true },
    questionType: {
      type: String,
      enum: ["MCQ", "Short Answer", "True/False"],
      default: "MCQ",
    },
    options: { type: [String], default: [] },
    correctAnswer: { type: String, required: true, trim: true },
    explanation: { type: String, default: "" },
    difficulty: {
      type: String,
      enum: ["Easy", "Medium", "Hard"],
      default: "Medium",
    },
    marks: { type: Number, default: 1, min: 1, max: 100 },
    createdBy: { type: String, default: null },
    status: {
      type: String,
      enum: ["Draft", "Published"],
      default: "Published",
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

questionSchema.index({ institutionId: 1, subjectId: 1, topicId: 1, status: 1 });

module.exports = mongoose.model("Question", questionSchema);
