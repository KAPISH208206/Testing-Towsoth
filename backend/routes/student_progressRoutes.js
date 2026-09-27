const express = require("express");
const router = express.Router();
const { protect, requireStudent } = require("../middleware/authMiddleware");
const { getProgressOverview } = require("../controllers/progressController");

// Real progress snapshot for Plan My Journey and the sidebar
router.get("/", protect, requireStudent, getProgressOverview);

module.exports = router;
