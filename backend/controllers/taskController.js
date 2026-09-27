const Task = require("../models/Task");
const DailyPoints = require("../models/DailyPoints");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const { pick } = require("../utils/pick");

const TASK_POINTS = { study: 5, practice: 8, revision: 6, assignment: 10, test: 15, deadline: 8, personal: 3 };
const ON_TIME_BONUS = 2;

// GET /api/tasks?date=YYYY-MM-DD
const getTasks = async (req, res) => {
  try {
    const filter = { studentId: req.user._id };
    if (req.query.date) filter.dueDate = req.query.date;
    if (req.query.status) filter.status = req.query.status;

    const tasks = await Task.find(filter).sort({ dueDate: 1, priority: -1 });
    return sendSuccess(res, 200, "Tasks fetched", { tasks });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/tasks/today
const getTodayTasks = async (req, res) => {
  try {
    const today = new Date().toISOString().split("T")[0];
    const tasks = await Task.find({ studentId: req.user._id, dueDate: today }).sort({ priority: -1 });
    return sendSuccess(res, 200, "Today's tasks", { tasks });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// Fields a student may set on their own task. studentId, pointsEarned and
// completedAt are server-controlled; completing a task (and earning its
// points) only happens through PATCH /:id/complete.
const TASK_FIELDS = ["title", "subject", "dueDate", "dueTime", "priority", "type", "estimatedTime", "notes", "status"];
const taskUpdates = (body) => {
  const updates = pick(body, TASK_FIELDS);
  if (updates.status === "completed") delete updates.status;
  return updates;
};

// POST /api/tasks
const createTask = async (req, res) => {
  try {
    const task = await Task.create({ ...taskUpdates(req.body), studentId: req.user._id });
    return sendSuccess(res, 201, "Task created", { task });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// PUT /api/tasks/:id
const updateTask = async (req, res) => {
  try {
    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, studentId: req.user._id },
      { $set: taskUpdates(req.body) },
      { new: true, runValidators: true }
    );
    if (!task) return sendError(res, 404, "Task not found.");
    return sendSuccess(res, 200, "Task updated", { task });
  } catch (err) {
    return sendServerError(res, err);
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
    return sendServerError(res, err);
  }
};

// PATCH /api/tasks/:id/complete
// Marks task as completed and awards points
const completeTask = async (req, res) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, studentId: req.user._id });
    if (!task) return sendError(res, 404, "Task not found.");
    if (task.status === "completed") return sendError(res, 400, "Task already completed.");

    // The single source of truth for task points (the planner UI shows
    // these same values: frontend TASK_POINTS in TaskPanel.tsx).
    const basePoints = TASK_POINTS[task.type] || TASK_POINTS.study;
    const onTime = task.dueDate >= new Date().toISOString().split("T")[0];
    const bonus = onTime ? ON_TIME_BONUS : 0;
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
    return sendServerError(res, err);
  }
};

module.exports = { getTasks, getTodayTasks, createTask, updateTask, deleteTask, completeTask };
