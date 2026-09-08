const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const staffSchema = new mongoose.Schema({
  employeeId: String, name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, select: false }, department: String,
  role: { type: String, default: "staff" },
  status: { type: String, enum: ["Active","On Leave","Inactive"], default: "Active" },
  joinedDate: { type: String, default: () => new Date().toISOString().split("T")[0] },
  profileImage: String, isActive: { type: Boolean, default: true },
  institutionId: { type: String, default: null, index: true },
}, { timestamps: true });
staffSchema.pre("save", async function(next) {
  if (!this.isModified("password") || !this.password) return next();
  this.password = await bcrypt.hash(this.password, 10); next();
});
module.exports = mongoose.model("Staff", staffSchema);
