const mongoose = require("mongoose");
const SystemSettings = require("../models/SystemSettings");
const { getSystemState, setSystemState } = require("../utils/systemState");
const { sendSuccess, sendError } = require("../utils/apiResponse");
const { recordAudit } = require("../utils/auditLogger");

const getOrCreateSettings = async () => {
  let doc = await SystemSettings.findById("singleton");
  if (!doc) doc = await SystemSettings.create({ _id: "singleton" });
  return doc;
};

// GET /api/superadmin/system/status
// Real platform status: real freeze/kill state (the same state actually
// enforced by protect()) and a real database connection check — not the
// nine hardcoded "Operational" rows the old fake page showed for
// services (CDN, Email, Monitoring, etc.) that have no real health
// check anywhere in this app.
const getSystemStatus = async (req, res) => {
  try {
    const { isFrozen, isKilled } = getSystemState();
    const dbState = mongoose.connection.readyState; // 1 = connected
    return sendSuccess(res, 200, "System status fetched", {
      isFrozen,
      isKilled,
      database: dbState === 1 ? "connected" : "disconnected",
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/superadmin/system/freeze  { reason?, freeze: boolean }
// Real read-only mode: blocks write requests (POST/PUT/PATCH/DELETE)
// for every role except super_admin, enforced in protect() itself.
const setFreeze = async (req, res) => {
  try {
    const { freeze, reason } = req.body;
    const settings = await getOrCreateSettings();
    settings.isFrozen = !!freeze;
    settings.frozenAt = freeze ? new Date() : null;
    settings.frozenBy = freeze ? req.user.name : null;
    settings.frozenReason = freeze ? (reason?.trim() || "") : "";
    await settings.save();
    setSystemState({ isFrozen: settings.isFrozen });

    await recordAudit({
      req,
      action: freeze ? "system.frozen" : "system.unfrozen",
      resource: "SystemSettings",
      resourceId: "singleton",
      details: freeze ? `Platform frozen (read-only)${reason ? `: ${reason}` : ""}` : "Platform unfrozen",
    });

    return sendSuccess(res, 200, freeze ? "Platform frozen" : "Platform unfrozen", { isFrozen: settings.isFrozen });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/superadmin/system/kill-switch  { reason?, activate: boolean }
// Real full lockout: blocks every request (read and write) for every
// role except super_admin. The most drastic real control here — used
// deliberately sparingly, matching the old page's own warning copy.
const setKillSwitch = async (req, res) => {
  try {
    const { activate, reason } = req.body;
    const settings = await getOrCreateSettings();
    settings.isKilled = !!activate;
    settings.killedAt = activate ? new Date() : null;
    settings.killedBy = activate ? req.user.name : null;
    settings.killedReason = activate ? (reason?.trim() || "") : "";
    await settings.save();
    setSystemState({ isKilled: settings.isKilled });

    await recordAudit({
      req,
      action: activate ? "system.kill_switch_activated" : "system.kill_switch_deactivated",
      resource: "SystemSettings",
      resourceId: "singleton",
      details: activate ? `Kill switch activated${reason ? `: ${reason}` : ""}` : "Kill switch deactivated",
    });

    return sendSuccess(res, 200, activate ? "Kill switch activated" : "Kill switch deactivated", { isKilled: settings.isKilled });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const getPlatformSettings = async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    return sendSuccess(res, 200, "Settings fetched", {
      newInstitutionSignupsEnabled: settings.newInstitutionSignupsEnabled,
      maintenanceBannerMessage: settings.maintenanceBannerMessage,
      defaultTrialDays: settings.defaultTrialDays,
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// PUT /api/superadmin/system/settings
// Body: { newInstitutionSignupsEnabled?, maintenanceBannerMessage?, defaultTrialDays? }
const updatePlatformSettings = async (req, res) => {
  try {
    const { newInstitutionSignupsEnabled, maintenanceBannerMessage, defaultTrialDays } = req.body;
    const settings = await getOrCreateSettings();
    if (typeof newInstitutionSignupsEnabled === "boolean") settings.newInstitutionSignupsEnabled = newInstitutionSignupsEnabled;
    if (typeof maintenanceBannerMessage === "string") settings.maintenanceBannerMessage = maintenanceBannerMessage.trim();
    if (typeof defaultTrialDays === "number" && defaultTrialDays >= 0) settings.defaultTrialDays = defaultTrialDays;
    await settings.save();

    await recordAudit({
      req,
      action: "system.settings_updated",
      resource: "SystemSettings",
      resourceId: "singleton",
      details: "Updated real platform-wide settings",
    });

    return sendSuccess(res, 200, "Settings updated", {
      newInstitutionSignupsEnabled: settings.newInstitutionSignupsEnabled,
      maintenanceBannerMessage: settings.maintenanceBannerMessage,
      defaultTrialDays: settings.defaultTrialDays,
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

module.exports = { getSystemStatus, setFreeze, setKillSwitch, getPlatformSettings, updatePlatformSettings };
