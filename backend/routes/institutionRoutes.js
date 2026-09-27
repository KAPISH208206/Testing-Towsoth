const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { getProfile } = require("../controllers/institutionProfileController");

// Any signed-in account: its own institution's template and academic policy
router.get("/profile", protect, getProfile);

module.exports = router;
