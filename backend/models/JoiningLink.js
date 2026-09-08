const mongoose = require("mongoose");

/**
 * JoiningLink Model
 * Created by Admin for ONE specific prospective student (name/rollNo/batch
 * chosen up front). The student opens the link, sets their own password,
 * and their real Student account is created at that point — not before.
 *
 * Security:
 * - We store only a SHA-256 hash of the token, never the raw token. The
 *   raw token exists only in the URL handed to the student (same pattern
 *   as a password-reset link). A DB dump alone can't be used to join.
 * - Single-use: `isUsed` flips true the moment a Student is created from
 *   it, and every subsequent attempt with the same token is rejected.
 * - `expiresAt` is enforced on every read, not just at creation.
 */
const joiningLinkSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true, unique: true, index: true },

    // Pre-filled by the admin — the student cannot change these via the
    // public join form, only supply a password (and optionally phone).
    name: { type: String, required: true, trim: true },
    rollNo: { type: String, required: true, trim: true },
    email: { type: String, default: null, lowercase: true, trim: true },
    phone: { type: String, default: null },
    streamId: { type: String, required: true },
    batchId: { type: String, required: true },
    institutionId: { type: String, default: null },
    institutionName: { type: String, default: "Towsoth Edu" },

    createdByAdminId: { type: String, default: null },
    createdByAdminName: { type: String, default: null },

    expiresAt: { type: Date, required: true },
    isUsed: { type: Boolean, default: false },
    usedAt: { type: Date, default: null },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", default: null },
    isRevoked: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// One active/historical link per (rollNo, batch) is looked up on
// regenerate — not unique-constrained, since a used link should stay in
// history and a fresh one is a new document.
joiningLinkSchema.index({ rollNo: 1, batchId: 1, isUsed: 1, isRevoked: 1 });

module.exports = mongoose.model("JoiningLink", joiningLinkSchema);
