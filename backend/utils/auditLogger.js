const AuditLog = require("../models/AuditLog");

/**
 * recordAudit — fire-and-forget audit log write.
 * Never throws — a logging failure should never break the actual request.
 *
 * Usage:
 *   recordAudit({ req, action: "institution.suspended", resource: "Institution", resourceId: inst._id, details: "..." });
 *
 * Public (signed-out) flows pass `actor` and `institutionId` explicitly so
 * the entry lands in the right institution's feed.
 *
 * Super Admin actions are platform-level: they never carry an
 * institutionId, so they can never appear in an institution admin's feed.
 */
const recordAudit = async ({ req, action, resource, resourceId = null, details = "", status = "success", actor = null, institutionId }) => {
  try {
    const actorRole = actor?.role || req.userRole || "system";
    const tenantId = actorRole === "super_admin"
      ? null
      : (institutionId !== undefined ? institutionId : req.user?.institutionId) ?? null;
    await AuditLog.create({
      actorId: actor?.id?.toString() || req.user?._id?.toString() || "system",
      actorName: actor?.name || req.user?.name || "System",
      actorRole,
      institutionId: tenantId ? tenantId.toString() : null,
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
