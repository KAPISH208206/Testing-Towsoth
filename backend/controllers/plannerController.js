const DailyPoints = require("../models/DailyPoints");
const RevisionItem = require("../models/RevisionItem");
const { sendSuccess, sendError } = require("../utils/apiResponse");

// GET /api/planner/points/today
const getTodayPoints = async (req, res) => {
  try {
    const today = new Date().toISOString().split("T")[0];
    const record = await DailyPoints.findOne({ studentId: req.user._id, date: today });

    return sendSuccess(res, 200, "Today's points", {
      date: today,
      totalPoints: record?.totalPoints || 0,
      breakdown: record?.breakdown || { study: 0, assignment: 0, test: 0, personal: 0 },
    });
  } catch (err) {
    return sendError(res, 500, err.message);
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
    return sendError(res, 500, err.message);
  }
};

// POST /api/planner/points
// Manually save/add daily points (e.g. for study hours)
const saveDailyPoints = async (req, res) => {
  try {
    const { date, studyHours, points } = req.body;

    const record = await DailyPoints.findOneAndUpdate(
      { studentId: req.user._id, date },
      {
        $inc: { totalPoints: points || 0, studyHours: studyHours || 0 },
      },
      { upsert: true, new: true }
    );

    return sendSuccess(res, 200, "Points saved", { record });
  } catch (err) {
    return sendError(res, 500, err.message);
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
    return sendError(res, 500, err.message);
  }
};

// POST /api/planner/revisions/create
const createRevisionItem = async (req, res) => {
  try {
    const { subjectName, topics, dueDate, priority, duration, timeSlot, planName } = req.body;
    const today = dueDate || new Date().toISOString().split('T')[0];

    // Create one RevisionItem per topic
    const topicList = Array.isArray(topics) ? topics : [topics];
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
    return sendError(res, 500, err.message);
  }
};
const completeRevision = async (req, res) => {
  try {
    const item = await RevisionItem.findOne({
      _id: req.params.id,
      studentId: req.user._id,
    });

    if (!item) return sendError(res, 404, "Revision item not found.");

    // SM-2 spaced repetition: schedule next review
    item.repetitions += 1;
    item.isCompleted = true;
    item.completedAt = new Date();
    // Simple next interval: 1, 3, 7, 14, 30 days
    const intervals = [1, 3, 7, 14, 30];
    item.intervalDays = intervals[Math.min(item.repetitions, intervals.length - 1)];

    await item.save();

    return sendSuccess(res, 200, "Revision marked complete", { item });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

module.exports = { getTodayPoints, getWeeklyPoints, saveDailyPoints, getRevisionItems, completeRevision, createRevisionItem };
