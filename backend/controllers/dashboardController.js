const TestResult = require("../models/TestResult");
const Task = require("../models/Task");
const Subject = require("../models/Subject");
const Student = require("../models/Student");
const CircleMembership = require("../models/CircleMembership");
const { buildBoard } = require("./leaderboardController");
const { buildResultsReport } = require("./studentResultsController");
const { loadInstitutionProfile } = require("../utils/institutionProfile");
const { sendSuccess, sendServerError } = require("../utils/apiResponse");

// "8.42" on a points scale, "82.5%" on the percentage scale, "—" without data.
const formatGrade = (value, scale) => {
  if (typeof value !== "number") return "—";
  return scale.usesPoints ? value.toFixed(2) : `${value}%`;
};

/**
 * GET /api/dashboard
 * Returns all data needed to render the student dashboard, in the
 * institution's own terms (its template) and from real records only:
 *  - messages (deadlines, attendance and grade alerts, updates)
 *  - workspace stats (subjects, tests & results, planner, community)
 */
const getDashboard = async (req, res) => {
  try {
    const studentId = req.user._id;
    const today = new Date().toISOString().split("T")[0];
    const profile = await loadInstitutionProfile(req.user.institutionId);
    const { template, academicPolicy } = profile;
    const { scale } = academicPolicy;

    const [upcomingTests, lastTest, subjects, todayTasks, report, student, circle, batchmates] = await Promise.all([
      Task.find({ studentId, type: "test", status: { $ne: "completed" } }).sort({ dueDate: 1 }).limit(3),
      TestResult.findOne({ studentId }).sort({ takenAt: -1 }),
      Subject.find({ studentId }),
      Task.find({ studentId, dueDate: today }),
      buildResultsReport(req.user, profile),
      Student.findById(studentId).select("targetGrade targetGradeScale").lean(),
      CircleMembership.exists({ studentId }),
      req.user.batchId
        ? Student.countDocuments({ batchId: req.user.batchId, institutionId: req.user.institutionId ?? null, isActive: true, _id: { $ne: studentId } })
        : 0,
    ]);
    const completedToday = todayTasks.filter((t) => t.status === "completed").length;

    // Standing among institution peers — only where the institution shows rankings.
    const globalRank = academicPolicy.showRankings
      ? (await buildBoard(req, "overall", "allTime")).entries.find((e) => e.isMe) || null
      : null;

    // ── Messages ───────────────────────────────────────────
    const messages = [];
    let nextId = 1;

    if (upcomingTests.length > 0) {
      messages.push({
        id: nextId++,
        type: "deadline",
        title: `${upcomingTests[0].title} — ${upcomingTests[0].dueDate}`,
        description: `Upcoming test • Due ${upcomingTests[0].dueDate}`,
        time: upcomingTests[0].dueTime || "",
        action: "View Details",
        page: "tests-guidelines",
      });
    }

    // Attendance below the institution's minimum, per subject.
    const short = report.attendance.filter((a) => a.meetsMinimum === false);
    if (short.length) {
      const worst = [...short].sort((a, b) => a.percentage - b.percentage)[0];
      messages.push({
        id: nextId++,
        type: "deadline",
        title: `Attendance below ${academicPolicy.attendanceMinimum}% in ${short.length === 1 ? worst.subjectName : `${short.length} ${template.terms.subjects.toLowerCase()}`}`,
        description: `${worst.subjectName}: ${worst.percentage}%${worst.mustAttend ? ` — attend the next ${worst.mustAttend} class${worst.mustAttend === 1 ? "" : "es"} to get back to ${academicPolicy.attendanceMinimum}%` : ""}`,
        action: "View attendance",
        page: "tests-guidelines",
      });
    }

    // Subjects currently below the pass mark.
    const failing = report.subjects.filter((s) => s.passed === false);
    if (failing.length) {
      messages.push({
        id: nextId++,
        type: "deadline",
        title: `Below the pass mark in ${failing.length === 1 ? failing[0].name : `${failing.length} ${template.terms.subjects.toLowerCase()}`}`,
        description: `${failing.map((s) => `${s.name} ${s.percentage}%`).slice(0, 3).join(", ")} — the pass mark is ${academicPolicy.passPercentage}%`,
        action: "View grades",
        page: "tests-guidelines",
      });
    }

    messages.push({
      id: nextId++,
      type: "update",
      title: "Today's tasks",
      description: todayTasks.length ? `${completedToday} of ${todayTasks.length} tasks completed today` : "No tasks planned for today yet",
      action: "View Progress",
      page: "plan-journey",
    });

    // ── Workspaces ─────────────────────────────────────────
    const weakAreasCount = subjects.reduce((acc, s) => acc + s.weakClusters.length, 0);
    const avgMastery = subjects.length > 0 ? Math.round(subjects.reduce((a, s) => a + s.mastery, 0) / subjects.length) : null;
    const target = student?.targetGrade != null && student.targetGradeScale === scale.id ? student.targetGrade : null;
    const attendancePct = report.attendanceOverall.percentage;

    const workspaces = [
      {
        id: "my-subjects",
        title: `My ${template.terms.subjects}`,
        subtitle: "Learning Workspace",
        icon: "BookOpen",
        stats: [
          { label: template.terms.subjects, value: String(subjects.length) },
          { label: "Mastery", value: avgMastery === null ? "—" : `${avgMastery}%` },
          { label: "Weak Areas", value: String(weakAreasCount) },
        ],
        nextAction: subjects[0]?.nextAction || "Start studying",
        locked: false,
      },
      {
        id: "tests-guidelines",
        title: "Tests & Results",
        subtitle: template.labels.results,
        icon: "ClipboardCheck",
        stats: [
          { label: scale.short, value: formatGrade(report.overall.value, scale) },
          { label: "Attendance", value: attendancePct === null ? "—" : `${attendancePct}%` },
          { label: "Last Test", value: lastTest ? `${lastTest.score}%` : "—" },
        ],
        nextAction: upcomingTests[0]
          ? `${upcomingTests[0].title} on ${upcomingTests[0].dueDate}`
          : report.summary.pendingCount
            ? `${report.summary.pendingCount} assessment${report.summary.pendingCount === 1 ? "" : "s"} awaiting marks`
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
          { label: "On Track", value: todayTasks.length ? (completedToday >= todayTasks.length / 2 ? "Yes" : "No") : "—" },
          { label: `Target ${scale.short}`, value: target === null ? "Not set" : formatGrade(target, scale) },
        ],
        nextAction: target === null ? `Set a target ${scale.short} in Goals` : "Review today's tasks",
        locked: false,
      },
      {
        id: "towsoth-global",
        title: "Towsoth Global",
        subtitle: academicPolicy.showRankings ? "Competition & Exposure" : "Community & Exposure",
        icon: "Globe2",
        stats: academicPolicy.showRankings
          ? [
              { label: "Your Rank", value: globalRank ? `#${globalRank.rank}` : "—" },
              { label: "Percentile", value: globalRank ? `${globalRank.percentile}%` : "—" },
              { label: "Study Circle", value: circle ? "Joined" : "None" },
            ]
          : [
              { label: "Study Circle", value: circle ? "Joined" : "None" },
              { label: `${template.terms.batch}mates`, value: String(batchmates) },
            ],
        nextAction: academicPolicy.showRankings ? "View leaderboard" : "Explore the community",
        locked: req.user.focusModeEnabled,
      },
    ];

    return sendSuccess(res, 200, "Dashboard data", { messages, workspaces });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { getDashboard };
