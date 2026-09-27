const Student = require("../models/Student");
const TestResult = require("../models/TestResult");
const Assessment = require("../models/Assessment");
const AssessmentMark = require("../models/AssessmentMark");
const AdminSubject = require("../models/AdminSubject");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const { loadInstitutionProfile } = require("../utils/institutionProfile");

// Whether the student's institution shows rankings at all (academic
// policy; on by default for coaching, off for colleges and schools).
// When off, no rank is computed or returned anywhere.
const rankingsEnabled = async (req) =>
  (await loadInstitutionProfile(req.user?.institutionId)).academicPolicy.showRankings === true;
const RANKINGS_OFF = "Your institution doesn't show student rankings.";

// Live leaderboard, computed from real results — never from a stored
// snapshot that nothing maintains. Scope is the student's own institution
// (peers they actually study with). A student's score is the average
// percentage across their test submissions and faculty-graded
// assessments within the period, optionally narrowed to one subject.

const PERIOD_DAYS = { weekly: 7, monthly: 30, allTime: null };
const DAY = 24 * 60 * 60 * 1000;
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const scoreStudents = async ({ studentIds, subjectName, from, to }) => {
  const sums = new Map(); // studentId -> { total, count }
  const add = (id, pct) => {
    const e = sums.get(id) || { total: 0, count: 0 };
    e.total += pct; e.count += 1;
    sums.set(id, e);
  };

  const testFilter = { studentId: { $in: studentIds } };
  if (subjectName) testFilter.subjectName = new RegExp(`^${escapeRegex(subjectName)}$`, "i");
  if (from || to) testFilter.takenAt = { ...(from && { $gte: from }), ...(to && { $lt: to }) };
  const tests = await TestResult.find(testFilter).select("studentId score maxScore").lean();
  for (const t of tests) add(String(t.studentId), t.maxScore ? (t.score / t.maxScore) * 100 : t.score);

  const studentIdStrs = studentIds.map(String);
  const marks = await AssessmentMark.find({ studentId: { $in: studentIdStrs } }).select("assessmentId studentId marksObtained").lean();
  if (marks.length) {
    const assessmentFilter = { _id: { $in: [...new Set(marks.map((m) => m.assessmentId))] } };
    const assessments = await Assessment.find(assessmentFilter).select("subjectId totalMarks date").lean();
    let allowedSubjectIds = null;
    if (subjectName) {
      const subs = await AdminSubject.find({ _id: { $in: [...new Set(assessments.map((a) => a.subjectId))] }, name: new RegExp(`^${escapeRegex(subjectName)}$`, "i") }).select("_id").lean();
      allowedSubjectIds = new Set(subs.map((s) => String(s._id)));
    }
    const byId = new Map(assessments.map((a) => [String(a._id), a]));
    for (const m of marks) {
      const a = byId.get(m.assessmentId);
      if (!a || !a.totalMarks) continue;
      if (allowedSubjectIds && !allowedSubjectIds.has(a.subjectId)) continue;
      const when = new Date(a.date);
      if ((from && when < from) || (to && when >= to)) continue;
      add(m.studentId, (m.marksObtained / a.totalMarks) * 100);
    }
  }

  return new Map([...sums].map(([id, e]) => [id, e.total / e.count]));
};

const rankOf = (scores) => {
  const ordered = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  const ranks = new Map();
  ordered.forEach(([id, score], i) => {
    // Equal scores share a rank.
    const prev = ordered[i - 1];
    ranks.set(id, prev && prev[1] === score ? ranks.get(prev[0]) : i + 1);
  });
  return { ordered, ranks };
};

const buildBoard = async (req, category, period) => {
  const peers = await Student.find({ institutionId: req.user.institutionId ?? null, isActive: true }).select("name batchId").lean();
  const studentIds = peers.map((p) => p._id);
  const nameById = new Map(peers.map((p) => [String(p._id), p.name]));
  const subjectName = category === "overall" ? null : category;

  const days = PERIOD_DAYS[period];
  const now = new Date();
  const from = days ? new Date(now - days * DAY) : null;
  // Previous window of the same length (for rank change). For all-time,
  // compare against standings as they were a week ago.
  const prevTo = days ? from : new Date(now - 7 * DAY);
  const prevFrom = days ? new Date(from - days * DAY) : null;

  const [current, previous] = await Promise.all([
    scoreStudents({ studentIds, subjectName, from, to: null }),
    scoreStudents({ studentIds, subjectName, from: prevFrom, to: prevTo }),
  ]);
  const { ordered, ranks } = rankOf(current);
  const { ranks: prevRanks } = rankOf(previous);
  const total = ordered.length;

  const entries = ordered.map(([id, score]) => {
    const rank = ranks.get(id);
    const prevRank = prevRanks.get(id);
    return {
      studentId: id,
      studentName: nameById.get(id) || "Student",
      rank,
      score: Math.round(score * 10) / 10,
      percentile: total > 1 ? Math.round(((total - rank) / (total - 1)) * 100) : 100,
      rankChange: prevRank ? prevRank - rank : 0,
      isMe: id === String(req.user._id),
    };
  });
  return { entries, total };
};

// Subject tabs = the real subjects taught to the student's batch.
const categoriesFor = async (req) => {
  const subjects = await AdminSubject.find({
    institutionId: req.user.institutionId ?? null,
    $or: [{ batchId: req.user.batchId }, { batchId: null, streamId: req.user.streamId }],
  }).select("name").lean();
  return ["overall", ...[...new Set(subjects.map((s) => s.name))].sort()];
};

// GET /api/student/leaderboard?category=overall&period=allTime
const getLeaderboard = async (req, res) => {
  try {
    if (!(await rankingsEnabled(req))) return sendError(res, 403, RANKINGS_OFF);
    const category = typeof req.query.category === "string" && req.query.category ? req.query.category : "overall";
    const period = typeof req.query.period === "string" && req.query.period in PERIOD_DAYS ? req.query.period : "allTime";
    const categories = await categoriesFor(req);
    if (!categories.some((c) => c.toLowerCase() === category.toLowerCase())) {
      return sendError(res, 400, "Unknown leaderboard category.");
    }

    const { entries, total } = await buildBoard(req, category, period);
    const me = entries.find((e) => e.isMe) || null;
    // The leaderboard promises students their standing is never shown to
    // others: classmates are anonymous; only the requester sees their name.
    const anonymised = entries.slice(0, 100).map(({ studentId, studentName, ...e }) =>
      e.isMe ? { ...e, studentId, studentName } : { ...e, studentId: null, studentName: null }
    );

    return sendSuccess(res, 200, "Leaderboard data", {
      entries: anonymised,
      me,
      myRank: me?.rank ?? null,
      myPercentile: me?.percentile ?? null,
      totalUsers: total,
      categories,
      period,
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/student/leaderboard/me — my standing in every category
const getMyRank = async (req, res) => {
  try {
    if (!(await rankingsEnabled(req))) return sendError(res, 403, RANKINGS_OFF);
    const categories = await categoriesFor(req);
    const ranks = [];
    for (const category of categories) {
      const { entries, total } = await buildBoard(req, category, "allTime");
      const me = entries.find((e) => e.isMe);
      if (me) ranks.push({ ...me, category, totalParticipants: total });
    }
    return sendSuccess(res, 200, "My rankings", { ranks });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { getLeaderboard, getMyRank, buildBoard, rankingsEnabled };
