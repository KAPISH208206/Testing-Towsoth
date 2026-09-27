const crypto = require("crypto");
const UnifiedRefreshToken = require("../models/UnifiedRefreshToken");
const { generateAccessToken, generateRefreshToken, getRefreshTokenExpiry } = require("./jwtHelper");

// Refresh tokens are stored only as a SHA-256 hash, so a database dump
// can't be replayed as live sessions.
const hashToken = (raw) => crypto.createHash("sha256").update(raw).digest("hex");

// The refresh cookie is only ever read by /api/auth/refresh and
// /api/auth/logout, so it is scoped to that path.
const COOKIE_PATH = "/api/auth";

const cookieOptions = () => {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: COOKIE_PATH,
  };
};

const setRefreshCookie = (res, token, expiresAt) => {
  res.cookie("refreshToken", token, { ...cookieOptions(), expires: expiresAt });
};

const clearRefreshCookie = (res) => {
  res.clearCookie("refreshToken", cookieOptions());
  // Cookies issued before the path was scoped live at "/".
  res.clearCookie("refreshToken", { ...cookieOptions(), path: "/" });
};

/**
 * Creates a new refresh-token record + cookie and returns a fresh access
 * token. `startedAt` carries the original login time across rotations so
 * the Security Center shows real session age.
 */
const issueSession = async (req, res, userId, role, { startedAt } = {}) => {
  const refreshToken = generateRefreshToken(userId, role);
  const expiresAt = getRefreshTokenExpiry();
  await UnifiedRefreshToken.create({
    userId,
    role,
    token: hashToken(refreshToken),
    expiresAt,
    startedAt: startedAt || new Date(),
    ipAddress: req.ip || null,
    userAgent: req.headers["user-agent"] || null,
  });
  setRefreshCookie(res, refreshToken, expiresAt);
  return generateAccessToken(userId, role);
};

const revokeAllSessions = (userId, role) =>
  UnifiedRefreshToken.updateMany({ userId, role, isRevoked: false }, { isRevoked: true });

module.exports = {
  cookieOptions, hashToken, issueSession, revokeAllSessions, setRefreshCookie, clearRefreshCookie };
