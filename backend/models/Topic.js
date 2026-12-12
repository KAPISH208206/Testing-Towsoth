const mongoose = require("mongoose");

/**
 * Topic Model
 * Canonical catalog of topics under a subject (e.g. "Electromagnetic
 * Induction" under "Physics"). One set of Topic docs is shared across all
 * students of a given subjectName — per-student progress lives in
 * StudentTopicProgress, not here.
 */
const subtopicSchema = new mongoose.Schema(
  {
    subtopicId: { type: String, required: true },
    title: { type: String, required: true },
    duration: { type: String, default: "" },
  },
  { _id: false }
);

const topicSchema = new mongoose.Schema(
  {
    institutionId: {
      type: String,
      default: null,
      index: true,
    },
    subjectName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    estimatedTime: { type: String, default: "" },
    difficulty: {
      type: String,
      enum: ["Beginner", "Intermediate", "Advanced", "Expert"],
      default: "Intermediate",
    },
    order: { type: Number, default: 0 },
    subtopics: { type: [subtopicSchema], default: [] },
  },
  { timestamps: true }
);

topicSchema.index({ institutionId: 1, subjectName: 1, order: 1 });

module.exports = mongoose.model("Topic", topicSchema);
