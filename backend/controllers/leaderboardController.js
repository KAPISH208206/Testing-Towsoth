const Leaderboard = require("../models/Leaderboard");
const { sendSuccess, sendError } = require("../utils/apiResponse");

// GET /api/leaderboard?category=overall&period=allTime
const getLeaderboard = async (req, res) => {
  try {
    const { category = "overall", period = "allTime" } = req.query;

    const entries = await Leaderboard.find({ category, period })
      .sort({ rank: 1 })
      .limit(100);

    const totalUsers = entries[0]?.totalParticipants || entries.length;

    // Find current student's entry
    const myEntry = await Leaderboard.findOne({
      studentId: req.user._id,
      category,
      period,
    });

    return sendSuccess(res, 200, "Leaderboard data", {
      entries,
      myRank: myEntry?.rank || null,
      myPercentile: myEntry?.percentile || null,
      totalUsers,
      categories: ["overall", "physics", "chemistry", "math"],
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/leaderboard/me
const getMyRank = async (req, res) => {
  try {
    const ranks = await Leaderboard.find({ studentId: req.user._id });
    return sendSuccess(res, 200, "My rankings", { ranks });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

module.exports = { getLeaderboard, getMyRank };
