const mongoose = require("mongoose");

/**
 * A one-time link an admin generates for an existing (admin-created) Student
 * record, letting the student set their own real password. Also doubles
 * as the general cross-role messaging model — see fields below.
 *
 * threadId is deterministic (sorted pair of participant ids) so fetching
 * a conversation is a single indexed query rather than needing a separate
 * Thread collection.
 */
const messageSchema = new mongoose.Schema(
  {
    threadId: { type: String, required: true, index: true },
    senderId: { type: String, required: true },
    senderRole: { type: String, enum: ["student", "faculty", "admin", "super_admin"], required: true },
    senderName: { type: String, required: true },
    recipientId: { type: String, required: true },
    recipientRole: { type: String, enum: ["student", "faculty", "admin", "super_admin"], required: true },
    body: { type: String, required: true, trim: true },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

messageSchema.index({ threadId: 1, createdAt: 1 });
// getThreads queries with $or: [{senderId}, {recipientId}] to find every
// conversation a user is part of — without these, that's a full
// collection scan on every message ever sent.
messageSchema.index({ senderId: 1, createdAt: -1 });
messageSchema.index({ recipientId: 1, createdAt: -1 });

// Builds the same threadId regardless of who is "sender" vs "recipient",
// so two participants always land in one conversation.
messageSchema.statics.buildThreadId = function (idA, idB) {
  return [String(idA), String(idB)].sort().join(":");
};

module.exports = mongoose.model("Message", messageSchema);
