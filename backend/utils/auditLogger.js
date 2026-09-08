const AuditLog = require("../models/AuditLog");

/**
 * recordAudit — fire-and-forget audit log write.
 * Never throws — a logging failure should never break the actual request.
 *
 * Usage:
 *   recordAudit({ req, action: "institution.suspended", resource: "Institution", resourceId: inst._id, details: "..." });
 */
const recordAudit = async ({ req, action, resource, resourceId = null, details = "", status = "success" }) => {
  try {
    await AuditLog.create({
      actorId: req.user?._id?.toString() || "system",
      actorName: req.user?.name || "System",
      actorRole: req.userRole || "system",
      institutionId: req.user?.institutionId ?? null,
      action,
      resource,
      resourceId: resourceId ? resourceId.toString() : null,
      details,
      ipAddress: req.ip || req.headers["x-forwarded-for"] || null,
      status,
    });
  } catch (err) {
    console.error("⚠️  Failed to write audit log:", err.message);
  }
};

module.exports = { recordAudit };
