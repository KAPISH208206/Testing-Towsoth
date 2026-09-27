const SecurityEvent = require("../models/SecurityEvent");
const { isValidEmail } = require("./accounts");

// An identifier that isn't a well-formed email is not stored verbatim —
// people sometimes type a password into the email field.
const safeEmail = (value) => {
  const email = String(value || "").trim().toLowerCase();
  if (!email) return null;
  return isValidEmail(email) ? email : "(not an email address)";
};

/**
 * Records a security event without ever delaying or failing the request
 * that triggered it.
 */
const recordSecurityEvent = (req, { type, severity, outcome, email, role = null, userId = null, institutionId = null, detail = "" }) => {
  SecurityEvent.create({
    type,
    severity,
    outcome,
    email: safeEmail(email),
    role,
    userId,
    institutionId: institutionId ? String(institutionId) : null,
    ipAddress: req.ip || null,
    userAgent: String(req.get?.("user-agent") || "").slice(0, 300) || null,
    detail: String(detail).slice(0, 500),
  }).catch((err) => console.error("[security-event] not recorded:", err.message));
};

module.exports = { recordSecurityEvent };
