const express = require("express");
const router = express.Router();
const { protect, requireStudent } = require("../middleware/authMiddleware");
const { getGoals, updateGoals } = require("../controllers/studentGoalsController");

// The logged-in student's own targets (grade on the institution's scale, rank where used)
router.get("/", protect, requireStudent, getGoals);
router.put("/", protect, requireStudent, updateGoals);

module.exports = router;
