const { verifyAccessToken } = require("../utils/jwtHelper");
const { sendError } = require("../utils/apiResponse");
const { getSystemState } = require("../utils/systemState");
const Student = require("../models/Student");
const Faculty = require("../models/Faculty");
const Admin = require("../models/Admin");
const SuperAdmin = require("../models/SuperAdmin");
const Institution = require("../models/Institution");
const { isAccountBlocked } = require("../utils/accounts");

const MODEL_MAP = { student: Student, faculty: Faculty, admin: Admin, super_admin: SuperAdmin };

// Institution status, cached briefly so suspending an institution takes
// effect on every request within seconds (not only at the next token
// refresh) without a DB lookup per request. Cleared explicitly whenever a
// super admin changes an institution's status.
const INSTITUTION_CACHE_MS = 30 * 1000;
const institutionStatusCache = new Map(); // id -> { status, at }
const getInstitutionStatus = async (institutionId) => {
  const hit = institutionStatusCache.get(institutionId);
  if (hit && Date.now() - hit.at < INSTITUTION_CACHE_MS) return hit.status;
  const inst = await Institution.findById(institutionId).select("status").lean();
  const status = inst ? inst.status : "active"; // no record — don't block on a data gap
  institutionStatusCache.set(institutionId, { status, at: Date.now() });
  return status;
};
const invalidateInstitutionStatus = (institutionId) => institutionStatusCache.delete(String(institutionId));

// Routes a user with a temporary (admin-issued) password may still use:
// enough to see who they are, change the password, and log out.
const PASSWORD_CHANGE_ALLOWED = ["/api/auth/me", "/api/auth/change-password", "/api/auth/logout"];

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return sendError(res, 401, "Not authorised. No token provided.");
    }
    const token = authHeader.slice(7);
    const decoded = verifyAccessToken(token);

    const Model = MODEL_MAP[decoded.role];
    if (!Model) return sendError(res, 401, "Invalid role in token.");

    const user = await Model.findById(decoded.id).select("-password");
    if (!user) return sendError(res, 401, "Account not found.");
    if (isAccountBlocked(user)) return sendError(res, 403, "Account deactivated. Contact admin.");
    const issuedAtMs = decoded.iatMs ?? decoded.iat * 1000;
    if (user.sessionsInvalidatedAt && issuedAtMs < user.sessionsInvalidatedAt.getTime()) {
      return sendError(res, 401, "Session expired. Please log in again.");
    }

    req.user = user;
    req.userRole = decoded.role;

    if (decoded.role !== "super_admin" && user.institutionId) {
      const status = await getInstitutionStatus(user.institutionId);
      if (status !== "active") {
        return sendError(res, 403, status === "suspended"
          ? "Your institution's account has been suspended. Contact your institution administrator or the platform for details."
          : "Your institution's account is no longer active.");
      }
    }

    if (user.mustChangePassword && !PASSWORD_CHANGE_ALLOWED.includes(req.originalUrl.split("?")[0])) {
      return res.status(403).json({ success: false, code: "PASSWORD_CHANGE_REQUIRED", message: "Please set a new password before continuing." });
    }

    // Emergency controls: super_admin is always exempt, so a kill switch or
    // freeze can never lock out the one role that can undo it.
    if (decoded.role !== "super_admin") {
      const { isFrozen, isKilled } = getSystemState();
      if (isKilled) {
        return sendError(res, 503, "The platform is temporarily unavailable. Please try again later.");
      }
      const isWrite = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);
      if (isFrozen && isWrite) {
        return sendError(res, 503, "The platform is in read-only maintenance mode right now. Please try again shortly.");
      }
    }

    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") return sendError(res, 401, "Access token expired. Please refresh.");
    if (err.name === "JsonWebTokenError" || err.name === "NotBeforeError") return sendError(res, 401, "Invalid token.");
    return next(err);
  }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.userRole)) return sendError(res, 403, "You don't have permission to perform this action.");
  next();
};

const requireStudent    = requireRole("student");
const requireFaculty    = requireRole("faculty", "admin", "super_admin");
const requireAdmin      = requireRole("admin", "super_admin");
const requireSuperAdmin = requireRole("super_admin");

module.exports = { protect, requireRole, requireStudent, requireFaculty, requireAdmin, requireSuperAdmin, invalidateInstitutionStatus, INSTITUTION_CACHE_MS };
