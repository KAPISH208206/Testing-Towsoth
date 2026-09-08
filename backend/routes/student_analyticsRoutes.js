const express = require("express");
const router = express.Router();
const { protect, requireStudent } = require("../middleware/authMiddleware");
const { getAnalytics } = require("../controllers/analyticsController");

router.get("/", protect, requireStudent, getAnalytics);

module.exports = router;
