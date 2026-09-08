const jwt = require("jsonwebtoken");

const generateAccessToken = (userId, role) =>
  jwt.sign({ id: userId, role, type: "access" }, process.env.JWT_ACCESS_SECRET, { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m" });

const generateRefreshToken = (userId, role) =>
  jwt.sign({ id: userId, role, type: "refresh" }, process.env.JWT_REFRESH_SECRET, { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d" });

const verifyAccessToken  = (token) => jwt.verify(token, process.env.JWT_ACCESS_SECRET);
const verifyRefreshToken = (token) => jwt.verify(token, process.env.JWT_REFRESH_SECRET);

const ms = require("ms");
// Was hardcoded to always be 7 days regardless of JWT_REFRESH_EXPIRES_IN —
// meaning if that env var were ever changed, the JWT and its DB-tracked
// expiry (used for the TTL index) would silently disagree.
const getRefreshTokenExpiry = () => {
  const duration = process.env.JWT_REFRESH_EXPIRES_IN || "7d";
  return new Date(Date.now() + ms(duration));
};

module.exports = { generateAccessToken, generateRefreshToken, verifyAccessToken, verifyRefreshToken, getRefreshTokenExpiry };
