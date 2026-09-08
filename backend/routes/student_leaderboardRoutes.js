const express = require("express");
const router = express.Router();
const { protect, requireStudent } = require("../middleware/authMiddleware");
const { getLeaderboard, getMyRank } = require("../controllers/leaderboardController");

router.get("/", protect, requireStudent, getLeaderboard);
router.get("/me", protect, requireStudent, getMyRank);

module.exports = router;
