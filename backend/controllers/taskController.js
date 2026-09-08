const Task = require("../models/Task");
const DailyPoints = require("../models/DailyPoints");
const { sendSuccess, sendError } = require("../utils/apiResponse");

// GET /api/tasks?date=YYYY-MM-DD
const getTasks = async (req, res) => {
  try {
    const filter = { studentId: req.user._id };
    if (req.query.date) filter.dueDate = req.query.date;
    if (req.query.status) filter.status = req.query.status;

    const tasks = await Task.find(filter).sort({ dueDate: 1, priority: -1 });
    return sendSuccess(res, 200, "Tasks fetched", { tasks });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/tasks/today
const getTodayTasks = async (req, res) => {
  try {
    const today = new Date().toISOString().split("T")[0];
    const tasks = await Task.find({ studentId: req.user._id, dueDate: today }).sort({ priority: -1 });
    return sendSuccess(res, 200, "Today's tasks", { tasks });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/tasks
const createTask = async (req, res) => {
  try {
    const task = await Task.create({ ...req.body, studentId: req.user._id });
    return sendSuccess(res, 201, "Task created", { task });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// PUT /api/tasks/:id
const updateTask = async (req, res) => {
  try {
    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, studentId: req.user._id },
      req.body,
      { new: true }
    );
    if (!task) return sendError(res, 404, "Task not found.");
    return sendSuccess(res, 200, "Task updated", { task });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// DELETE /api/tasks/:id
const deleteTask = async (req, res) => {
  try {
    const task = await Task.findOneAndDelete({
      _id: req.params.id,
      studentId: req.user._id,
    });
    if (!task) return sendError(res, 404, "Task not found.");
    return sendSuccess(res, 200, "Task deleted");
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// PATCH /api/tasks/:id/complete
// Marks task as completed and awards points
const completeTask = async (req, res) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, studentId: req.user._id });
    if (!task) return sendError(res, 404, "Task not found.");
    if (task.status === "completed") return sendError(res, 400, "Task already completed.");

    // Simple points calculation (mirrors frontend pointsSystem.ts logic)
    const pointsMap = { study: 5, assignment: 10, test: 15, deadline: 8, personal: 3 };
    const basePoints = pointsMap[task.type] || 5;
    const onTime = task.dueDate >= new Date().toISOString().split("T")[0];
    const bonus = onTime ? 2 : 0;
    const totalPoints = basePoints + bonus;

    task.status = "completed";
    task.completedAt = new Date();
    task.pointsEarned = totalPoints;
    await task.save();

    // Upsert today's DailyPoints
    const today = new Date().toISOString().split("T")[0];
    await DailyPoints.findOneAndUpdate(
      { studentId: req.user._id, date: today },
      {
        $inc: {
          totalPoints,
          [`breakdown.${task.type}`]: totalPoints,
        },
      },
      { upsert: true }
    );

    return sendSuccess(res, 200, "Task completed!", { task, pointsEarned: totalPoints });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

module.exports = { getTasks, getTodayTasks, createTask, updateTask, deleteTask, completeTask };
