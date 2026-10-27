const express = require("express");
const router = express.Router();
const { protect, requireStudent } = require("../middleware/authMiddleware");
const { validateSubmitTest } = require("../validators/testValidator");
const {
  getPYQSets,
  getUpcomingTests,
  getCompletedTests,
  getRecentResults,
  getQuestionBank,
  submitTestResult,
  getFixPlan,
  listFixPlans,
  completeFixPlan,
} = require("../controllers/testController");

router.get("/pyq-sets", protect, requireStudent, getPYQSets);
router.get("/questions", protect, requireStudent, getQuestionBank);
router.get("/upcoming", protect, requireStudent, getUpcomingTests);
router.get("/completed", protect, requireStudent, getCompletedTests);
router.get("/recent", protect, requireStudent, getRecentResults);
router.post("/submit", protect, requireStudent, validateSubmitTest, submitTestResult);
router.get("/fix-plans", protect, requireStudent, listFixPlans);
router.patch("/fix-plans/:id/complete", protect, requireStudent, completeFixPlan);
router.get("/:id/fix-plan", protect, requireStudent, getFixPlan);

module.exports = router;
