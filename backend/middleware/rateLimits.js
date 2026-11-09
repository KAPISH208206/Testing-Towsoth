const rateLimit = require("express-rate-limit");
const { recordSecurityEvent } = require("../utils/securityEvents");

const WINDOW = 15 * 60 * 1000;
const tooMany = (message) => ({ success: false, message });
const n = (name, fallback) => Number(process.env[name] || fallback);

// The effective limits (also reported read-only in the Super Admin
// Security Center → Policies).
const LIMITS = {
  windowMinutes: WINDOW / 60000,
  loginFailuresPerAccount: n("LOGIN_FAILURES_PER_ACCOUNT", 10),
  loginFailuresPerIp: n("LOGIN_FAILURES_PER_IP", 100),
  refreshFailuresPerIp: n("REFRESH_FAILURES_PER_IP", 300),
  changePasswordFailures: n("CHANGE_PASSWORD_FAILURES", 10),
  joinFailuresPerIp: n("JOIN_FAILURES_PER_IP", 40),
  aiRequestsPerUserPerHour: n("AI_REQUESTS_PER_HOUR", 30),
};

// Sends the 429 and records a security event — once per key per window
// (the first request over the limit), so a sustained attack is one event,
// not thousands.
const blockedHandler = (event) => (req, res, next, options) => {
  if (req.rateLimit && req.rateLimit.used === req.rateLimit.limit + 1) {
    recordSecurityEvent(req, {
      ...event,
      outcome: "blocked",
      email: event.withEmail ? req.body?.email : req.user?.email,
      role: req.userRole || null,
      userId: req.user?._id || null,
    });
  }
  res.status(options.statusCode).json(options.message);
};

// Brute-force protection counts FAILED attempts only, so a whole school
// logging in from one shared (NAT) IP address is never blocked, while
// guessing passwords still is.

// Per account + IP: stops guessing one person's password.
const loginPerAccount = rateLimit({
  windowMs: WINDOW,
  max: LIMITS.loginFailuresPerAccount,
  skipSuccessfulRequests: true,
  // Sign-in accepts an email OR an institution user ID, so both must key
  // the same per-account bucket.
  keyGenerator: (req) => `${req.ip}|${String(req.body?.identifier || req.body?.email || "").trim().toLowerCase()}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany("Too many failed sign-in attempts for this account. Please wait 15 minutes and try again."),
  handler: blockedHandler({ type: "login_blocked", severity: "high", withEmail: true, detail: `${LIMITS.loginFailuresPerAccount} failed sign-ins for one account from one address` }),
});

// Per IP: stops spraying one password across many accounts.
const loginPerIp = rateLimit({
  windowMs: WINDOW,
  max: LIMITS.loginFailuresPerIp,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany("Too many failed sign-in attempts from this network. Please wait and try again."),
  handler: blockedHandler({ type: "login_blocked", severity: "critical", withEmail: true, detail: `${LIMITS.loginFailuresPerIp} failed sign-ins from one address (possible password spraying)` }),
});

const refreshLimiter = rateLimit({
  windowMs: WINDOW,
  max: LIMITS.refreshFailuresPerIp,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany("Too many session refresh attempts. Please sign in again."),
  handler: blockedHandler({ type: "rate_limited", severity: "high", detail: `${LIMITS.refreshFailuresPerIp} failed session refreshes from one address` }),
});

// Per signed-in user: stops guessing the current password via change-password.
const changePasswordLimiter = rateLimit({
  windowMs: WINDOW,
  max: LIMITS.changePasswordFailures,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${req.userRole}|${req.user?._id}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany("Too many failed attempts. Please wait 15 minutes and try again."),
  handler: blockedHandler({ type: "rate_limited", severity: "high", detail: `${LIMITS.changePasswordFailures} failed change-password attempts (current password guessed wrong)` }),
});

// Public token endpoints (activate / forgot / reset). They carry no session,
// so the change-password limiter (keyed by signed-in user) cannot protect
// them — a per-IP bucket does. Tokens are 256 random bits: this limits abuse,
// not guessing.
const tokenActionLimiter = rateLimit({
  windowMs: WINDOW,
  max: n("TOKEN_ACTION_FAILURES", 20),
  skipSuccessfulRequests: true,
  keyGenerator: (req) => req.ip,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany("Too many attempts. Please wait 15 minutes and try again."),
  handler: blockedHandler({ type: "rate_limited", severity: "medium", detail: `${n("TOKEN_ACTION_FAILURES", 20)} failed activation/reset attempts from one address` }),
});

// Public joining-link endpoints: the token is 256 random bits, so this is
// about abuse, not guessing — only failures count.
const joinLimiter = rateLimit({
  windowMs: WINDOW,
  max: LIMITS.joinFailuresPerIp,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany("Too many attempts. Please wait and try again."),
  handler: blockedHandler({ type: "rate_limited", severity: "medium", detail: `${LIMITS.joinFailuresPerIp} failed joining-link requests from one address` }),
});

// Per signed-in user: every AI request is a paid model call, so all of
// them count (not just failures).
const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: LIMITS.aiRequestsPerUserPerHour,
  keyGenerator: (req) => `${req.userRole}|${req.user?._id}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany("You've reached the hourly limit for AI requests. Please try again later."),
  handler: blockedHandler({ type: "rate_limited", severity: "medium", detail: `${LIMITS.aiRequestsPerUserPerHour} AI requests in an hour` }),
});

module.exports = { loginPerAccount, loginPerIp, refreshLimiter, changePasswordLimiter, tokenActionLimiter, joinLimiter, aiLimiter, LIMITS };
