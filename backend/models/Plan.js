const mongoose = require("mongoose");

/**
 * Plan
 * A subscription tier institutions can be assigned to.
 * Managed exclusively by Super Admin (Plans & Features section).
 */
const planSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    tier: {
      type: String,
      enum: ["starter", "pro", "enterprise"],
      default: "starter",
    },
    price: { type: Number, required: true, default: 0 },
    userLimit: { type: Number, required: true, default: 50 },
    storageLimit: { type: Number, required: true, default: 1024 }, // MB
    features: { type: [String], default: [] },
    status: {
      type: String,
      enum: ["active", "deprecated"],
      default: "active",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Plan", planSchema);
