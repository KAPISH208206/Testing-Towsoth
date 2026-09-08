const express = require("express");
const router = express.Router();
const { protect, requireStudent } = require("../middleware/authMiddleware");
const careerCtrl = require("../controllers/careerController");

router.get("/fit", protect, requireStudent, careerCtrl.getCareerFit);
router.post("/insight", protect, requireStudent, careerCtrl.getCareerInsight);

module.exports = router;
