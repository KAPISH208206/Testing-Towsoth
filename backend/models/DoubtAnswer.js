const mongoose = require("mongoose");

/**
 * DoubtAnswer
 * A real answer to a Doubt, from either a peer student or a faculty
 * member. authorRole lets the UI show a "Faculty" badge distinctly from
 * a peer answer.
 */
const doubtAnswerSchema = new mongoose.Schema(
  {
    doubtId: { type: mongoose.Schema.Types.ObjectId, ref: "Doubt", required: true, index: true },
    authorId: { type: String, required: true },
    authorName: { type: String, required: true },
    authorRole: { type: String, enum: ["student", "faculty"], required: true },
    answerText: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("DoubtAnswer", doubtAnswerSchema);
