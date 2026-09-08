const express = require("express");
const router = express.Router();
const { protect, requireStudent } = require("../middleware/authMiddleware");
const { validateCreateTask, validateUpdateTask } = require("../validators/taskValidator");
const {
  getTasks,
  getTodayTasks,
  createTask,
  updateTask,
  deleteTask,
  completeTask,
} = require("../controllers/taskController");

router.get("/", protect, requireStudent, getTasks);
router.get("/today", protect, requireStudent, getTodayTasks);
router.post("/", protect, requireStudent, validateCreateTask, createTask);
router.put("/:id", protect, requireStudent, validateUpdateTask, updateTask);
router.delete("/:id", protect, requireStudent, deleteTask);
router.patch("/:id/complete", protect, requireStudent, completeTask);

module.exports = router;
