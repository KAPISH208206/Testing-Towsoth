const Institution = require("../models/Institution");
const Batch = require("../models/Batch");
const AttendanceRecord = require("../models/AttendanceRecord");
const Assessment = require("../models/Assessment");
const AssessmentMark = require("../models/AssessmentMark");
const { sendSuccess, sendError } = require("../utils/apiResponse");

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

    const institutions = await Institution.find().select("_id");
    const totalInstitutions = institutions.length;
    if (totalInstitutions === 0) {
      return sendSuccess(res, 200, "Benchmark fetched", { totalInstitutions: 0, hasEnoughData: false });
    }

    const batches = await Batch.find().select("_id institutionId");
    const institutionIdByBatchId = new Map(batches.map((b) => [b._id.toString(), b.institutionId]));

    // Real attendance % per institution.
    const attendanceRecords = await AttendanceRecord.find().select("batchId status");
    const attendanceTally = new Map(); // institutionId -> { present, total }
    for (const rec of attendanceRecords) {
      const instId = institutionIdByBatchId.get(rec.batchId);
      if (instId === undefined) continue;
      const bucket = attendanceTally.get(instId) || { present: 0, total: 0 };
      bucket.total++;
      if (rec.status === "Present" || rec.status === "Late") bucket.present++;
      attendanceTally.set(instId, bucket);
    }
    const attendanceByInstitution = new Map(
      Array.from(attendanceTally.entries())
        .filter(([, v]) => v.total > 0)
        .map(([instId, v]) => [instId, (v.present / v.total) * 100])
    );

    // Real average assessment score % per institution.
    const assessments = await Assessment.find().select("_id batchId totalMarks");
    const assessmentById = new Map(assessments.map((a) => [a._id.toString(), a]));
    const marks = await AssessmentMark.find().select("assessmentId marksObtained");
    const scoreTally = new Map(); // institutionId -> { sum, count }
    for (const m of marks) {
      const a = assessmentById.get(m.assessmentId);
      if (!a || !a.totalMarks) continue;
      const instId = institutionIdByBatchId.get(a.batchId);
      if (instId === undefined) continue;
      const pct = (m.marksObtained / a.totalMarks) * 100;
      const bucket = scoreTally.get(instId) || { sum: 0, count: 0 };
      bucket.sum += pct;
      bucket.count++;
      scoreTally.set(instId, bucket);
    }
    const scoreByInstitution = new Map(
      Array.from(scoreTally.entries())
        .filter(([, v]) => v.count > 0)
        .map(([instId, v]) => [instId, v.sum / v.count])
    );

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
    return sendError(res, 500, err.message);
  }
};

module.exports = { getGlobalBenchmark };
