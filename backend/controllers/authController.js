const bcrypt = require("bcryptjs");
const Institution = require("../models/Institution");
const UnifiedRefreshToken = require("../models/UnifiedRefreshToken");
const { generateAccessToken, verifyRefreshToken } = require("../utils/jwtHelper");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const { MODEL_BY_ROLE, isAccountBlocked } = require("../utils/accounts");
const { hashToken, issueSession, revokeAllSessions, clearRefreshCookie } = require("../utils/session");
const { validatePassword } = require("../utils/passwordPolicy");
const { recordSecurityEvent } = require("../utils/securityEvents");

// Fixed lookup order for the shared login form.
const ROLE_ORDER = ["super_admin", "admin", "faculty", "student"];

// A rotated refresh token stays usable (for minting an access token only)
// this long, so two tabs refreshing at the same moment don't log each
// other out. Replaying it after this window is treated as theft.
const ROTATION_GRACE_MS = 60 * 1000;

// Compared against when no account matches, so a missing email costs the
// same bcrypt time as a wrong password (no account-enumeration by timing).
const DUMMY_HASH = bcrypt.hashSync("timing-equaliser-not-a-password", 10);

// super_admin is platform-level (no institutionId) and always allowed
// through. Everyone else's access is tied to their institution's status.
const checkInstitutionActive = async (user, role) => {
  if (role === "super_admin" || !user.institutionId) return null;
  const institution = await Institution.findById(user.institutionId).select("status name");
  if (!institution) return null;
  if (institution.status !== "active") {
    return institution.status === "suspended"
      ? "Your institution's account has been suspended. Contact your institution administrator or the platform for details."
      : "Your institution's account is no longer active.";
  }
  return null;
};

const buildUserPayload = (user, role) => {
  const base = {
    id: user._id, name: user.name, email: user.email, role, avatar: user.avatar || null,
    mustChangePassword: !!user.mustChangePassword,
  };
  if (role === "student") return { ...base, stream: user.stream, targetRank: user.targetRank, focusModeEnabled: user.focusModeEnabled };
  if (role === "faculty") return { ...base, department: user.department, designation: user.designation, subjects: user.subjects };
  if (role === "admin") return { ...base, institutionName: user.institutionName, isMaster: user.isMaster };
  return base;
};

// Students and faculty see their own institution's name in the app header.
const withInstitutionName = async (payload, user, role) => {
  if ((role === "student" || role === "faculty") && user.institutionId) {
    const institution = await Institution.findById(user.institutionId).select("name type").lean();
    if (institution) return { ...payload, institutionName: institution.name, institutionType: institution.type };
  }
  return payload;
};

const REDIRECT_MAP = {
  student: "/student/dashboard", faculty: "/faculty/dashboard",
  admin: "/admin/dashboard", super_admin: "/super-admin/dashboard",
};

const login = async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const { password } = req.body;
    let user = null; let role = null;
    for (const r of ROLE_ORDER) {
      const found = await MODEL_BY_ROLE[r].findOne({ email }).select("+password");
      if (found) { user = found; role = r; break; }
    }
    const passwordOk = user ? await user.matchPassword(password) : await bcrypt.compare(String(password), DUMMY_HASH);
    if (!user || !passwordOk) {
      recordSecurityEvent(req, user
        ? { type: "login_failure", severity: "medium", outcome: "failed", email, role, userId: user._id, institutionId: user.institutionId, detail: "Wrong password" }
        : { type: "login_failure", severity: "low", outcome: "failed", email, detail: "No account with this email" });
      return sendError(res, 401, "Invalid email or password.");
    }
    if (isAccountBlocked(user)) {
      recordSecurityEvent(req, { type: "login_denied", severity: "medium", outcome: "blocked", email, role, userId: user._id, institutionId: user.institutionId, detail: "Sign-in to a deactivated account" });
      return sendError(res, 403, "Account deactivated. Contact admin.");
    }

    const institutionBlockReason = await checkInstitutionActive(user, role);
    if (institutionBlockReason) {
      recordSecurityEvent(req, { type: "login_denied", severity: "low", outcome: "blocked", email, role, userId: user._id, institutionId: user.institutionId, detail: "Institution is not active" });
      return sendError(res, 403, institutionBlockReason);
    }

    const accessToken = await issueSession(req, res, user._id, role);
    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });

    return sendSuccess(res, 200, "Login successful", {
      accessToken, role, redirectTo: REDIRECT_MAP[role], user: await withInstitutionName(buildUserPayload(user, role), user, role),
    });
  } catch (err) { return sendServerError(res, err); }
};

