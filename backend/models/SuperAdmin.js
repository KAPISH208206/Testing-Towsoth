const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const superAdminSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 6, select: false },
  role: { type: String, enum: ["super_admin"], default: "super_admin" },
  avatar: { type: String, default: null },
  isActive: { type: Boolean, default: true },
  lastLoginAt: { type: Date, default: null },
  // Access tokens issued before this instant are rejected (password change/reset, force logout).
  sessionsInvalidatedAt: { type: Date, default: null },
  // Set for admin-issued temporary passwords; cleared on first password change.
  mustChangePassword: { type: Boolean, default: false },
}, { timestamps: true });

superAdminSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});
superAdminSchema.methods.matchPassword = async function (plain) {
  return bcrypt.compare(plain, this.password);
};

module.exports = mongoose.model("SuperAdmin", superAdminSchema);
