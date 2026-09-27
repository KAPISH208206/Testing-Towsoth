// Institution scoping — shared across every controller that lets an
// Admin create, read, update, or delete records. An Admin only ever
// operates within their own institution; super_admin (platform-level
// oversight) is intentionally unscoped. Centralized here so every
// controller applies the exact same rule rather than each reimplementing
// (and potentially drifting from) its own copy.

const Institution = require("../models/Institution");
const { sendError, sendServerError } = require("./apiResponse");

// Stamps institutionId onto a create payload from the requester's own
// account — never trust a client-supplied institutionId on create.
const withInstitution = (payload, req) => ({ ...payload, institutionId: req.user?.institutionId ?? null });

// True if the requester is allowed to read/modify this specific document:
// same institution, or a platform-level super_admin.
const sameInstitution = (doc, req) => req.userRole === "super_admin" || doc.institutionId === (req.user?.institutionId ?? null);

// A Mongo filter object scoping a .find() to the requester's institution
// (empty filter — see everything — for super_admin).
const institutionFilter = (req) => (req.userRole === "super_admin" ? {} : { institutionId: req.user?.institutionId ?? null });

// Filter for content a student may read: their institution's content that
// is shared with every batch, targeted at their batch, or at them alone.
const studentContentScope = (req) => ({
  institutionId: req.user?.institutionId ?? null,
  $and: [
    { $or: [{ batchId: null }, { batchId: req.user?.batchId ?? "__none__" }] },
    { $or: [{ studentId: null }, { studentId: req.user?._id }] },
  ],
});

// Route middleware gating a feature behind SuperAdmin's per-institution
// featuresEnabled toggle (Institutions → Manage Features). Before this,
// toggleInstitutionFeature wrote to that array but nothing anywhere ever
// read it back — every feature was effectively always on regardless of
// what SuperAdmin configured. super_admin bypasses (platform oversight).
// Fails open (allows the request) on a missing institution record rather
// than blocking real usage on a data gap unrelated to the feature itself.
const requireFeature = (featureId) => async (req, res, next) => {
  try {
    if (req.userRole === "super_admin" || !req.user?.institutionId) return next();
    const institution = await Institution.findById(req.user.institutionId).select("featuresEnabled");
    if (!institution) return next();
    if (!institution.featuresEnabled.includes(featureId)) {
      return sendError(res, 403, `This feature isn't enabled for your institution. Contact your institution administrator.`);
    }
    next();
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { withInstitution, sameInstitution, institutionFilter, studentContentScope, requireFeature };
