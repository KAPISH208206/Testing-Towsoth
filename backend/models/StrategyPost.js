const mongoose = require("mongoose");

/**
 * StrategyPost
 * A peer-written write-up about how a student improved at something.
 * Displayed anonymously in the UI (matches the existing "Anonymous
 * Student" design) but authorId is tracked server-side so an author can
 * manage (delete) their own posts.
 */
const strategyPostSchema = new mongoose.Schema(
  {
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    institutionId: { type: String, default: null, index: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    improvement: { type: String, required: true, trim: true }, // self-reported claim, shown as the author's own words
    topics: { type: [String], default: [] },
    subjectName: { type: String, default: null }, // used to compute the real "verified" cross-check at read time
  },
  { timestamps: true }
);

strategyPostSchema.index({ institutionId: 1, createdAt: -1 });

module.exports = mongoose.model("StrategyPost", strategyPostSchema);
