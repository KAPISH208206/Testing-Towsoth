const mongoose = require("mongoose");

const unifiedRefreshTokenSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  role: { type: String, enum: ["student","faculty","admin","super_admin"], required: true },
  token: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
  isRevoked: { type: Boolean, default: false },
  ipAddress: { type: String, default: null },
  userAgent: { type: String, default: null },
  lastUsedAt: { type: Date, default: null },
}, { timestamps: true });

unifiedRefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
unifiedRefreshTokenSchema.index({ userId: 1, role: 1 });

module.exports = mongoose.model("UnifiedRefreshToken", unifiedRefreshTokenSchema);
