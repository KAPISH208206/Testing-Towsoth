const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const adminSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 6, select: false },
  role: { type: String, enum: ["admin"], default: "admin" },
  adminType: { type: String, enum: ["institution_admin"], default: "institution_admin" },
  institutionUserId: {
    type: String,
    unique: true,
    sparse: true,
    immutable: true,
    trim: true,
    uppercase: true,
    match: [/^TOW-[A-Z0-9]{2,6}-ADM-\d{3,}$/, "Institution user ID must look like TOW-ABC-ADM-001."],
  },
  institutionName: { type: String, default: "Towsoth Edu" },
  institutionId: { type: String, default: null },
  avatar: { type: String, default: null },
  isMaster: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
  platformSuspended: { type: Boolean, default: false }, // Super Admin hold — see Student.js
  lastLoginAt: { type: Date, default: null },
  // Access tokens issued before this instant are rejected (password change/reset, force logout).
  sessionsInvalidatedAt: { type: Date, default: null },
  // Set for admin-issued temporary passwords; cleared on first password change.
  mustChangePassword: { type: Boolean, default: false },
  activationStatus: { type: String, enum: ["pending", "active"], default: "active" },
  activationTokenHash: { type: String, select: false, default: null },
  activationTokenExpiresAt: { type: Date, select: false, default: null },
  passwordResetTokenHash: { type: String, select: false, default: null },
  passwordResetTokenExpiresAt: { type: Date, select: false, default: null },
}, { timestamps: true });

adminSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});
adminSchema.methods.matchPassword = async function (plain) {
  return bcrypt.compare(plain, this.password);
};

adminSchema.index({ institutionId: 1 });
adminSchema.index({ institutionId: 1, isMaster: 1 });
// Activation and reset links are looked up by hash on unauthenticated routes.
adminSchema.index({ activationTokenHash: 1 }, { sparse: true });
adminSchema.index({ passwordResetTokenHash: 1 }, { sparse: true });

module.exports = mongoose.model("Admin", adminSchema);
