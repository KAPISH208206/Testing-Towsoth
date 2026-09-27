const mongoose = require("mongoose");

/**
 * Content Model
 * Admin uploads all resource content here (videos, notes, timetables, etc.)
 * Students read from this collection — no hardcoded data anywhere.
 *
 * category values:
 *   "video"            — DividedLearn / Enterprise video lectures
 *   "note"             — DividedLearn / notes resources
 *   "topic_video"      — per-topic video resource
 *   "topic_note"       — per-topic note resource
 *   "formula"          — formula resource viewer item
 *   "concept"          — concept resource viewer item
 *   "diagram"          — diagram resource viewer item
 *   "mistake"          — common mistake item
 *   "strategy"         — strategy item
 *   "discussion"       — video player discussion thread
 *   "transcript"       — video player transcript line
 *   "notes_section"    — notes & resources page section
 *   "learning_path"    — learning path module
 *   "revision_session" — revision planner session
 *   "timetable"        — planner timetable slot
 *   "ai_recommendation"— AI guidance recommendation
 *   "learning_hub"     — learning hub item
 */
const contentSchema = new mongoose.Schema(
  {
    category: { type: String, required: true, index: true },
    subjectName: { type: String, default: null, index: true },
    topic: { type: String, default: null },
    // The actual data payload — flexible per category
    payload: { type: mongoose.Schema.Types.Mixed, required: true },
    // Which student this is for (null = shared for all students in batch)
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", default: null, index: true },
    batchId: { type: String, default: null },
    // Owning institution — admins only see/modify their own institution's
    // content and students only receive their own institution's content.
    institutionId: { type: String, default: null, index: true },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

contentSchema.index({ category: 1, subjectName: 1, isActive: 1 });
contentSchema.index({ category: 1, topic: 1, isActive: 1 });

module.exports = mongoose.model("Content", contentSchema);
