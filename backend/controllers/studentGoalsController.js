const Student = require("../models/Student");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const { loadInstitutionProfile } = require("../utils/institutionProfile");
const { buildResultsReport } = require("./studentResultsController");
const { buildBoard } = require("./leaderboardController");

const round2 = (n) => Math.round(n * 100) / 100;

// The student's goals next to where they stand today, in the institution's
// own terms: a target CGPA/GPA or percentage on its grading scale, and a
// target rank only where the institution shows rankings.
const goalsView = async (studentId, user) => {
  const profile = await loadInstitutionProfile(user.institutionId);
  const { scale, showRankings } = profile.academicPolicy;
  const [student, report, board] = await Promise.all([
    Student.findById(studentId).select("targetGrade targetGradeScale targetRank").lean(),
    buildResultsReport(user, profile),
    showRankings ? buildBoard({ user }, "overall", "allTime") : null,
  ]);
  // A target set on a different scale no longer means anything.
  const targetOutdated = student?.targetGrade != null && student.targetGradeScale !== scale.id;
  const targetGrade = student?.targetGrade != null && !targetOutdated ? student.targetGrade : null;
  const current = report.overall.value;
  const me = board ? board.entries.find((e) => e.isMe) : null;
  const targetRank = showRankings && student?.targetRank ? Number(student.targetRank) || null : null;
  return {
    scale: { id: scale.id, short: scale.short, maxPoints: scale.maxPoints, usesPoints: scale.usesPoints },
    targetGrade,
    targetOutdated,
    current,
    gap: targetGrade !== null && current !== null ? round2(targetGrade - current) : null,
    gradedCredits: report.overall.credits,
    rankingsEnabled: showRankings,
    targetRank,
    currentRank: me ? { rank: me.rank, total: board.total } : null,
  };
};

// GET /api/student/goals
const getGoals = async (req, res) => {
  try {
    return sendSuccess(res, 200, "Goals", { goals: await goalsView(req.user._id, req.user) });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// PUT /api/student/goals — { targetGrade?: number|null, targetRank?: number|null }
const updateGoals = async (req, res) => {
  try {
    const body = req.body || {};
    const { academicPolicy } = await loadInstitutionProfile(req.user.institutionId);
    const { scale, showRankings } = academicPolicy;
    const set = {};

    if (body.targetGrade !== undefined) {
      if (body.targetGrade === null) {
        set.targetGrade = null;
        set.targetGradeScale = null;
      } else {
        const v = body.targetGrade;
        const max = scale.usesPoints ? scale.maxPoints : 100;
        if (typeof v !== "number" || !Number.isFinite(v) || v <= 0 || v > max || round2(v) !== v) {
          return sendError(res, 400, `Target ${scale.short} must be a number above 0 and at most ${max} (up to 2 decimals).`);
        }
        set.targetGrade = v;
        set.targetGradeScale = scale.id;
      }
    }

    if (body.targetRank !== undefined) {
      if (!showRankings) return sendError(res, 400, "Your institution doesn't use rankings, so there's no target rank to set.");
      if (body.targetRank === null) set.targetRank = null;
      else if (!Number.isInteger(body.targetRank) || body.targetRank < 1 || body.targetRank > 1_000_000) {
        return sendError(res, 400, "Target rank must be a whole number from 1 to 1,000,000.");
      } else set.targetRank = String(body.targetRank);
    }

    if (!Object.keys(set).length) return sendError(res, 400, "No goal changes were provided.");
    await Student.updateOne({ _id: req.user._id }, { $set: set });
    return sendSuccess(res, 200, "Goals saved", { goals: await goalsView(req.user._id, req.user) });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { getGoals, updateGoals, goalsView };
