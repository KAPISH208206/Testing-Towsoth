const Institution = require("../models/Institution");
const AttendanceRecord = require("../models/AttendanceRecord");
const AssessmentMark = require("../models/AssessmentMark");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");

// GET /api/admin/data/global-benchmark
// Real replacement for TowsothGlobal.tsx's entirely fabricated "4,823
// institutions worldwide" / "#247 global rank" content. This is
// necessarily different in kind from a normal admin-data fix: Phase 11's
// institution-scoping intentionally prevents an Admin from seeing
// another institution's raw data, so a real benchmark can only ever
// return anonymized, aggregate comparisons — real institution names or
// per-institution data are never included in the response.
//
// Uses average attendance % and average assessment score % rather than
// the app's full credit-weighted GPA formula (calculateOverallGPA on the
// frontend) — that calculation is intricate enough that reimplementing
// it here risked a subtly different, inconsistent number. These two
// metrics are computed directly and simply from the same underlying
// real records, which is more trustworthy than a plausible-looking
// reimplementation of the more complex one.
const getGlobalBenchmark = async (req, res) => {
  try {
    const myInstitutionId = req.user?.institutionId ?? null;

    const totalInstitutions = await Institution.countDocuments();
    if (totalInstitutions === 0) {
      return sendSuccess(res, 200, "Benchmark fetched", { totalInstitutions: 0, hasEnoughData: false });
    }

    // Per-institution aggregates computed inside MongoDB (batch → institution
    // join), instead of loading every attendance record and mark on the
    // platform into memory on each request.
    const batchJoin = [
      { $lookup: { from: "batches", let: { b: "$batchId" }, pipeline: [{ $match: { $expr: { $eq: [{ $toString: "$_id" }, "$$b"] } } }, { $project: { institutionId: 1 } }], as: "batch" } },
      { $unwind: "$batch" },
    ];
    const [attendanceRows, scoreRows] = await Promise.all([
      AttendanceRecord.aggregate([
        { $group: { _id: "$batchId", total: { $sum: { $cond: [{ $ne: ["$status", "Excused"] }, 1, 0] } }, present: { $sum: { $cond: [{ $in: ["$status", ["Present", "Late"]] }, 1, 0] } } } },
        { $project: { batchId: "$_id", total: 1, present: 1 } },
        ...batchJoin,
        { $group: { _id: "$batch.institutionId", total: { $sum: "$total" }, present: { $sum: "$present" } } },
      ]),
      AssessmentMark.aggregate([
        { $lookup: { from: "assessments", let: { a: "$assessmentId" }, pipeline: [{ $match: { $expr: { $eq: [{ $toString: "$_id" }, "$$a"] } } }, { $project: { batchId: 1, totalMarks: 1 } }], as: "assessment" } },
        { $unwind: "$assessment" },
        { $match: { "assessment.totalMarks": { $gt: 0 } } },
        { $project: { batchId: "$assessment.batchId", pct: { $multiply: [{ $divide: ["$marksObtained", "$assessment.totalMarks"] }, 100] } } },
        ...batchJoin,
        { $group: { _id: "$batch.institutionId", avg: { $avg: "$pct" } } },
      ]),
    ]);
    const attendanceByInstitution = new Map(attendanceRows.filter((r) => r.total > 0).map((r) => [r._id, (r.present / r.total) * 100]));
    const scoreByInstitution = new Map(scoreRows.map((r) => [r._id, r.avg]));

    const rankAndPeers = (byInstitution, myId) => {
      const entries = Array.from(byInstitution.entries());
      if (entries.length === 0 || !byInstitution.has(myId)) return null;
      const sorted = entries.map(([, v]) => v).sort((a, b) => b - a);
      const myValue = byInstitution.get(myId);
      const rank = sorted.findIndex((v) => v === myValue) + 1;
      const peerAverage = sorted.reduce((s, v) => s + v, 0) / sorted.length;
      const topDecileCount = Math.max(1, Math.ceil(sorted.length * 0.1));
      const topDecileAverage = sorted.slice(0, topDecileCount).reduce((s, v) => s + v, 0) / topDecileCount;
      return { yourValue: Math.round(myValue * 10) / 10, rank, outOf: sorted.length, peerAverage: Math.round(peerAverage * 10) / 10, topDecileAverage: Math.round(topDecileAverage * 10) / 10 };
    };

    const attendanceBenchmark = rankAndPeers(attendanceByInstitution, myInstitutionId);
    const scoreBenchmark = rankAndPeers(scoreByInstitution, myInstitutionId);

    return sendSuccess(res, 200, "Benchmark fetched", {
      totalInstitutions,
      hasEnoughData: !!(attendanceBenchmark || scoreBenchmark),
      attendance: attendanceBenchmark,
      assessmentScore: scoreBenchmark,
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { getGlobalBenchmark };
