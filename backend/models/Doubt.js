const mongoose = require("mongoose");

/**
 * Doubt
 * A question a student posts for peers (and faculty) to answer.
 * Scoped to the asker's institution — "peer learning" should mean actual
 * peers (same institution), not the entire platform.
 */
const doubtSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    studentName: { type: String, required: true },
    institutionId: { type: String, default: null, index: true },
    subjectName: { type: String, required: true, trim: true },
    question: { type: String, required: true, trim: true },
    status: { type: String, enum: ["pending", "answered"], default: "pending" },
    answerCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

doubtSchema.index({ institutionId: 1, createdAt: -1 });
doubtSchema.index({ institutionId: 1, subjectName: 1 });

module.exports = mongoose.model("Doubt", doubtSchema);
