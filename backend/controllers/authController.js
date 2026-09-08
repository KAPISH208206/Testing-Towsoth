const Student    = require("../models/Student");
const Faculty    = require("../models/Faculty");
const Admin      = require("../models/Admin");
const SuperAdmin = require("../models/SuperAdmin");
const Institution = require("../models/Institution");
const UnifiedRefreshToken = require("../models/UnifiedRefreshToken");
const { generateAccessToken, generateRefreshToken, verifyRefreshToken, getRefreshTokenExpiry } = require("../utils/jwtHelper");
const { sendSuccess, sendError } = require("../utils/apiResponse");

const ROLE_MODELS = [
  { role: "super_admin", Model: SuperAdmin },
  { role: "admin",       Model: Admin },
  { role: "faculty",     Model: Faculty },
  { role: "student",     Model: Student },
];

// super_admin is platform-level (no institutionId) and always allowed
// through. Everyone else's access is tied to their institution's status —
// checked at both login and token refresh, so suspending an institution
// actually cuts off access (within one 15-minute access-token lifetime
// for anyone already logged in), not just new logins. Without this, a
// SuperAdmin "Suspend Institution" action updated a database field that
// nothing else ever read.
const checkInstitutionActive = async (user, role) => {
  if (role === "super_admin" || !user.institutionId) return null;
  const institution = await Institution.findById(user.institutionId).select("status name");
  if (!institution) return null; // no institution record yet — don't block on a data gap
  if (institution.status !== "active") {
    return institution.status === "suspended"
      ? "Your institution's account has been suspended. Contact your institution administrator or the platform for details."
      : "Your institution's account is no longer active.";
  }
  return null;
};

const setRefreshCookie = (res, token) => {
  const isProd = process.env.NODE_ENV === "production";
  res.cookie("refreshToken", token, {
    httpOnly: true,
    secure: isProd,                      // HTTPS only in production
    sameSite: isProd ? "none" : "lax",   // "none" required for cross-domain cookies
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

const buildUserPayload = (user, role) => {
  const base = { id: user._id, name: user.name, email: user.email, role, avatar: user.avatar || null };
  if (role === "student")     return { ...base, stream: user.stream, targetRank: user.targetRank, focusModeEnabled: user.focusModeEnabled };
  if (role === "faculty")     return { ...base, department: user.department, designation: user.designation, subjects: user.subjects };
  if (role === "admin")       return { ...base, institutionName: user.institutionName, isMaster: user.isMaster };
  return base;
};

const REDIRECT_MAP = {
  student: "/student/dashboard", faculty: "/faculty/dashboard",
  admin: "/admin/dashboard", super_admin: "/super-admin/dashboard",
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    let user = null; let role = null;
    for (const { role: r, Model } of ROLE_MODELS) {
      const found = await Model.findOne({ email }).select("+password");
      if (found) { user = found; role = r; break; }
    }
    if (!user || !(await user.matchPassword(password))) return sendError(res, 401, "Invalid email or password.");
    if (!user.isActive) return sendError(res, 403, "Account deactivated. Contact admin.");

    const institutionBlockReason = await checkInstitutionActive(user, role);
    if (institutionBlockReason) return sendError(res, 403, institutionBlockReason);

    const accessToken  = generateAccessToken(user._id, role);
    const refreshToken = generateRefreshToken(user._id, role);
    await UnifiedRefreshToken.create({
      userId: user._id,
      role,
      token: refreshToken,
      expiresAt: getRefreshTokenExpiry(),
      ipAddress: req.ip || null,
      userAgent: req.headers["user-agent"] || null,
    });
    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });
    setRefreshCookie(res, refreshToken);

    return sendSuccess(res, 200, "Login successful", {
      accessToken, role, redirectTo: REDIRECT_MAP[role], user: buildUserPayload(user, role),
    });
  } catch (err) { return sendError(res, 500, err.message); }
};

const refreshAccessToken = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) return sendError(res, 401, "No refresh token provided.");
    const decoded = verifyRefreshToken(token);
    const stored  = await UnifiedRefreshToken.findOne({ token, isRevoked: false });
    if (!stored)  return sendError(res, 401, "Refresh token invalid or revoked.");

    const roleEntry = ROLE_MODELS.find((r) => r.role === decoded.role);
    const user = roleEntry ? await roleEntry.Model.findById(decoded.id).select("isActive institutionId") : null;
    if (!user) return sendError(res, 401, "Account no longer exists.");
    if (!user.isActive) return sendError(res, 403, "Account deactivated. Contact admin.");
    const institutionBlockReason = await checkInstitutionActive(user, decoded.role);
    if (institutionBlockReason) return sendError(res, 403, institutionBlockReason);

    stored.lastUsedAt = new Date();
    await stored.save();
    return sendSuccess(res, 200, "Token refreshed", { accessToken: generateAccessToken(decoded.id, decoded.role), role: decoded.role });
  } catch (err) {
    if (err.name === "TokenExpiredError") return sendError(res, 401, "Refresh token expired. Please log in again.");
    return sendError(res, 401, "Invalid refresh token.");
  }
};

const logout = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (token) await UnifiedRefreshToken.findOneAndUpdate({ token }, { isRevoked: true });
    const isProd = process.env.NODE_ENV === "production";
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
    });
    return sendSuccess(res, 200, "Logged out successfully.");
  } catch (err) { return sendError(res, 500, err.message); }
};

const getMe = async (req, res) => {
  try { return sendSuccess(res, 200, "User profile", { user: buildUserPayload(req.user, req.userRole) }); }
  catch (err) { return sendError(res, 500, err.message); }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) return sendError(res, 400, "currentPassword and newPassword are required.");
    if (newPassword.length < 6) return sendError(res, 400, "New password must be at least 6 characters.");
    const MODEL_MAP = { student: Student, faculty: Faculty, admin: Admin, super_admin: SuperAdmin };
    const user = await MODEL_MAP[req.userRole].findById(req.user._id).select("+password");
    if (!user) return sendError(res, 404, "User not found.");
    if (!(await user.matchPassword(currentPassword))) return sendError(res, 400, "Current password is incorrect.");
    user.password = newPassword;
    await user.save();
    return sendSuccess(res, 200, "Password changed successfully.");
  } catch (err) { return sendError(res, 500, err.message); }
};

module.exports = { login, refreshAccessToken, logout, getMe, changePassword };
