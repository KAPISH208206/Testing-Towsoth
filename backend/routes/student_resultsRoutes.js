const express = require("express");
const router = express.Router();
const { protect, requireStudent } = require("../middleware/authMiddleware");
const { getMyResults } = require("../controllers/studentResultsController");

// Faculty-graded assessments and attendance, for the logged-in student only
router.get("/", protect, requireStudent, getMyResults);

module.exports = router;
