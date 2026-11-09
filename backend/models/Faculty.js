const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const facultySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 6, select: false },
  role: { type: String, enum: ["faculty"], default: "faculty" },
  employeeId: { type: String, default: null },
  department: { type: String, default: null },
  designation: { type: String, default: null },
  specialization: { type: String, default: null },
  subjects: { type: [String], default: [] },
  batchIds: { type: [String], default: [] },
  institutionId: { type: String, default: null },
  avatar: { type: String, default: null },
  isActive: { type: Boolean, default: true },
  platformSuspended: { type: Boolean, default: false }, // Super Admin hold — see Student.js
  lastLoginAt: { type: Date, default: null },
  // Access tokens issued before this instant are rejected (password change/reset, force logout).
  sessionsInvalidatedAt: { type: Date, default: null },
  // Set for admin-issued temporary passwords; cleared on first password change.
  mustChangePassword: { type: Boolean, default: false },
  // Self-service password recovery: only the SHA-256 hash of the emailed
  // token is stored, it is single-use, and it expires (see authController).
  passwordResetTokenHash: { type: String, select: false, default: null },
  passwordResetTokenExpiresAt: { type: Date, select: false, default: null },
}, { timestamps: true });

facultySchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});
facultySchema.methods.matchPassword = async function (plain) {
  return bcrypt.compare(plain, this.password);
};

facultySchema.index({ institutionId: 1 });
facultySchema.index({ passwordResetTokenHash: 1 }, { sparse: true });

module.exports = mongoose.model("Faculty", facultySchema);
