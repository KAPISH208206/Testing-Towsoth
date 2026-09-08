const express = require("express");
const router = express.Router();
const { protect, requireRole } = require("../middleware/authMiddleware");
const ctrl = require("../controllers/notificationController");

const anyRole = requireRole("student", "faculty", "admin", "super_admin");

router.get("/", protect, anyRole, ctrl.getNotifications);
router.put("/:id/read", protect, anyRole, ctrl.markAsRead);
router.put("/read-all", protect, anyRole, ctrl.markAllAsRead);

module.exports = router;
