const TestResult = require("../models/TestResult");
const Task = require("../models/Task");
const Subject = require("../models/Subject");
const Leaderboard = require("../models/Leaderboard");
const { sendSuccess, sendError } = require("../utils/apiResponse");

/**
 * GET /api/dashboard
 * Returns all data needed to render the student dashboard:
 *  - messages (deadlines, updates, achievements)
 *  - workspace stats (subjects, tests, planner, global)
 */
const getDashboard = async (req, res) => {
  try {
    const studentId = req.user._id;
    const today = new Date().toISOString().split("T")[0];

    // ── Upcoming tests (tasks with type=test in the next 7 days)
    const upcomingTests = await Task.find({
      studentId,
      type: "test",
      status: { $ne: "completed" },
    })
      .sort({ dueDate: 1 })
      .limit(3);

    // ── Last test result
    const lastTest = await TestResult.findOne({ studentId }).sort({ takenAt: -1 });

    // ── Subjects overview
    const subjects = await Subject.find({ studentId });

    // ── Today's tasks
    const todayTasks = await Task.find({ studentId, dueDate: today });
    const completedToday = todayTasks.filter((t) => t.status === "completed").length;

    // ── Global rank
    const globalRank = await Leaderboard.findOne({
      studentId,
      category: "overall",
      period: "allTime",
    });

    // ── Build messages array
    const messages = [];

    if (upcomingTests.length > 0) {
      messages.push({
        id: 1,
        type: "deadline",
        title: `${upcomingTests[0].title} — ${upcomingTests[0].dueDate}`,
        description: `Upcoming test • Due ${upcomingTests[0].dueDate}`,
        time: upcomingTests[0].dueTime || "",
        action: "View Details",
        page: "tests-guidelines",
      });
    }

    messages.push({
      id: 2,
      type: "update",
      title: "Weekly Target Progress",
      description: `${completedToday} tasks completed today`,
      action: "View Progress",
      page: "plan-journey",
    });

    // ── Build workspace stats
    const weakAreasCount = subjects.reduce((acc, s) => acc + s.weakClusters.length, 0);
    const avgMastery =
      subjects.length > 0
        ? Math.round(subjects.reduce((a, s) => a + s.mastery, 0) / subjects.length)
        : 0;

    const workspaces = [
      {
        id: "my-subjects",
        title: "My Subjects",
        subtitle: "Learning Workspace",
        icon: "BookOpen",
        stats: [
          { label: "Active Topics", value: String(subjects.length * 4) },
          { label: "Completion", value: `${avgMastery}%` },
          { label: "Weak Areas", value: String(weakAreasCount) },
        ],
        nextAction: subjects[0]?.nextAction || "Start studying",
        locked: false,
      },
      {
        id: "tests-guidelines",
        title: "Tests & Guidelines",
        subtitle: "Assessment & Discipline",
        icon: "ClipboardCheck",
        stats: [
          { label: "Upcoming", value: `${upcomingTests.length} tests` },
          { label: "Last Score", value: lastTest ? `${lastTest.score}%` : "—" },
          { label: "PYQs Solved", value: "—" },
        ],
        nextAction: upcomingTests[0]
          ? `${upcomingTests[0].title} in ${upcomingTests[0].dueDate}`
          : "No upcoming tests",
        locked: false,
      },
      {
        id: "plan-journey",
        title: "Plan My Journey",
        subtitle: "Growth & Strategy",
        icon: "Target",
        stats: [
          { label: "Tasks Today", value: `${completedToday}/${todayTasks.length}` },
          { label: "On Track", value: completedToday >= todayTasks.length / 2 ? "Yes" : "No" },
          { label: "Target Rank", value: req.user.targetRank || "—" },
        ],
        nextAction: "Review today's tasks",
        locked: false,
      },
      {
        id: "towsoth-global",
        title: "Towsoth Global",
        subtitle: "Competition & Exposure",
        icon: "Globe2",
        stats: [
          { label: "Your Rank", value: globalRank ? `#${globalRank.rank}` : "—" },
          { label: "Active", value: "—" },
          { label: "Percentile", value: globalRank ? `${globalRank.percentile}%` : "—" },
        ],
        nextAction: "View leaderboard",
        locked: req.user.focusModeEnabled,
      },
    ];

    return sendSuccess(res, 200, "Dashboard data", { messages, workspaces });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

module.exports = { getDashboard };
