const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const ms = require("ms");

// jwtid makes every token unique. Without it, two tokens issued to the
// same user in the same second were byte-identical, which collided on the
// refresh-token unique index (concurrent logins → 500).
// iatMs: millisecond issue time, so a password change / force logout can
// invalidate tokens minted earlier in the same second (JWT iat is seconds).
const generateAccessToken = (userId, role) =>
  jwt.sign({ id: userId, role, type: "access", iatMs: Date.now() }, process.env.JWT_ACCESS_SECRET, {
    expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    jwtid: crypto.randomUUID(),
  });

const generateRefreshToken = (userId, role) =>
  jwt.sign({ id: userId, role, type: "refresh" }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
    jwtid: crypto.randomUUID(),
  });

// Algorithm pinned; token type checked so a refresh token can never be
// presented as an access token (or vice versa) even if secrets were shared.
const verifyAccessToken = (token) => {
  const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET, { algorithms: ["HS256"] });
  if (decoded.type !== "access") throw new jwt.JsonWebTokenError("wrong token type");
  return decoded;
};
const verifyRefreshToken = (token) => {
  const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET, { algorithms: ["HS256"] });
  if (decoded.type !== "refresh") throw new jwt.JsonWebTokenError("wrong token type");
  return decoded;
};

// DB-tracked expiry (TTL index) always matches the JWT's own lifetime.
const getRefreshTokenExpiry = () => {
  const duration = process.env.JWT_REFRESH_EXPIRES_IN || "7d";
  return new Date(Date.now() + ms(duration));
};

module.exports = { generateAccessToken, generateRefreshToken, verifyAccessToken, verifyRefreshToken, getRefreshTokenExpiry };
