const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const adminSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 6, select: false },
  role: { type: String, enum: ["admin"], default: "admin" },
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
}, { timestamps: true });

adminSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});
adminSchema.methods.matchPassword = async function (plain) {
  return bcrypt.compare(plain, this.password);
};

module.exports = mongoose.model("Admin", adminSchema);
