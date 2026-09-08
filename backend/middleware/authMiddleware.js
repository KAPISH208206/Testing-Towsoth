const { verifyAccessToken } = require("../utils/jwtHelper");
const { sendError } = require("../utils/apiResponse");
const { getSystemState } = require("../utils/systemState");
const Student = require("../models/Student");
const Faculty = require("../models/Faculty");
const Admin = require("../models/Admin");
const SuperAdmin = require("../models/SuperAdmin");

const MODEL_MAP = { student: Student, faculty: Faculty, admin: Admin, super_admin: SuperAdmin };

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return sendError(res, 401, "Not authorised. No token provided.");
    }
    const token = authHeader.split(" ")[1];
    const decoded = verifyAccessToken(token);

    const Model = MODEL_MAP[decoded.role];
    if (!Model) return sendError(res, 401, "Invalid role in token.");

    const user = await Model.findById(decoded.id).select("-password");
    if (!user) return sendError(res, 401, "Account not found.");
    if (!user.isActive) return sendError(res, 403, "Account deactivated. Contact admin.");

    req.user = user;
    req.userRole = decoded.role;

    // Emergency controls (real, backing Emergency Controls in
    // SuperAdmin): super_admin is always exempt, so a kill switch or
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
    return sendError(res, 401, "Invalid token.");
  }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.userRole)) return sendError(res, 403, `Access denied. Required role: ${roles.join(" or ")}.`);
  next();
};

const requireStudent    = requireRole("student");
const requireFaculty    = requireRole("faculty", "admin", "super_admin");
const requireAdmin      = requireRole("admin", "super_admin");
const requireSuperAdmin = requireRole("super_admin");

module.exports = { protect, requireRole, requireStudent, requireFaculty, requireAdmin, requireSuperAdmin };
