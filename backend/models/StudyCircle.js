const mongoose = require("mongoose");

/**
 * StudyCircle
 * A peer study group. Any student can create one; membership is
 * institution-scoped (real peers). memberCount/lastActivityAt are
 * denormalized for fast list reads, kept in sync on join/leave.
 */
const studyCircleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    exam: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    phase: { type: String, required: true, trim: true },
    institutionId: { type: String, default: null, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    memberCount: { type: Number, default: 0 },
    capacity: { type: Number, default: 15 },
    lastActivityAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

studyCircleSchema.index({ institutionId: 1, createdAt: -1 });

module.exports = mongoose.model("StudyCircle", studyCircleSchema);
