const mongoose = require("mongoose");

/**
 * CircleMembership
 * A student can only be in ONE study circle at a time — matches the
 * existing UI's "Leave it to join another" rule. Enforced by the unique
 * index on studentId alone (not studentId+circleId): a student simply
 * cannot have a second membership document while one already exists.
 */
const circleMembershipSchema = new mongoose.Schema(
  {
    circleId: { type: mongoose.Schema.Types.ObjectId, ref: "StudyCircle", required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, unique: true },
    studentName: { type: String, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("CircleMembership", circleMembershipSchema);
