const express = require("express");
const router = express.Router();
const { protect, requireStudent } = require("../middleware/authMiddleware");
const topicCtrl = require("../controllers/topicController");

router.get("/:subjectName", protect, requireStudent, topicCtrl.getTopicsForSubject);
router.put("/:topicId/subtopics/:subtopicId", protect, requireStudent, topicCtrl.toggleSubtopic);

module.exports = router;
