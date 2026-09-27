const express = require("express");
const router = express.Router();
const { protect, requireStudent } = require("../middleware/authMiddleware");
const ctrl = require("../controllers/studentPreferencesController");

router.get("/", protect, requireStudent, ctrl.getPreferences);
router.put("/", protect, requireStudent, ctrl.updatePreferences);

module.exports = router;
