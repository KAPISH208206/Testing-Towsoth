const mongoose = require("mongoose");

/**
 * Institution
 * Represents one tenant/coaching-center on the platform.
 * Currently only one document exists (Towsoth Edu), but the schema
 * supports multiple institutions for future multi-tenant growth —
 * this is what the Super Admin > Institutions section manages.
 */
const institutionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    tagline: { type: String, default: "" },
    establishedYear: { type: Number, default: null },
    type: {
      type: String,
      enum: ["School", "College", "University"],
      default: "College",
    },
    address: { type: String, default: "" },
    website: { type: String, default: "" },
    email: { type: String, default: "" },
    phone: { type: String, default: "" },
    logo: { type: String, default: "" },

    // ── Branding (used by admin panel theming) ──────────────
    branding: {
      displayName: { type: String, default: "" },
      primaryColor: { type: String, default: "#1d4ed8" },
      secondaryColor: { type: String, default: "#f5f6f8" },
      logoUrl: { type: String, default: "" },
    },

    // ── SaaS-tenant fields (Super Admin oversight) ──────────
    country: { type: String, default: "India" },
    timezone: { type: String, default: "Asia/Kolkata" },
    academicSession: { type: String, default: "" },
    plan: { type: String, enum: ["starter", "pro", "enterprise"], default: "starter" },
    featuresEnabled: { type: [String], default: [] },
    status: {
      type: String,
      enum: ["active", "suspended", "archived"],
      default: "active",
    },
    autoStructureEnabled: { type: Boolean, default: false },
    adminEmail: { type: String, default: "" },
    modifiedBy: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Institution", institutionSchema);
