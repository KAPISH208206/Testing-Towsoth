const mongoose = require("mongoose");
const { INSTITUTION_TYPES } = require("../utils/institutionTypes");
const { GRADING_SCALE_IDS } = require("../utils/grading");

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
    slug: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    tagline: { type: String, default: "" },
    establishedYear: { type: Number, default: null },
    type: {
      type: String,
      enum: INSTITUTION_TYPES,
      default: "Other",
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
      tagline: { type: String, default: "" },
      watermarkEnabled: { type: Boolean, default: true },
      watermarkPosition: { type: String, enum: ["center", "bottom-right", "bottom-left"], default: "center" },
      watermarkOpacity: { type: Number, default: 0.05, min: 0, max: 0.3 },
      footerEnabled: { type: Boolean, default: true },
      footerShowCopyright: { type: Boolean, default: true },
      footerShowTagline: { type: Boolean, default: false },
    },

    // ── SaaS-tenant fields (Super Admin oversight) ──────────
    country: { type: String, default: "India" },
    timezone: { type: String, default: "Asia/Kolkata" },
    academicSession: { type: String, default: "" },
    // The institution's own academic rules. Unset fields fall back to the
    // defaults of the template its type selects (utils/institutionTemplates).
    academicPolicy: {
      gradingScale: { type: String, enum: [...GRADING_SCALE_IDS, null], default: null },
      passPercentage: { type: Number, min: 0, max: 100, default: null },
      attendanceMinimum: { type: Number, min: 0, max: 100, default: null },
      showRankings: { type: Boolean, default: null },
    },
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
