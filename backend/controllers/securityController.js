const SecurityEvent = require("../models/SecurityEvent");
const { EVENT_TYPES, RETENTION_DAYS } = require("../models/SecurityEvent");
const Institution = require("../models/Institution");
const { sendSuccess, sendServerError } = require("../utils/apiResponse");
const { MIN_LENGTH } = require("../utils/passwordPolicy");
const { LIMITS } = require("../middleware/rateLimits");
const { INSTITUTION_CACHE_MS } = require("../middleware/authMiddleware");
const { ROTATION_GRACE_MS } = require("./authController");
const { cookieOptions } = require("../utils/session");

const DAY_MS = 24 * 60 * 60 * 1000;
const SEVERITIES = ["low", "medium", "high", "critical"];
const OUTCOMES = ["failed", "blocked", "completed"];
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const oneOf = (value, allowed) => (typeof value === "string" && allowed.includes(value) ? value : null);

// GET /api/super-admin/security/events?severity=&type=&outcome=&search=&days=&limit=
const getSecurityEvents = async (req, res) => {
  try {
    const days = [1, 7, 30, RETENTION_DAYS].includes(Number(req.query.days)) ? Number(req.query.days) : 7;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 200, 1), 500);
    const since = new Date(Date.now() - days * DAY_MS);
    const since24h = new Date(Date.now() - DAY_MS);

    const institutions = await Institution.find().select("name").lean();
    const nameById = new Map(institutions.map((i) => [i._id.toString(), i.name]));

    const filter = { createdAt: { $gte: since } };
    const severity = oneOf(req.query.severity, SEVERITIES);
    const type = oneOf(req.query.type, EVENT_TYPES);
    const outcome = oneOf(req.query.outcome, OUTCOMES);
    if (severity) filter.severity = severity;
    if (type) filter.type = type;
    if (outcome) filter.outcome = outcome;
    const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      const institutionIds = institutions.filter((i) => rx.test(i.name)).map((i) => i._id.toString());
      filter.$or = [{ email: rx }, { ipAddress: rx }, ...(institutionIds.length ? [{ institutionId: { $in: institutionIds } }] : [])];
    }

    const failedSince24h = { createdAt: { $gte: since24h }, type: { $in: ["login_failure", "login_blocked"] } };
    const [events, total24h, critical24h, blocked24h, byType, topIps, topAccounts] = await Promise.all([
      SecurityEvent.find(filter).sort({ createdAt: -1 }).limit(limit).lean(),
      SecurityEvent.countDocuments({ createdAt: { $gte: since24h } }),
      SecurityEvent.countDocuments({ createdAt: { $gte: since24h }, severity: "critical" }),
      SecurityEvent.countDocuments({ createdAt: { $gte: since24h }, outcome: "blocked" }),
      SecurityEvent.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: "$type", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      SecurityEvent.aggregate([
        { $match: { ...failedSince24h, ipAddress: { $ne: null } } },
        { $group: { _id: "$ipAddress", count: { $sum: 1 }, accounts: { $addToSet: "$email" }, last: { $max: "$createdAt" } } },
        { $sort: { count: -1 } },
        { $limit: 5 },
      ]),
      SecurityEvent.aggregate([
        { $match: { ...failedSince24h, userId: { $ne: null } } },
        { $group: { _id: "$email", count: { $sum: 1 }, role: { $first: "$role" }, ips: { $addToSet: "$ipAddress" }, last: { $max: "$createdAt" } } },
        { $sort: { count: -1 } },
        { $limit: 5 },
      ]),
    ]);

    return sendSuccess(res, 200, "Security events", {
      events: events.map((e) => ({
        id: e._id.toString(),
        timestamp: e.createdAt,
        type: e.type,
        severity: e.severity,
        outcome: e.outcome,
        email: e.email,
        role: e.role,
        institution: e.role === "super_admin" ? "Platform" : (e.institutionId && nameById.get(e.institutionId)) || null,
        ipAddress: e.ipAddress,
        userAgent: e.userAgent,
        detail: e.detail,
      })),
      stats: { last24h: total24h, critical24h, blocked24h },
      summary: {
        days,
        byType: byType.map((t) => ({ type: t._id, count: t.count })),
        topIps: topIps.map((t) => ({ ipAddress: t._id, failures: t.count, distinctAccounts: t.accounts.filter(Boolean).length, lastSeen: t.last })),
        topAccounts: topAccounts.map((t) => ({ email: t._id, role: t.role, failures: t.count, distinctIps: t.ips.filter(Boolean).length, lastSeen: t.last })),
      },
      retentionDays: RETENTION_DAYS,
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/super-admin/security/policies
// What the running server actually enforces — read from the same
// constants and environment the enforcement code uses.
const getSecurityPolicies = async (req, res) => {
  try {
    const cookie = cookieOptions();
    const origins = (process.env.CLIENT_ORIGIN || "http://localhost:3000").split(",").map((o) => o.trim()).filter(Boolean);
    const on = (label, value) => ({ label, value, state: "enabled" });
    const off = (label, value) => ({ label, value, state: "not_available" });
    const info = (label, value) => ({ label, value, state: "info" });

    const groups = [
      {
        title: "Password policy",
        items: [
          on("Minimum length", `${MIN_LENGTH} characters (maximum 128)`),
          on("Complexity", "At least one letter and one number"),
          on("Storage", "bcrypt hash (cost 10); plain passwords are never stored"),
          on("Temporary passwords", "Random, and must be changed at first sign-in"),
          on("Change or reset", "Ends every other session for the account"),
          off("Expiry / rotation", "Not enforced"),
          off("Password history", "Not enforced"),
        ],
      },
      {
        title: "Session policy",
        items: [
          info("Access token lifetime", process.env.JWT_ACCESS_EXPIRES_IN || "15m"),
          info("Sign-in lifetime (refresh token)", process.env.JWT_REFRESH_EXPIRES_IN || "7d"),
          on("Refresh token rotation", `Every refresh; ${ROTATION_GRACE_MS / 1000}s grace for parallel tabs`),
          on("Replay detection", "Reuse of an old refresh token ends all of the account's sessions"),
          on("Refresh cookie", `HttpOnly${cookie.secure ? ", Secure" : ""}, SameSite=${cookie.sameSite}, path ${cookie.path}`),
          on("Suspension takes effect", `Within ${INSTITUTION_CACHE_MS / 1000}s for institutions; immediately for users`),
          off("Concurrent session limit", "Not enforced"),
          off("Idle timeout", "Not enforced beyond token lifetimes"),
        ],
      },
      {
        title: "Brute-force protection",
        items: [
          on("Sign-in failures per account", `${LIMITS.loginFailuresPerAccount} per ${LIMITS.windowMinutes} min`),
          on("Sign-in failures per network address", `${LIMITS.loginFailuresPerIp} per ${LIMITS.windowMinutes} min`),
          on("Wrong current password (change password)", `${LIMITS.changePasswordFailures} per ${LIMITS.windowMinutes} min`),
          on("Failed session refreshes", `${LIMITS.refreshFailuresPerIp} per ${LIMITS.windowMinutes} min`),
          on("Failed joining-link requests", `${LIMITS.joinFailuresPerIp} per ${LIMITS.windowMinutes} min`),
          on("AI requests (paid model calls)", `${LIMITS.aiRequestsPerUserPerHour} per hour per user`),
          on("All API requests", `${Number(process.env.API_RATE_LIMIT || 3000)} per ${LIMITS.windowMinutes} min per address`),
          on("Account enumeration", "Unknown emails take the same time and get the same error as wrong passwords"),
        ],
      },
      {
        title: "Access control & transport",
        items: [
          on("Role-based access", "Every API route checks the caller's role"),
          on("Institution isolation", "Institution data is scoped to the caller's own institution"),
          on("Allowed browser origins (CORS)", origins.join(", ")),
          on("Security headers", "Helmet defaults (HSTS, no-sniff, frame protection, …)"),
          on("Request hardening", "1 MB body limit; MongoDB operator keys stripped from input"),
          info("HTTPS", cookie.secure ? "Required — the refresh cookie is Secure" : "Development mode — cookies are not marked Secure"),
          off("Two-factor authentication", "Not available"),
          off("IP allowlist / geo-blocking", "Not available"),
          info("Encryption at rest", "Depends on the MongoDB deployment, not this application"),
        ],
      },
    ];

    return sendSuccess(res, 200, "Security policies", {
      groups,
      environment: process.env.NODE_ENV === "production" ? "production" : "development",
      eventRetentionDays: RETENTION_DAYS,
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { getSecurityEvents, getSecurityPolicies };
