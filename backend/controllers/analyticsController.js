const DailyPoints = require("../models/DailyPoints");
const Subject = require("../models/Subject");
const TestResult = require("../models/TestResult");
const Task = require("../models/Task");
const WeakTopic = require("../models/WeakTopic");
const { sendSuccess, sendServerError } = require("../utils/apiResponse");

const DAY = 24 * 60 * 60 * 1000;
const dateKey = (d) => new Date(d).toISOString().split("T")[0];
const round1 = (n) => Math.round(n * 10) / 10;
const avg = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

// Monday (UTC) of the week containing `d`.
const weekStart = (d) => {
  const x = new Date(d);
  x.setUTCHours(0, 0, 0, 0);
  x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
  return x;
};

const TYPE_LABELS = { study: "Study", practice: "Practice", revision: "Revision", test: "Tests", assignment: "Assignments", deadline: "Deadlines", personal: "Personal" };
const TYPE_COLORS = { study: "#6366f1", practice: "#10b981", revision: "#f59e0b", test: "#ef4444", assignment: "#0ea5e9", deadline: "#8b5cf6", personal: "#64748b" };

// GET /api/student/analytics
// Every series is computed from the student's real records: test results,
// completed tasks (with their estimated time), logged study hours, subject
// mastery and weak topics.
const getAnalytics = async (req, res) => {
  try {
    const studentId = req.user._id;
    const now = new Date();
    const firstWeek = new Date(weekStart(now).getTime() - 7 * 7 * DAY); // 8 weeks incl. this one
    const since30 = new Date(now.getTime() - 30 * DAY);

    const [tests, tasks, points, subjects, weakTopics] = await Promise.all([
      TestResult.find({ studentId, takenAt: { $gte: firstWeek } }).select("subjectName score takenAt").sort({ takenAt: 1 }).lean(),
      Task.find({ studentId, status: "completed", completedAt: { $gte: firstWeek } }).select("type estimatedTime completedAt pointsEarned").lean(),
      DailyPoints.find({ studentId, date: { $gte: dateKey(firstWeek) } }).select("date studyHours").lean(),
      Subject.find({ studentId }).select("name mastery trend").lean(),
      WeakTopic.find({ studentId, isResolved: false }).sort({ frequency: -1, accuracy: 1 }).limit(8).select("topic subjectName accuracy").lean(),
    ]);

    // ── Weekly progress: 8 calendar weeks ──────────────────
    const weekly = Array.from({ length: 8 }, (_, i) => {
      const start = new Date(firstWeek.getTime() + i * 7 * DAY);
      return { start, end: new Date(start.getTime() + 7 * DAY), scores: [], minutes: 0 };
    });
    const weekOf = (d) => weekly.find((w) => d >= w.start && d < w.end);
    for (const t of tests) weekOf(new Date(t.takenAt))?.scores.push(t.score);
    for (const t of tasks) { const w = weekOf(new Date(t.completedAt)); if (w) w.minutes += t.estimatedTime || 0; }
    for (const p of points) { const w = weekOf(new Date(`${p.date}T00:00:00Z`)); if (w) w.minutes += (p.studyHours || 0) * 60; }
    const weeklyProgress = weekly.map((w) => ({
      week: w.start.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
      score: w.scores.length ? round1(avg(w.scores)) : null,
      hours: round1(w.minutes / 60),
    }));

    // ── Subject mastery with a real delta (last two tests in that subject) ─
    const subjectMastery = subjects.map((s) => {
      const own = tests.filter((t) => t.subjectName === s.name);
      const delta = own.length >= 2 ? round1(own[own.length - 1].score - own[own.length - 2].score) : null;
      return { subject: s.name, mastery: s.mastery || 0, trend: s.trend, delta: delta === null ? "—" : `${delta >= 0 ? "+" : ""}${delta}%` };
    });

    // ── Activity distribution: last 30 days, by completed task type ─
    const byType = new Map();
    for (const t of tasks.filter((x) => new Date(x.completedAt) >= since30)) {
      const e = byType.get(t.type) || { minutes: 0, count: 0 };
      e.minutes += t.estimatedTime || 0;
      e.count += 1;
      byType.set(t.type, e);
    }
    const loggedMinutes = points.filter((p) => p.date >= dateKey(since30)).reduce((s, p) => s + (p.studyHours || 0) * 60, 0);
    if (loggedMinutes > 0) byType.set("logged", { minutes: loggedMinutes, count: 0 });
    const totalMinutes = [...byType.values()].reduce((s, e) => s + e.minutes, 0);
    const activityDistribution = [...byType.entries()].map(([type, e]) => ({
      name: type === "logged" ? "Logged study" : TYPE_LABELS[type] || type,
      value: totalMinutes ? Math.round((e.minutes / totalMinutes) * 100) : 0,
      hours: round1(e.minutes / 60),
      color: type === "logged" ? "#334155" : TYPE_COLORS[type] || "#94a3b8",
    }));

    // ── Daily activity: the actual last 7 calendar days ────
    const dailyActivity = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now.getTime() - (6 - i) * DAY);
      const key = dateKey(d);
      const minutes =
        tasks.filter((t) => dateKey(t.completedAt) === key).reduce((s, t) => s + (t.estimatedTime || 0), 0) +
        (points.find((p) => p.date === key)?.studyHours || 0) * 60;
      const dayScores = tests.filter((t) => dateKey(t.takenAt) === key).map((t) => t.score);
      return {
        day: d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
        date: key,
        hours: round1(minutes / 60),
        accuracy: dayScores.length ? round1(avg(dayScores)) : null,
      };
    });

    // ── Concept progress: real accuracy on open weak topics ─
    const conceptProgress = weakTopics.map((w) => ({
      topic: w.topic,
      subject: w.subjectName,
      progress: w.accuracy || 0,
      status: w.accuracy >= 70 ? "strong" : w.accuracy >= 50 ? "good" : "weak",
    }));

    return sendSuccess(res, 200, "Analytics data", {
      weeklyProgress,
      subjectMastery,
      activityDistribution,
      dailyActivity,
      conceptProgress,
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { getAnalytics };
