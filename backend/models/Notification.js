const mongoose = require("mongoose");

/**
 * Notification Model
 *
 * A per-user notification feed entry. Triggered by real events elsewhere
 * in the app (assessment created, marks published, subject assigned,
 * message received) rather than being a standalone feature — see
 * utils/notify.js for the single helper every trigger site calls.
 */
const notificationSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    userRole: { type: String, enum: ["student", "faculty", "admin", "super_admin"], required: true },
    type: {
      type: String,
      enum: [
        "assessment.created",
        "marks.published",
        "subject.assigned",
        "message.received",
        "attendance.low",
        "student.risk_alert",
      ],
      required: true,
    },
    title: { type: String, required: true },
    body: { type: String, default: "" },
    link: { type: String, default: null },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
