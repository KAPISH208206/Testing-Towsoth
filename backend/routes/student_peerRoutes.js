const express = require("express");
const router = express.Router();
const { protect, requireStudent } = require("../middleware/authMiddleware");
const { getPeerInsights } = require("../controllers/peerInsightsController");

// Aggregate cohort context for the Towsoth Global workspace
router.get("/", protect, requireStudent, getPeerInsights);

module.exports = router;
