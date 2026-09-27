const Student = require("../models/Student");
const Batch = require("../models/Batch");
const Stream = require("../models/Stream");
const TestResult = require("../models/TestResult");
const WeakTopic = require("../models/WeakTopic");
const Task = require("../models/Task");
const AttendanceRecord = require("../models/AttendanceRecord");
const { sendSuccess, sendServerError } = require("../utils/apiResponse");

const DAY = 24 * 60 * 60 * 1000;
const round1 = (n) => (n === null || n === undefined ? null : Math.round(n * 10) / 10);

// GET /api/student/peer-insights
// Real cohort context for the Towsoth Global workspace: the student's own
// batch (the peers they actually study with), aggregate numbers only —
// no other student's name or individual result is ever returned.
const getPeerInsights = async (req, res) => {
  try {
    const me = req.user;
    const myId = String(me._id);
    const [batch, stream] = await Promise.all([
      me.batchId ? Batch.findById(me.batchId).select("name").lean() : null,
      me.streamId ? Stream.findById(me.streamId).select("name").lean() : null,
    ]);
    const peers = me.batchId
      ? await Student.find({ batchId: me.batchId, isActive: true }).select("_id").lean()
      : [{ _id: me._id }];
    const peerIds = peers.map((p) => p._id);
    const peerIdStrs = peerIds.map(String);
    const since30 = new Date(Date.now() - 30 * DAY);
    const since7 = new Date(Date.now() - 7 * DAY);

    const [scoreRows, weakRows, myWeak, activeTests, activeTasks, attendanceRows] = await Promise.all([
      TestResult.aggregate([
        { $match: { studentId: { $in: peerIds }, takenAt: { $gte: since30 } } },
        { $group: { _id: "$studentId", avg: { $avg: "$score" } } },
      ]),
      WeakTopic.aggregate([
        { $match: { studentId: { $in: peerIds }, isResolved: false } },
        { $group: { _id: { topic: "$topic", subjectName: "$subjectName" }, students: { $addToSet: "$studentId" }, avgAccuracy: { $avg: "$accuracy" } } },
        { $project: { topic: "$_id.topic", subjectName: "$_id.subjectName", studentCount: { $size: "$students" }, avgAccuracy: 1, _id: 0 } },
        { $sort: { studentCount: -1, topic: 1 } },
      ]),
      WeakTopic.find({ studentId: me._id, isResolved: false }).sort({ frequency: -1, accuracy: 1 }).limit(10).lean(),
      TestResult.distinct("studentId", { studentId: { $in: peerIds }, takenAt: { $gte: since7 } }),
      Task.distinct("studentId", { studentId: { $in: peerIds }, completedAt: { $gte: since7 } }),
      AttendanceRecord.aggregate([
        { $match: { studentId: { $in: peerIdStrs } } },
        { $group: { _id: "$studentId", total: { $sum: { $cond: [{ $ne: ["$status", "Excused"] }, 1, 0] } }, attended: { $sum: { $cond: [{ $in: ["$status", ["Present", "Late"]] }, 1, 0] } } } },
      ]),
    ]);

    const avg = (nums) => (nums.length ? nums.reduce((s, n) => s + n, 0) / nums.length : null);
    const myScore = scoreRows.find((r) => String(r._id) === myId)?.avg ?? null;
    const attendancePct = (r) => (r.total ? (r.attended / r.total) * 100 : null);
    const myAttendanceRow = attendanceRows.find((r) => r._id === myId);
    const peerCountByTopic = new Map(weakRows.map((w) => [`${w.subjectName}::${w.topic}`, w.studentCount]));

    return sendSuccess(res, 200, "Peer insights", {
      cohort: {
        batchName: batch?.name || null,
        streamName: stream?.name || null,
        memberCount: peerIds.length,
        activeThisWeek: new Set([...activeTests.map(String), ...activeTasks.map(String)]).size,
        avgTestScore: round1(avg(scoreRows.map((r) => r.avg))),
        avgAttendance: round1(avg(attendanceRows.map(attendancePct).filter((v) => v !== null))),
        studentsWithTestsLast30d: scoreRows.length,
      },
      me: {
        avgTestScore: round1(myScore),
        attendance: round1(myAttendanceRow ? attendancePct(myAttendanceRow) : null),
      },
      // Only topics shared by 2+ batchmates — a single student's gap is
      // their own business, not a cohort pattern.
      commonWeakTopics: weakRows.filter((w) => w.studentCount >= 2).slice(0, 6).map((w) => ({
        topic: w.topic, subjectName: w.subjectName, studentCount: w.studentCount, avgAccuracy: round1(w.avgAccuracy),
      })),
      myWeakTopics: myWeak.map((w) => ({
        id: String(w._id),
        topic: w.topic,
        subjectName: w.subjectName,
        accuracy: w.accuracy,
        frequency: w.frequency,
        severity: w.severity,
        lastSeenAt: w.lastSeenAt,
        peersWithSameGap: Math.max(0, (peerCountByTopic.get(`${w.subjectName}::${w.topic}`) || 1) - 1),
      })),
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { getPeerInsights };
