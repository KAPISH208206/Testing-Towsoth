const express = require("express");
const router = express.Router();
const { protect, requireStudent } = require("../middleware/authMiddleware");
const doubtCtrl = require("../controllers/doubtController");

router.get("/", protect, requireStudent, doubtCtrl.getDoubts);
router.post("/", protect, requireStudent, doubtCtrl.createDoubt);
router.get("/:id", protect, requireStudent, doubtCtrl.getDoubtDetail);
router.post("/:id/answers", protect, requireStudent, doubtCtrl.answerDoubt);

module.exports = router;
