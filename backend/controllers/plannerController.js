const DailyPoints = require("../models/DailyPoints");
const RevisionItem = require("../models/RevisionItem");
const Task = require("../models/Task");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");

// GET /api/planner/points/today
const getTodayPoints = async (req, res) => {
  try {
    const today = new Date().toISOString().split("T")[0];
    const startOfDay = new Date(`${today}T00:00:00.000Z`);
    const [record, completedTasks] = await Promise.all([
      DailyPoints.findOne({ studentId: req.user._id, date: today }),
      Task.find({ studentId: req.user._id, status: "completed", completedAt: { $gte: startOfDay } }).select("estimatedTime").lean(),
    ]);
    // Study time today = hours the student logged + the estimated time of
    // the tasks they completed today.
    const taskMinutes = completedTasks.reduce((sum, t) => sum + (t.estimatedTime || 0), 0);
    const studyMinutes = Math.round((record?.studyHours || 0) * 60 + taskMinutes);

    return sendSuccess(res, 200, "Today's points", {
      date: today,
      totalPoints: record?.totalPoints || 0,
      breakdown: record?.breakdown || { study: 0, assignment: 0, test: 0, personal: 0 },
      studyHours: record?.studyHours || 0,
      tasksCompleted: completedTasks.length,
      studyMinutes,
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/planner/points/weekly
const getWeeklyPoints = async (req, res) => {
  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    const fromDate = sevenDaysAgo.toISOString().split("T")[0];

    const records = await DailyPoints.find({
      studentId: req.user._id,
      date: { $gte: fromDate },
    }).sort({ date: 1 });

    const totalWeekly = records.reduce((sum, r) => sum + r.totalPoints, 0);

    return sendSuccess(res, 200, "Weekly points", {
      records,
      totalWeekly,
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// POST /api/planner/points
// Logs study hours for today. Points are never client-supplied — they are
// awarded server-side when a task is completed (taskController.completeTask).
const saveDailyPoints = async (req, res) => {
  try {
    const hours = Number(req.body.studyHours);
    if (!Number.isFinite(hours) || hours <= 0 || hours > 24) {
      return sendError(res, 400, "studyHours must be a number between 0 and 24.");
    }
    const today = new Date().toISOString().split("T")[0];
    const existing = await DailyPoints.findOne({ studentId: req.user._id, date: today }).select("studyHours");
    if ((existing?.studyHours || 0) + hours > 24) return sendError(res, 400, "A day can't have more than 24 study hours.");

    const record = await DailyPoints.findOneAndUpdate(
      { studentId: req.user._id, date: today },
      { $inc: { studyHours: hours } },
      { upsert: true, new: true }
    );

    return sendSuccess(res, 200, "Points saved", { record });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/planner/revisions
const getRevisionItems = async (req, res) => {
  try {
    const today = new Date().toISOString().split("T")[0];
    const items = await RevisionItem.find({
      studentId: req.user._id,
      dueDate: { $lte: today },
      isCompleted: false,
    }).sort({ dueDate: 1 });

    return sendSuccess(res, 200, "Revision items due", { items });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// POST /api/planner/revisions/create
const createRevisionItem = async (req, res) => {
  try {
    const { subjectName, topics, dueDate, priority } = req.body;
    const topicList = (Array.isArray(topics) ? topics : [topics]).filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim());
    if (typeof subjectName !== 'string' || !subjectName.trim() || topicList.length === 0 || topicList.length > 20) {
      return sendError(res, 400, 'subjectName and 1–20 topics are required.');
    }
    if (dueDate !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return sendError(res, 400, 'dueDate must be YYYY-MM-DD.');
    if (priority !== undefined && !['high', 'medium', 'low'].includes(priority)) return sendError(res, 400, 'priority must be high, medium, or low.');
    const today = dueDate || new Date().toISOString().split('T')[0];

    // Create one RevisionItem per topic
    const created = await Promise.all(
      topicList.map((topic) =>
        RevisionItem.create({
          studentId: req.user._id,
          subjectName,
          topic,
          dueDate: today,
          priority: priority || 'medium',
        })
      )
    );

    return sendSuccess(res, 201, 'Revision items created', { items: created });
  } catch (err) {
    return sendServerError(res, err);
  }
};
const completeRevision = async (req, res) => {
  try {
    const item = await RevisionItem.findOne({
      _id: req.params.id,
      studentId: req.user._id,
    });

    if (!item) return sendError(res, 404, "Revision item not found.");
    if (item.isCompleted) return sendError(res, 400, "This revision is already fully complete.");

    // Spaced repetition: each successful review pushes the next one further
    // out (1 → 3 → 7 → 14 → 30 days). The item stays in the queue with a
    // new due date until the final interval has been reviewed.
    const intervals = [1, 3, 7, 14, 30];
    item.repetitions += 1;
    if (item.repetitions > intervals.length) {
      item.isCompleted = true;
      item.completedAt = new Date();
    } else {
      item.intervalDays = intervals[item.repetitions - 1];
      const next = new Date();
      next.setDate(next.getDate() + item.intervalDays);
      item.dueDate = next.toISOString().split("T")[0];
    }
    await item.save();

    return sendSuccess(res, 200, item.isCompleted ? "Revision fully mastered" : `Next review in ${item.intervalDays} day(s)`, { item });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { getTodayPoints, getWeeklyPoints, saveDailyPoints, getRevisionItems, completeRevision, createRevisionItem };
