const express = require("express");
const router = express.Router();
const rateLimit = require("express-rate-limit");
const joiningLinkCtrl = require("../controllers/joiningLinkController");
const { validateJoinSubmit } = require("../validators/joiningLinkValidator");

// Unauthenticated endpoints — the token itself is the credential, so these
// are rate-limited per IP to blunt brute-force / enumeration attempts
// (a valid token is 32 random bytes, effectively unguessable, but the
// limiter also caps spam/abuse regardless of guessability).
const joinAttemptLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });

router.get("/join/:token", joinAttemptLimiter, joiningLinkCtrl.validateJoiningLinkPublic);
router.post("/join/:token", joinAttemptLimiter, validateJoinSubmit, joiningLinkCtrl.submitJoining);

module.exports = router;
