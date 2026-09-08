const mongoose = require("mongoose");

/**
 * AuditLog
 * Records significant actions taken across the platform
 * (e.g. admin created a student, super admin suspended an institution).
 * Surfaced in the Super Admin > Activity Log section (platform-wide) and
 * the Admin > Dashboard recent-activity widget (institution-scoped).
 */
const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: String, required: true },     // who did it (Mongo _id as string)
    actorName: { type: String, required: true },
    actorRole: {
      type: String,
      enum: ["student", "faculty", "admin", "super_admin", "system"],
      required: true,
    },
    institutionId: { type: String, default: null, index: true }, // null for super_admin/system-level actions
    action: { type: String, required: true },        // e.g. "student.created", "institution.suspended"
    resource: { type: String, required: true },      // e.g. "Student", "Institution"
    resourceId: { type: String, default: null },
    details: { type: String, default: "" },
    ipAddress: { type: String, default: null },
    status: {
      type: String,
      enum: ["success", "warning", "error"],
      default: "success",
    },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actorRole: 1 });

module.exports = mongoose.model("AuditLog", auditLogSchema);
