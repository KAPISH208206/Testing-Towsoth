const Subject = require("../models/Subject");
const Task = require("../models/Task");
const DailyPoints = require("../models/DailyPoints");
const TestResult = require("../models/TestResult");
const WeakTopic = require("../models/WeakTopic");
const Topic = require("../models/Topic");
const StudentTopicProgress = require("../models/StudentTopicProgress");
const AttendanceRecord = require("../models/AttendanceRecord");
const Assessment = require("../models/Assessment");
const AssessmentMark = require("../models/AssessmentMark");
const { buildBoard, rankingsEnabled } = require("./leaderboardController");
const { sendSuccess, sendServerError } = require("../utils/apiResponse");

const DAY = 24 * 60 * 60 * 1000;
const dateKey = (d) => new Date(d).toISOString().split("T")[0];
const round1 = (n) => Math.round(n * 10) / 10;
const avg = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

// GET /api/student/progress
// One real snapshot of a student's progress for Plan My Journey (goals,
// progress, analytics) and the sidebar study-time indicator. Every number
// is computed from the student's own records.
const getProgressOverview = async (req, res) => {
  try {
    const studentId = req.user._id;
    const idStr = String(studentId);
    const today = dateKey(new Date());
    const since60 = new Date(Date.now() - 60 * DAY);
    const last7 = Array.from({ length: 7 }, (_, i) => dateKey(new Date(Date.now() - (6 - i) * DAY)));

    const [subjects, tasks60, points7, tests, weakOpen, weakResolved30, progressDocs, attendance, marks] = await Promise.all([
      Subject.find({ studentId }).select("name mastery trend").lean(),
      Task.find({ studentId, status: "completed", completedAt: { $gte: since60 } }).select("completedAt estimatedTime pointsEarned").lean(),
      DailyPoints.find({ studentId, date: { $gte: last7[0] } }).select("date studyHours totalPoints").lean(),
      TestResult.find({ studentId }).sort({ takenAt: -1 }).limit(20).select("testName subjectName score takenAt").lean(),
      WeakTopic.find({ studentId, isResolved: false }).sort({ frequency: -1, accuracy: 1 }).select("topic subjectName accuracy severity frequency").lean(),
      WeakTopic.countDocuments({ studentId, isResolved: true, resolvedAt: { $gte: new Date(Date.now() - 30 * DAY) } }),
      StudentTopicProgress.find({ studentId }).select("topicId subjectName status updatedAt").lean(),
      AttendanceRecord.find({ studentId: idStr }).select("status").lean(),
      AssessmentMark.find({ studentId: idStr }).select("assessmentId marksObtained").lean(),
    ]);

    // ── Study time ────────────────────────────────────────
    const minutesByDay = new Map(last7.map((d) => [d, { minutes: 0, tasksCompleted: 0, points: 0 }]));
    for (const p of points7) {
      const e = minutesByDay.get(p.date);
      if (e) { e.minutes += (p.studyHours || 0) * 60; e.points += p.totalPoints || 0; }
    }
    for (const t of tasks60) {
      const e = minutesByDay.get(dateKey(t.completedAt));
      if (e) { e.minutes += t.estimatedTime || 0; e.tasksCompleted += 1; }
    }
    const days = last7.map((date) => ({ date, ...minutesByDay.get(date), minutes: Math.round(minutesByDay.get(date).minutes) }));

    // Streak: consecutive days with any activity, counting back from today
    // (today not having activity yet doesn't break an ongoing streak).
    const activeDays = new Set([
      ...tasks60.map((t) => dateKey(t.completedAt)),
      ...tests.filter((t) => t.takenAt >= since60).map((t) => dateKey(t.takenAt)),
      ...progressDocs.filter((p) => p.updatedAt >= since60).map((p) => dateKey(p.updatedAt)),
    ]);
    let streakDays = 0;
    const cursor = new Date();
    if (!activeDays.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
    while (activeDays.has(dateKey(cursor))) { streakDays += 1; cursor.setDate(cursor.getDate() - 1); }

    // ── Syllabus (topic catalog of the student's subjects) ─
    const subjectNames = subjects.map((s) => s.name);
    const topics = subjectNames.length ? await Topic.find({ subjectName: { $in: subjectNames } }).select("subjectName").lean() : [];
    const statusByTopic = new Map(progressDocs.map((p) => [String(p.topicId), p.status]));
    const bySubject = subjectNames.map((name) => {
      const ts = topics.filter((t) => t.subjectName === name);
      const completed = ts.filter((t) => statusByTopic.get(String(t._id)) === "completed").length;
      const inProgress = ts.filter((t) => statusByTopic.get(String(t._id)) === "in-progress").length;
      return { subject: name, total: ts.length, completed, inProgress, pct: ts.length ? Math.round((completed / ts.length) * 100) : 0 };
    });
    const totalTopics = bySubject.reduce((s, b) => s + b.total, 0);
    const completedTopics = bySubject.reduce((s, b) => s + b.completed, 0);
    const inProgressTopics = bySubject.reduce((s, b) => s + b.inProgress, 0);

    // ── Tests ─────────────────────────────────────────────
    const recentScores = tests.slice(0, 5).map((t) => t.score);
    const previousScores = tests.slice(5, 10).map((t) => t.score);
    const recentAvg = avg(recentScores);
    const previousAvg = avg(previousScores);

    // ── Faculty-graded assessments & attendance ───────────
    const assessments = marks.length
      ? await Assessment.find({ _id: { $in: marks.map((m) => m.assessmentId) } }).select("totalMarks").lean()
      : [];
    const totalById = new Map(assessments.map((a) => [String(a._id), a.totalMarks]));
    const markPcts = marks.filter((m) => totalById.get(m.assessmentId)).map((m) => (m.marksObtained / totalById.get(m.assessmentId)) * 100);
    const attended = attendance.filter((a) => a.status === "Present" || a.status === "Late").length;
    // Excused classes count neither way (same rule as the results page).
    const countedClasses = attendance.filter((a) => a.status !== "Excused").length;

    // ── Rank among institution peers (live) ───────────────
    const showRankings = await rankingsEnabled(req);
    const { entries, total } = showRankings ? await buildBoard(req, "overall", "allTime") : { entries: [], total: 0 };
    const me = entries.find((e) => e.isMe);

    return sendSuccess(res, 200, "Progress overview", {
      studyTime: {
        todayMinutes: days[days.length - 1].minutes,
        weekAverageMinutes: Math.round(days.reduce((s, d) => s + d.minutes, 0) / days.length),
        activeDaysLast7: days.filter((d) => d.minutes > 0 || d.tasksCompleted > 0).length,
        streakDays,
        days,
      },
      syllabus: {
        totalTopics,
        completed: completedTopics,
        inProgress: inProgressTopics,
        notStarted: Math.max(0, totalTopics - completedTopics - inProgressTopics),
        completionPct: totalTopics ? Math.round((completedTopics / totalTopics) * 100) : 0,
        bySubject,
      },
      weakTopics: {
        open: weakOpen.length,
        critical: weakOpen.filter((w) => w.severity === "critical").length,
        resolvedLast30d: weakResolved30,
        items: weakOpen.slice(0, 6).map((w) => ({ topic: w.topic, subject: w.subjectName, accuracy: w.accuracy, severity: w.severity, timesFlagged: w.frequency })),
      },
      tests: {
        count: tests.length,
        averageScore: tests.length ? round1(avg(tests.map((t) => t.score))) : null,
        recentAverage: recentAvg === null ? null : round1(recentAvg),
        change: recentAvg !== null && previousAvg !== null ? round1(recentAvg - previousAvg) : null,
        recent: tests.slice(0, 10).reverse().map((t) => ({ name: t.testName, subject: t.subjectName, score: t.score, date: dateKey(t.takenAt) })),
      },
      subjects: subjects.map((s) => ({ name: s.name, mastery: s.mastery || 0, trend: s.trend })),
      assessments: { graded: markPcts.length, averagePercentage: markPcts.length ? round1(avg(markPcts)) : null },
      attendancePercentage: countedClasses ? round1((attended / countedClasses) * 100) : null,
      rank: me ? { rank: me.rank, total, percentile: me.percentile } : null,
      rankingsEnabled: showRankings,
      targetRank: req.user.targetRank || null,
      today,
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { getProgressOverview };
