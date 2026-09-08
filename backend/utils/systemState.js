// In-memory mirror of SystemSettings, so the protect() middleware can
// check freeze/kill state on every request without a DB round-trip.
// Loaded once at server startup (see server.js) and kept in sync by
// whichever request actually changes it (systemControlController.js).
// Single-process assumption — matches this app's simple deployment
// architecture; a multi-instance deployment would need this backed by
// something shared (Redis, etc.) instead.

let state = { isFrozen: false, isKilled: false };

const getSystemState = () => state;

const setSystemState = (next) => {
  state = { ...state, ...next };
};

const loadSystemState = async () => {
  const SystemSettings = require("../models/SystemSettings");
  const doc = await SystemSettings.findById("singleton");
  if (doc) state = { isFrozen: doc.isFrozen, isKilled: doc.isKilled };
};

module.exports = { getSystemState, setSystemState, loadSystemState };
