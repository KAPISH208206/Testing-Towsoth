const express = require("express");
const router = express.Router();
const joiningLinkCtrl = require("../controllers/joiningLinkController");
const institutionIdentityCtrl = require("../controllers/institutionIdentityController");
const { validateJoinSubmit } = require("../validators/joiningLinkValidator");

// Unauthenticated endpoints — the token itself is the credential.
const { joinLimiter: joinAttemptLimiter } = require("../middleware/rateLimits");

router.get("/join/:token", joinAttemptLimiter, joiningLinkCtrl.validateJoiningLinkPublic);
router.post("/join/:token", joinAttemptLimiter, validateJoinSubmit, joiningLinkCtrl.submitJoining);
router.get("/institutions/:slug", institutionIdentityCtrl.getPublicInstitution);

module.exports = router;
