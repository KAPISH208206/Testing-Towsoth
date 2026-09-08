const express = require("express");
const router = express.Router();
const { getDashboard } = require("../controllers/dashboardController");
const { protect, requireStudent } = require("../middleware/authMiddleware");

router.get("/", protect, requireStudent, getDashboard);

module.exports = router;
