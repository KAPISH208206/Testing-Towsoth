const express = require("express");
const router = express.Router();
const { protect, requireRole } = require("../middleware/authMiddleware");
const ctrl = require("../controllers/messageController");

const anyRole = requireRole("student", "faculty", "admin", "super_admin");

router.get("/threads", protect, anyRole, ctrl.getThreads);
router.get("/threads/:threadId", protect, anyRole, ctrl.getThreadMessages);
router.post("/", protect, anyRole, ctrl.sendMessage);

module.exports = router;
