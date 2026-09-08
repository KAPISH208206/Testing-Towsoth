const express = require("express");
const router = express.Router();
const { protect, requireStudent } = require("../middleware/authMiddleware");
const strategyCtrl = require("../controllers/strategyPostController");

router.get("/", protect, requireStudent, strategyCtrl.getStrategyPosts);
router.post("/", protect, requireStudent, strategyCtrl.createStrategyPost);
router.get("/:id", protect, requireStudent, strategyCtrl.getStrategyPostDetail);
router.delete("/:id", protect, requireStudent, strategyCtrl.deleteStrategyPost);

module.exports = router;
