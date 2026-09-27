const Assessment = require("../models/Assessment");
const AssessmentMark = require("../models/AssessmentMark");
const AttendanceRecord = require("../models/AttendanceRecord");
const AdminSubject = require("../models/AdminSubject");
const { sendSuccess, sendServerError } = require("../utils/apiResponse");
const { loadInstitutionProfile } = require("../utils/institutionProfile");
const { gradeFor, subjectPercentage, weightedAverage, attendanceStanding } = require("../utils/grading");

const round1 = (n) => Math.round(n * 10) / 10;

const emptyReport = (profile) => ({
  assessments: [],
  attendance: [],
  subjects: [],
  terms: [],
  overall: { value: null, percentage: null, credits: 0, earnedCredits: 0, grade: null },
  attendanceOverall: attendanceStanding({}, profile.academicPolicy.attendanceMinimum),
  policy: profile.academicPolicy,
  summary: { averagePercentage: null, attendancePercentage: null, gradedCount: 0, pendingCount: 0 },
});

// GET /api/student/results
// The student side of faculty grading and attendance, worked out with the
// institution's own academic policy: every published assessment for the
// student's batch with their own mark, each subject's result (weighted
// percentage, grade, grade points, credits), SGPA per term and CGPA — or
// overall percentage on a percentage scale — and attendance against the
// institution's minimum (how many classes can still be missed, or must be
// attended to get back to it). Every query is keyed on req.user, so nothing
// here can be read for any other student.
const buildResultsReport = async (user, profileIn) => {
  const studentId = user._id.toString();
  const batchId = user.batchId;
  const profile = profileIn || await loadInstitutionProfile(user.institutionId);
  const { gradingScale, passPercentage, attendanceMinimum } = profile.academicPolicy;
  if (!batchId) return emptyReport(profile);

  const [assessments, attendanceRows, enrolled] = await Promise.all([
    Assessment.find({ batchId, status: "Published" }).sort({ date: -1 }).lean(),
    AttendanceRecord.aggregate([
      { $match: { studentId, batchId } },
      {
        $group: {
          _id: "$subjectId",
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $eq: ["$status", "Present"] }, 1, 0] } },
          late: { $sum: { $cond: [{ $eq: ["$status", "Late"] }, 1, 0] } },
          absent: { $sum: { $cond: [{ $eq: ["$status", "Absent"] }, 1, 0] } },
          excused: { $sum: { $cond: [{ $eq: ["$status", "Excused"] }, 1, 0] } },
          lastMarked: { $max: "$date" },
        },
      },
    ]),
    // Same enrolment rule as the student's subject list: the batch's
    // subjects plus stream-wide ones.
    AdminSubject.find({
      institutionId: user.institutionId ?? null,
      $or: [{ batchId }, { batchId: null, streamId: user.streamId ?? "__none__" }],
    }).lean(),
  ]);

  const knownIds = new Set(enrolled.map((s) => s._id.toString()));
  const extraIds = [...new Set([...assessments.map((a) => a.subjectId), ...attendanceRows.map((r) => r._id)])].filter((id) => id && !knownIds.has(id));
  const assessmentIds = assessments.map((a) => a._id.toString());
  const [marks, extraSubjects] = await Promise.all([
    AssessmentMark.find({ assessmentId: { $in: assessmentIds }, studentId }).lean(),
    extraIds.length ? AdminSubject.find({ _id: { $in: extraIds } }).lean() : [],
  ]);
  const allSubjects = [...enrolled, ...extraSubjects];
  const markByAssessment = new Map(marks.map((m) => [m.assessmentId, m]));
  const subjectById = new Map(allSubjects.map((s) => [s._id.toString(), s]));

  const assessmentResults = assessments.map((a) => {
    const mark = markByAssessment.get(a._id.toString());
    const subject = subjectById.get(a.subjectId);
    const percentage = mark && a.totalMarks ? round1((mark.marksObtained / a.totalMarks) * 100) : null;
    return {
      id: a._id.toString(),
      name: a.name,
      type: a.type,
      date: a.date,
      subjectId: a.subjectId,
      subjectName: subject?.name || "Subject",
      subjectCode: subject?.code || "",
      totalMarks: a.totalMarks,
      weightage: a.weightage,
      marksObtained: mark ? mark.marksObtained : null,
      percentage,
      grade: percentage === null ? null : gradeFor(percentage, gradingScale, passPercentage).grade,
      feedback: mark?.feedback || "",
      gradedOn: mark?.submittedDate || null,
    };
  });

  const attendanceBySubject = new Map(attendanceRows.map((r) => [r._id, r]));
  const attendance = attendanceRows
    .map((r) => {
      const standing = attendanceStanding(r, attendanceMinimum);
      return {
        subjectId: r._id,
        subjectName: subjectById.get(r._id)?.name || "Subject",
        total: r.total,
        present: r.present,
        late: r.late,
        absent: r.absent,
        excused: r.excused,
        // Late counts as attended; excused classes don't count either way.
        percentage: standing.percentage,
        meetsMinimum: standing.meetsMinimum,
        canMiss: standing.canMiss,
        mustAttend: standing.mustAttend,
        lastMarked: r.lastMarked,
      };
    })
    .sort((a, b) => a.subjectName.localeCompare(b.subjectName));

  // ── Subject results ──────────────────────────────────────
  const usesTerms = profile.template.structure.termsPerYear > 0;
  const subjects = allSubjects
    .map((s) => {
      const id = s._id.toString();
      const own = assessmentResults.filter((a) => a.subjectId === id);
      // Graded on the one-decimal figure the student sees, so a shown
      // 90.0 can never carry the grade below 90.
      const raw = subjectPercentage(own.map((a) => ({ percentage: a.percentage, weightage: a.weightage })));
      const percentage = raw === null ? null : round1(raw);
      const grade = percentage === null ? null : gradeFor(percentage, gradingScale, passPercentage);
      const att = attendanceBySubject.get(id);
      return {
        subjectId: id,
        name: s.name,
        code: s.code || "",
        type: s.type || "Core",
        semester: usesTerms ? s.semester || 1 : null,
        credits: typeof s.credits === "number" ? s.credits : profile.template.structure.defaultCredits,
        percentage,
        grade: grade ? grade.grade : null,
        gradeLabel: grade ? grade.label : null,
        points: grade && profile.academicPolicy.scale.usesPoints ? grade.points : null,
        passed: grade ? grade.passed : null,
        gradedCount: own.filter((a) => a.percentage !== null).length,
        assessmentCount: own.length,
        attendancePercentage: att ? attendanceStanding(att, attendanceMinimum).percentage : null,
      };
    })
    .sort((a, b) => (a.semester || 0) - (b.semester || 0) || a.name.localeCompare(b.name));

  const averageOver = (list) => {
    const avg = weightedAverage(list.map((s) => ({ percentage: s.percentage, credits: s.credits })), gradingScale, passPercentage);
    const grade = avg.percentage === null ? null : gradeFor(avg.percentage, gradingScale, passPercentage).grade;
    return {
      value: avg.value,
      percentage: avg.percentage,
      credits: avg.credits,
      earnedCredits: list.filter((s) => s.passed).reduce((sum, s) => sum + (s.credits > 0 ? s.credits : 0), 0),
      grade: profile.academicPolicy.scale.usesPoints ? null : grade,
    };
  };

  const terms = usesTerms
    ? [...new Set(subjects.map((s) => s.semester))].sort((a, b) => a - b).map((semester) => {
        const list = subjects.filter((s) => s.semester === semester);
        return { semester, subjectCount: list.length, gradedSubjects: list.filter((s) => s.percentage !== null).length, ...averageOver(list) };
      })
    : [];

  const graded = assessmentResults.filter((a) => a.percentage !== null);
  const attendanceOverall = attendanceStanding(
    attendanceRows.reduce((sum, r) => ({ present: sum.present + r.present, late: sum.late + r.late, absent: sum.absent + r.absent }), { present: 0, late: 0, absent: 0 }),
    attendanceMinimum
  );

  return {
    assessments: assessmentResults,
    attendance,
    subjects,
    terms,
    overall: averageOver(subjects),
    attendanceOverall,
    policy: profile.academicPolicy,
    summary: {
      averagePercentage: graded.length ? round1(graded.reduce((s, a) => s + a.percentage, 0) / graded.length) : null,
      attendancePercentage: attendanceOverall.percentage,
      gradedCount: graded.length,
      pendingCount: assessmentResults.length - graded.length,
    },
  };
};

const getMyResults = async (req, res) => {
  try {
    return sendSuccess(res, 200, "Results fetched", await buildResultsReport(req.user));
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = { getMyResults, buildResultsReport };
