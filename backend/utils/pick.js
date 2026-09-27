// Copies only whitelisted keys that are actually present in `source`.
// Used by every update endpoint so a request body can never set fields
// like institutionId, role, password, or ids (mass assignment).
const pick = (source, keys) => {
  const out = {};
  if (!source || typeof source !== "object") return out;
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined) out[key] = source[key];
  }
  return out;
};

// Per-institution feature flags Super Admin can toggle (Institutions →
// Feature Access). Kept in one place so create/toggle validate the same list.
const KNOWN_FEATURES = ["attendance", "timetable", "ai-scoring", "analytics", "research", "custom-integrations"];

module.exports = { pick, KNOWN_FEATURES };
