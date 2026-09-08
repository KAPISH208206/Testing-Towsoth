const mongoose = require("mongoose");

/**
 * SystemSettings
 * A singleton document (always the same _id) holding platform-wide
 * emergency-control state. Read on every protected request (cached
 * in-memory between changes — see utils/systemState.js) so this stays
 * cheap despite being checked constantly.
 */
const systemSettingsSchema = new mongoose.Schema(
  {
    _id: { type: String, default: "singleton" },
    isFrozen: { type: Boolean, default: false },
    frozenAt: { type: Date, default: null },
    frozenBy: { type: String, default: null },
    frozenReason: { type: String, default: "" },
    isKilled: { type: Boolean, default: false },
    killedAt: { type: Date, default: null },
    killedBy: { type: String, default: null },
    killedReason: { type: String, default: "" },
    // Real, runtime-configurable platform settings (distinct from
    // deployment-level config like SMTP credentials or storage limits,
    // which live in environment variables and aren't editable through
    // this UI — see SystemConfig.tsx for the honest explanation of that
    // boundary).
    newInstitutionSignupsEnabled: { type: Boolean, default: true },
    maintenanceBannerMessage: { type: String, default: "" },
    defaultTrialDays: { type: Number, default: 14 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("SystemSettings", systemSettingsSchema);
