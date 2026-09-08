const express = require("express");
const router = express.Router();
const { protect, requireStudent } = require("../middleware/authMiddleware");
const { validateSubmitTest } = require("../validators/testValidator");
const {
  getPYQSets,
  getUpcomingTests,
  getCompletedTests,
  getRecentResults,
  submitTestResult,
  getFixPlan,
} = require("../controllers/testController");

router.get("/pyq-sets", protect, requireStudent, getPYQSets);
router.get("/upcoming", protect, requireStudent, getUpcomingTests);
router.get("/completed", protect, requireStudent, getCompletedTests);
router.get("/recent", protect, requireStudent, getRecentResults);
router.post("/submit", protect, requireStudent, validateSubmitTest, submitTestResult);
router.get("/:id/fix-plan", protect, requireStudent, getFixPlan);

module.exports = router;
