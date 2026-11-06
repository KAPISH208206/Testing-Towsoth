const bcrypt = require("bcryptjs");
const Institution = require("../models/Institution");
const UnifiedRefreshToken = require("../models/UnifiedRefreshToken");
const { generateAccessToken, verifyRefreshToken } = require("../utils/jwtHelper");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const { MODEL_BY_ROLE, isAccountBlocked } = require("../utils/accounts");
const { hashToken, issueSession, revokeAllSessions, clearRefreshCookie } = require("../utils/session");
const { validatePassword } = require("../utils/passwordPolicy");
const { recordSecurityEvent } = require("../utils/securityEvents");
const { createActivationToken, hashActivationToken } = require("../utils/institutionIdentity");
const { sendAdminPasswordResetEmail } = require("../utils/emailService");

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
  if (role === "admin") return {
    ...base,
    institutionName: user.institutionName,
    isMaster: user.isMaster,
    institutionUserId: user.institutionUserId || undefined,
  };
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
    const rawIdentifier = String(req.body.identifier ?? req.body.email ?? "").trim();
    const isEmail = rawIdentifier.includes("@");
    const identifier = isEmail ? rawIdentifier.toLowerCase() : rawIdentifier.toUpperCase();
    const { password } = req.body;
    let user = null; let role = null;
    for (const r of ROLE_ORDER) {
      const lookup = isEmail
        ? { email: identifier }
        : r === "admin" ? { institutionUserId: identifier } : null;
      const found = lookup ? await MODEL_BY_ROLE[r].findOne(lookup).select("+password") : null;
      if (found) { user = found; role = r; break; }
    }
    const passwordOk = user ? await user.matchPassword(password) : await bcrypt.compare(String(password), DUMMY_HASH);
    if (!user || !passwordOk) {
      recordSecurityEvent(req, user
        ? { type: "login_failure", severity: "medium", outcome: "failed", email: user.email, role, userId: user._id, institutionId: user.institutionId, detail: "Wrong password" }
        : { type: "login_failure", severity: "low", detail: "No account with this identifier" });
      return sendError(res, 401, "Invalid email or User ID or password.");
    }
    if (role === "admin" && user.activationStatus === "pending") {
      return sendError(res, 403, "Activate your administrator account before signing in.");
    }
    if (isAccountBlocked(user)) {
      recordSecurityEvent(req, { type: "login_denied", severity: "medium", outcome: "blocked", email: user.email, role, userId: user._id, institutionId: user.institutionId, detail: "Sign-in to a deactivated account" });
      return sendError(res, 403, "Account deactivated. Contact admin.");
    }

    const institutionBlockReason = await checkInstitutionActive(user, role);
    if (institutionBlockReason) {
      recordSecurityEvent(req, { type: "login_denied", severity: "low", outcome: "blocked", email: user.email, role, userId: user._id, institutionId: user.institutionId, detail: "Institution is not active" });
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

const activateInstitutionAdmin = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;
    const policyError = validatePassword(password);
    if (policyError) return sendError(res, 400, policyError);
    const admin = await MODEL_BY_ROLE.admin.findOne({
      activationTokenHash: hashActivationToken(token),
      activationTokenExpiresAt: { $gt: new Date() },
      activationStatus: "pending",
    }).select("+password +activationTokenHash +activationTokenExpiresAt");
    if (!admin) return sendError(res, 400, "This activation link is invalid, expired, or already used.");

    admin.password = password;
    admin.mustChangePassword = false;
    admin.activationStatus = "active";
    admin.activationTokenHash = null;
    admin.activationTokenExpiresAt = null;
    admin.isActive = true;
    await admin.save();
    recordSecurityEvent(req, { type: "account_activated", severity: "low", outcome: "completed", email: admin.email, role: "admin", userId: admin._id, institutionId: admin.institutionId, detail: "Institution administrator activated account" });
    return sendSuccess(res, 200, "Account activated. You can now sign in.", {
      email: admin.email,
      userId: admin.institutionUserId,
      institutionSlug: (await Institution.findById(admin.institutionId).select("slug").lean())?.slug || null,
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const requestAdminPasswordReset = async (req, res) => {
  try {
    const rawIdentifier = String(req.body.identifier || "").trim();
    const normalized = rawIdentifier.includes("@") ? rawIdentifier.toLowerCase() : rawIdentifier.toUpperCase();
    const admin = await MODEL_BY_ROLE.admin.findOne(
      rawIdentifier.includes("@") ? { email: normalized, isMaster: true } : { institutionUserId: normalized }
    ).select("+passwordResetTokenHash +passwordResetTokenExpiresAt");

    // Always return the same response to prevent account enumeration.
    if (!admin) return sendSuccess(res, 200, "If the account exists, a reset link has been sent.", {});
    const token = createActivationToken();
    admin.passwordResetTokenHash = hashActivationToken(token);
    admin.passwordResetTokenExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await admin.save({ validateBeforeSave: false });
    const institution = await Institution.findById(admin.institutionId).select("name branding slug").lean();
    const base = (process.env.APP_URL || (process.env.CLIENT_ORIGIN || "http://localhost:3000").split(",")[0]).replace(/\/$/, "");
    const emailResult = await sendAdminPasswordResetEmail({
      name: admin.name,
      email: admin.email,
      institutionName: institution?.name || admin.institutionName,
      resetUrl: `${base}/reset-password/${token}`,
      branding: institution?.branding,
    });
    recordSecurityEvent(req, { type: "password_reset_requested", severity: "low", outcome: "completed", email: admin.email, role: "admin", userId: admin._id, institutionId: admin.institutionId, detail: "Administrator password reset requested" });
    return sendSuccess(res, 200, "If the account exists, a reset link has been sent.", { delivered: !!emailResult.success && !emailResult.dev });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const resetAdminPassword = async (req, res) => {
  try {
    const { password } = req.body;
    const policyError = validatePassword(password);
    if (policyError) return sendError(res, 400, policyError);
    const admin = await MODEL_BY_ROLE.admin.findOne({
      passwordResetTokenHash: hashActivationToken(req.params.token),
      passwordResetTokenExpiresAt: { $gt: new Date() },
    }).select("+password +passwordResetTokenHash +passwordResetTokenExpiresAt");
    if (!admin) return sendError(res, 400, "This password reset link is invalid, expired, or already used.");
    admin.password = password;
    admin.mustChangePassword = false;
    admin.isActive = true;
    admin.activationStatus = "active";
    admin.passwordResetTokenHash = null;
    admin.passwordResetTokenExpiresAt = null;
    admin.sessionsInvalidatedAt = new Date();
    await admin.save();
    await revokeAllSessions(admin._id, "admin");
    recordSecurityEvent(req, { type: "password_reset_completed", severity: "medium", outcome: "completed", email: admin.email, role: "admin", userId: admin._id, institutionId: admin.institutionId, detail: "Administrator password reset completed" });
    return sendSuccess(res, 200, "Password reset successfully. You can now sign in.", {});
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { login, refreshAccessToken, logout, getMe, changePassword, activateInstitutionAdmin, requestAdminPasswordReset, resetAdminPassword, ROTATION_GRACE_MS };
