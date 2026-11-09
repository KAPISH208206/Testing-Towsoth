const mongoose = require("mongoose");

/**
 * SecurityEvent Model
 * Authentication and credential signals for the Super Admin Security
 * Center: failed sign-ins, rate-limit blocks, refresh-token replay,
 * password changes/resets and forced logouts. Written fire-and-forget by
 * utils/securityEvents.js; expires automatically after RETENTION_DAYS.
 */
const RETENTION_DAYS = 90;

const EVENT_TYPES = [
  "login_failure",      // wrong password / unknown account
  "login_denied",       // correct password, but account or institution is inactive
  "login_blocked",      // sign-in rate limit tripped
  "rate_limited",       // other auth limiter tripped (refresh, change-password, joining link)
  "token_replay",       // a rotated refresh token was presented again → all sessions revoked
  "password_changed",   // user changed their own password
  "password_reset",     // super admin reset a user's password
  "password_reset_requested", // someone asked for a self-service reset link
  "password_reset_completed", // self-service reset link was used
  "account_activated",  // institution admin activated their account
  "sessions_revoked",   // super admin forced a user out of every session
];

const securityEventSchema = new mongoose.Schema(
  {
    type: { type: String, enum: EVENT_TYPES, required: true },
    severity: { type: String, enum: ["low", "medium", "high", "critical"], required: true },
    outcome: { type: String, enum: ["failed", "blocked", "completed"], required: true },
    email: { type: String, default: null },
    role: { type: String, default: null },
    userId: { type: mongoose.Schema.Types.ObjectId, default: null },
    institutionId: { type: String, default: null },
    ipAddress: { type: String, default: null },
    userAgent: { type: String, default: null },
    detail: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

securityEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: RETENTION_DAYS * 24 * 60 * 60 });
securityEventSchema.index({ severity: 1, createdAt: -1 });
securityEventSchema.index({ type: 1, createdAt: -1 });

module.exports = mongoose.model("SecurityEvent", securityEventSchema);
module.exports.EVENT_TYPES = EVENT_TYPES;
module.exports.RETENTION_DAYS = RETENTION_DAYS;
