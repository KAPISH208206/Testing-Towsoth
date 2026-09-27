const mongoose = require("mongoose");

const unifiedRefreshTokenSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  role: { type: String, enum: ["student","faculty","admin","super_admin"], required: true },
  // SHA-256 hash of the refresh token (see utils/session.js) — never the raw token.
  token: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
  isRevoked: { type: Boolean, default: false },
  // Set when this token was exchanged for a newer one (rotation). A rotated
  // token is accepted for a short grace window (concurrent tabs), after
  // which presenting it again is treated as token theft.
  rotatedAt: { type: Date, default: null },
  // Original login time, carried across rotations.
  startedAt: { type: Date, default: Date.now },
  ipAddress: { type: String, default: null },
  userAgent: { type: String, default: null },
  lastUsedAt: { type: Date, default: null },
}, { timestamps: true });

unifiedRefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
unifiedRefreshTokenSchema.index({ userId: 1, role: 1 });

module.exports = mongoose.model("UnifiedRefreshToken", unifiedRefreshTokenSchema);