const refreshAccessToken = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) return sendError(res, 401, "No refresh token provided.");
    let decoded;
    try {
      decoded = verifyRefreshToken(token);
    } catch (err) {
      clearRefreshCookie(res);
      return sendError(res, 401, err.name === "TokenExpiredError" ? "Refresh token expired. Please log in again." : "Invalid refresh token.");
    }

    const tokenHash = hashToken(token);
    // Atomically claim the token for rotation — exactly one concurrent
    // request wins; the others fall into the grace-window branch below.
    const claimed = await UnifiedRefreshToken.findOneAndUpdate(
      { token: tokenHash, isRevoked: false },
      { isRevoked: true, rotatedAt: new Date(), lastUsedAt: new Date() },
      { new: false }
    );
    const rotate = !!claimed;
    const startedAt = claimed?.startedAt;
    if (!claimed) {
      const stored = await UnifiedRefreshToken.findOne({ token: tokenHash });
      const inGrace = stored?.rotatedAt && Date.now() - stored.rotatedAt.getTime() < ROTATION_GRACE_MS;
      if (!inGrace) {
        // A rotated token presented again after the grace window means it
        // was copied — end every session for this account.
        if (stored?.rotatedAt) {
          await revokeAllSessions(stored.userId, stored.role);
          const owner = await MODEL_BY_ROLE[stored.role]?.findById(stored.userId).select("email institutionId").lean();
          recordSecurityEvent(req, { type: "token_replay", severity: "critical", outcome: "blocked", email: owner?.email, role: stored.role, userId: stored.userId, institutionId: owner?.institutionId, detail: "A used refresh token was presented again (possible token theft) — every session for this account was ended" });
        }
        clearRefreshCookie(res);
        return sendError(res, 401, "Session expired. Please log in again.");
      }
    }

    const Model = MODEL_BY_ROLE[decoded.role];
    const user = Model ? await Model.findById(decoded.id).select("isActive platformSuspended institutionId") : null;
    if (!user) { clearRefreshCookie(res); return sendError(res, 401, "Account no longer exists."); }
    if (isAccountBlocked(user)) { clearRefreshCookie(res); return sendError(res, 403, "Account deactivated. Contact admin."); }
    const institutionBlockReason = await checkInstitutionActive(user, decoded.role);
    if (institutionBlockReason) { clearRefreshCookie(res); return sendError(res, 403, institutionBlockReason); }

    const accessToken = rotate
      ? await issueSession(req, res, user._id, decoded.role, { startedAt })
      : generateAccessToken(user._id, decoded.role);
    return sendSuccess(res, 200, "Token refreshed", { accessToken, role: decoded.role, userId: user._id.toString() });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const logout = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (token) await UnifiedRefreshToken.findOneAndUpdate({ token: hashToken(token) }, { isRevoked: true });
    clearRefreshCookie(res);
    return sendSuccess(res, 200, "Logged out successfully.");
  } catch (err) { return sendServerError(res, err); }
};

const getMe = async (req, res) => {
  try {
    return sendSuccess(res, 200, "User profile", {
      user: await withInstitutionName(buildUserPayload(req.user, req.userRole), req.user, req.userRole),
      role: req.userRole,
      redirectTo: REDIRECT_MAP[req.userRole],
    });
  } catch (err) { return sendServerError(res, err); }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) return sendError(res, 400, "currentPassword and newPassword are required.");
    const policyError = validatePassword(newPassword);
    if (policyError) return sendError(res, 400, policyError);
    if (currentPassword === newPassword) return sendError(res, 400, "New password must be different from the current password.");

    const Model = MODEL_BY_ROLE[req.userRole];
    const user = await Model.findById(req.user._id).select("+password");
    if (!user) return sendError(res, 404, "User not found.");
    if (!(await user.matchPassword(currentPassword))) return sendError(res, 400, "Current password is incorrect.");

    user.password = newPassword;
    user.mustChangePassword = false;
    user.sessionsInvalidatedAt = new Date();
    await user.save();

    // Every other session (other devices, a stolen token) ends now; this
    // client gets a fresh session so the user isn't kicked out.
    await revokeAllSessions(user._id, req.userRole);
    const accessToken = await issueSession(req, res, user._id, req.userRole);
    recordSecurityEvent(req, { type: "password_changed", severity: "low", outcome: "completed", email: user.email, role: req.userRole, userId: user._id, institutionId: user.institutionId, detail: "Password changed by the account owner; other sessions ended" });
    return sendSuccess(res, 200, "Password changed successfully.", { accessToken });
  } catch (err) { return sendServerError(res, err); }
};

module.exports = { login, refreshAccessToken, logout, getMe, changePassword, ROTATION_GRACE_MS };
