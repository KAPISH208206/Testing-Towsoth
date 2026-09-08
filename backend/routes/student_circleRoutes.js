const express = require("express");
const router = express.Router();
const { protect, requireStudent } = require("../middleware/authMiddleware");
const circleCtrl = require("../controllers/circleController");

router.get("/", protect, requireStudent, circleCtrl.getCircles);
router.post("/", protect, requireStudent, circleCtrl.createCircle);
router.post("/:id/join", protect, requireStudent, circleCtrl.joinCircle);
router.post("/:id/leave", protect, requireStudent, circleCtrl.leaveCircle);

module.exports = router;
