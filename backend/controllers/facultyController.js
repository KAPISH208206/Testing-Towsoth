const SubjectAssignment = require("../models/SubjectAssignment");
const AdminSubject = require("../models/AdminSubject");
const Batch = require("../models/Batch");
const Student = require("../models/Student");
const Assessment = require("../models/Assessment");
const AssessmentMark = require("../models/AssessmentMark");
const AttendanceRecord = require("../models/AttendanceRecord");
const WeakTopic = require("../models/WeakTopic");
const Question = require("../models/Question");
const Anthropic = require("@anthropic-ai/sdk");
const { AI_MODEL } = require("../utils/aiModel");
const { logAIUsage } = require("../utils/logAIUsage");
const Notification = require("../models/Notification");
const { notify, notifyMany } = require("../utils/notify");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const { loadInstitutionProfile } = require("../utils/institutionProfile");
const { attendanceStanding } = require("../utils/grading");

const toId = (doc) => {
  const obj = doc.toObject ? doc.toObject() : doc;
  const { _id, __v, ...rest } = obj;
  return { id: _id.toString(), ...rest };
};

const getQuestions = async (req, res) => {
  try {
    const { subjectId, topicId, subjectName, topicName, status } = req.query;
    const filter = { institutionId: req.user.institutionId ?? null };
    if (subjectId) filter.subjectId = subjectId;
    if (topicId) filter.topicId = topicId;
    if (subjectName) filter.subjectName = new RegExp(`^${String(subjectName).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
    if (topicName) filter.topicName = new RegExp(`^${String(topicName).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
    if (status) filter.status = status;

    const questions = await Question.find(filter).sort({ createdAt: -1 }).limit(200).lean();
    return sendSuccess(res, 200, "Questions fetched", { questions: questions.map((q) => ({ ...q, id: String(q._id) })) });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const getQuestionById = async (req, res) => {
  try {
    const q = await Question.findOne({ _id: req.params.id, institutionId: req.user.institutionId ?? null }).lean();
    if (!q) return sendError(res, 404, "Question not found.");
    return sendSuccess(res, 200, "Question fetched", { question: { ...q, id: String(q._id) } });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const createQuestion = async (req, res) => {
  try {
    const { subjectId, subjectName, topicId, topicName, questionText, questionType, options, correctAnswer, explanation, difficulty, marks, status } = req.body;
    if (!subjectId || !subjectName || !questionText || !correctAnswer) {
      return sendError(res, 400, "subjectId, subjectName, questionText, and correctAnswer are required.");
    }
    if (!Array.isArray(options) || options.length < 2) {
      return sendError(res, 400, "MCQ questions require at least 2 options.");
    }
    if (questionType && !["MCQ", "Short Answer", "True/False"].includes(questionType)) {
      return sendError(res, 400, "questionType must be MCQ, Short Answer, or True/False.");
    }

    const docs = await Question.create({
      institutionId: req.user.institutionId ?? null,
      subjectId,
      subjectName: subjectName.trim(),
      topicId: topicId || null,
      topicName: topicName || "General",
      questionText: questionText.trim(),
      questionType: questionType || "MCQ",
      options: options.map((o) => String(o).trim()).filter(Boolean),
      correctAnswer: String(correctAnswer).trim(),
      explanation: explanation ? String(explanation).trim() : "",
      difficulty: difficulty || "Medium",
      marks: Number(marks || 1),
      createdBy: req.user._id.toString(),
      status: status || "Published",
    });

    return sendSuccess(res, 201, "Question created", { question: { ...docs.toObject(), id: String(docs._id) } });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const getMySubjects = async (req, res) => {
  try {
    const assignments = await SubjectAssignment.find({ facultyId: req.user._id.toString() });
    const subjectIds = [...new Set(assignments.map((a) => a.subjectId))];
    const subjects = await AdminSubject.find({ _id: { $in: subjectIds } });

    const batchIds = [...new Set(assignments.map((a) => a.batchId))];
    const batches = await Batch.find({ _id: { $in: batchIds } });
    const batchById = new Map(batches.map((b) => [b._id.toString(), b]));

    const result = assignments.map((a) => {
      const subject = subjects.find((s) => s._id.toString() === a.subjectId);
      const batch = batchById.get(a.batchId);
      return {
        assignmentId: a._id.toString(),
        subjectId: a.subjectId,
        subjectName: subject?.name || "Unknown subject",
        subjectCode: subject?.code || "",
        batchId: a.batchId,
        batchName: batch?.name || "Unknown batch",
        semester: a.semester,
        academicYear: a.academicYear,
      };
    });

    return sendSuccess(res, 200, "Subjects fetched", { subjects: result });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const getMyStudents = async (req, res) => {
  try {
    const assignments = await SubjectAssignment.find({ facultyId: req.user._id.toString() });
    const batchIds = [...new Set(assignments.map((a) => a.batchId))];

    const students = await Student.find({ batchId: { $in: batchIds } }).select("-password");
    const batches = await Batch.find({ _id: { $in: batchIds } });
    const batchById = new Map(batches.map((b) => [b._id.toString(), b]));

    const result = students.map((s) => ({
      ...toId(s),
      batchName: batchById.get(s.batchId)?.name || "Unknown batch",
    }));

    return sendSuccess(res, 200, "Students fetched", { students: result });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// The exact (subject, batch) pairs this faculty member teaches.
const myAssignmentPairs = async (req) => {
  const assignments = await SubjectAssignment.find({ facultyId: req.user._id.toString() }).select("subjectId batchId").lean();
  return assignments.map((a) => ({ subjectId: a.subjectId, batchId: a.batchId }));
};

const countBy = (rows) => new Map(rows.map((r) => [String(r._id), r.count]));

const getMyAssessments = async (req, res) => {
  try {
    const pairs = await myAssignmentPairs(req);
    if (pairs.length === 0) return sendSuccess(res, 200, "Assessments fetched", { assessments: [] });

    // Only assessments for the batches this faculty member actually
    // teaches — not every batch that happens to share the subject.
    const assessments = await Assessment.find({ $or: pairs }).sort({ date: -1 });
    const assessmentIds = assessments.map((a) => a._id.toString());
    const batchIds = [...new Set(assessments.map((a) => a.batchId))];

    // Two grouped queries instead of two queries per assessment.
    const [markCounts, studentCounts] = await Promise.all([
      AssessmentMark.aggregate([{ $match: { assessmentId: { $in: assessmentIds } } }, { $group: { _id: "$assessmentId", count: { $sum: 1 } } }]),
      Student.aggregate([{ $match: { batchId: { $in: batchIds }, isActive: true } }, { $group: { _id: "$batchId", count: { $sum: 1 } } }]),
    ]);
    const submittedByAssessment = countBy(markCounts);
    const studentsByBatch = countBy(studentCounts);

    const results = assessments.map((a) => ({
      ...toId(a),
      status: a.status || "Published",
      submittedCount: submittedByAssessment.get(a._id.toString()) || 0,
      totalStudents: studentsByBatch.get(a.batchId) || 0,
    }));

    return sendSuccess(res, 200, "Assessments fetched", { assessments: results });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const ASSESSMENT_TYPES = ["Quiz", "Assignment", "Midterm", "Final", "Project"];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// POST /api/faculty/assessments
// Body: { subjectId, batchId, name, type, totalMarks, weightage, date }
const createAssessment = async (req, res) => {
  try {
    const { subjectId, batchId, name, type, totalMarks, weightage, date, questionIds, topicIds, generatedMode } = req.body;
    if (!subjectId || !batchId || typeof name !== "string" || !name.trim() || !date) {
      return sendError(res, 400, "subjectId, batchId, name, and date are required.");
    }
    if (!ISO_DATE.test(date) || Number.isNaN(Date.parse(date))) return sendError(res, 400, "date must be a valid YYYY-MM-DD date.");
    if (type !== undefined && !ASSESSMENT_TYPES.includes(type)) return sendError(res, 400, `type must be one of ${ASSESSMENT_TYPES.join(", ")}.`);
    const marks = totalMarks === undefined ? 100 : Number(totalMarks);
    if (!Number.isFinite(marks) || marks <= 0 || marks > 1000) return sendError(res, 400, "totalMarks must be a number between 1 and 1000.");
    const weight = weightage === undefined ? 0 : Number(weightage);
    if (!Number.isFinite(weight) || weight < 0 || weight > 100) return sendError(res, 400, "weightage must be between 0 and 100.");
    if (generatedMode !== undefined && !["manual", "auto"].includes(generatedMode)) return sendError(res, 400, "generatedMode must be 'manual' or 'auto'.");

    const assignment = await SubjectAssignment.findOne({ facultyId: req.user._id.toString(), subjectId, batchId });
    if (!assignment) return sendError(res, 403, "You are not assigned to this subject/batch.");

    const selectedQuestionIds = Array.isArray(questionIds) ? questionIds.filter((id) => typeof id === "string" && id.trim()) : [];
    if (selectedQuestionIds.length > 0) {
      const validQuestionCount = await Question.countDocuments({
        _id: { $in: selectedQuestionIds },
        subjectId,
        institutionId: assignment.institutionId ?? null,
        status: "Published",
        isActive: true,
      });
      if (validQuestionCount !== selectedQuestionIds.length) {
        return sendError(res, 400, "One or more selected questions are invalid for this subject/institution.");
      }
    }

    const assessment = await Assessment.create({
      subjectId,
      batchId,
      institutionId: assignment.institutionId ?? null,
      name: name.trim(),
      type: type || "Quiz",
      totalMarks: marks,
      weightage: weight,
      date,
      createdBy: req.user._id.toString(),
      questionIds: selectedQuestionIds,
      generatedMode: generatedMode || "manual",
      topicIds: Array.isArray(topicIds) ? topicIds.filter((id) => typeof id === "string" && id.trim()) : [],
    });

    const [students, subject] = await Promise.all([
      Student.find({ batchId, isActive: true }).select("_id").lean(),
      AdminSubject.findById(subjectId).select("name").lean(),
    ]);
    await notifyMany(
      students.map((s) => ({ userId: s._id.toString(), userRole: "student" })),
      {
        type: "assessment.created",
        title: `New ${assessment.type.toLowerCase()}: ${assessment.name}`,
        body: `${subject?.name || "Your subject"} · ${assessment.totalMarks} marks · on ${assessment.date}`,
        link: "results",
      }
    );

    return sendSuccess(res, 201, "Assessment created", { assessment: { ...toId(assessment), submittedCount: 0, totalStudents: students.length } });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const submitMarks = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) return sendError(res, 404, "Assessment not found.");

    // Must teach this subject for THIS assessment's batch — teaching the
    // same subject to a different batch is not enough.
    const isAssigned = await SubjectAssignment.exists({
      facultyId: req.user._id.toString(),
      subjectId: assessment.subjectId,
      batchId: assessment.batchId,
    });
    if (!isAssigned) return sendError(res, 403, "You are not assigned to this subject for this batch.");

    const { marks } = req.body;
    if (!Array.isArray(marks) || marks.length === 0 || marks.length > 1000) {
      return sendError(res, 400, "marks must be a non-empty array of { studentId, marksObtained }.");
    }

    // Validate every entry before writing anything, so a bad row can't
    // leave the grade sheet half-saved.
    const seen = new Set();
    for (const m of marks) {
      const value = Number(m?.marksObtained);
      if (!m || typeof m.studentId !== "string" || !m.studentId) return sendError(res, 400, "Every entry needs a studentId.");
      if (seen.has(m.studentId)) return sendError(res, 400, "Each student can appear only once.");
      seen.add(m.studentId);
      if (m.marksObtained === null || m.marksObtained === "" || !Number.isFinite(value) || value < 0 || value > assessment.totalMarks) {
        return sendError(res, 400, `Marks must be a number between 0 and ${assessment.totalMarks}.`);
      }
      if (m.feedback !== undefined && (typeof m.feedback !== "string" || m.feedback.length > 1000)) {
        return sendError(res, 400, "Feedback must be text of at most 1000 characters.");
      }
    }

    // Every student must actually be enrolled in this assessment's batch.
    const studentIds = [...seen];
    const enrolledCount = await Student.countDocuments({ _id: { $in: studentIds }, batchId: assessment.batchId });
    if (enrolledCount !== studentIds.length) {
      return sendError(res, 403, "One or more students are not enrolled in this assessment's batch.");
    }

    const today = new Date().toISOString().split("T")[0];
    await AssessmentMark.bulkWrite(
      marks.map(({ studentId, marksObtained, feedback }) => ({
        updateOne: {
          filter: { assessmentId: req.params.id, studentId },
          update: { $set: { marksObtained: Number(marksObtained), feedback: feedback?.trim() || "", submittedDate: today } },
          upsert: true,
        },
      }))
    );
    const saved = await AssessmentMark.find({ assessmentId: req.params.id, studentId: { $in: studentIds } });

    await notifyMany(
      studentIds.map((id) => ({ userId: id, userRole: "student" })),
      {
        type: "marks.published",
        title: `Marks published: ${assessment.name}`,
        body: `Your marks for "${assessment.name}" are now available.`,
        link: "results",
      }
    );

    return sendSuccess(res, 200, "Marks submitted", { marks: saved.map(toId) });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const getAttendance = async (req, res) => {
  try {
    const { batchId, date, subjectId } = req.query;
    if (typeof batchId !== "string" || typeof date !== "string" || !batchId || !date) return sendError(res, 400, "batchId and date are required.");
    if (typeof subjectId !== "string" || !subjectId) return sendError(res, 400, "subjectId is required.");
    if (!ISO_DATE.test(date)) return sendError(res, 400, "date must be YYYY-MM-DD.");

    const isAssigned = await SubjectAssignment.exists({ facultyId: req.user._id.toString(), batchId, subjectId });
    if (!isAssigned) return sendError(res, 403, "You are not assigned to this subject/batch.");

    const students = await Student.find({ batchId, isActive: true }).select("name rollNo").sort({ rollNo: 1 });
    // This subject's records only — another subject's class on the same
    // day must never show up (or be re-saved) as this one's attendance.
    const records = await AttendanceRecord.find({ batchId, date, subjectId });
    const recordByStudent = new Map(records.map((r) => [r.studentId, r]));

    const result = students.map((s) => ({
      studentId: s._id.toString(),
      name: s.name,
      rollNo: s.rollNo,
      status: recordByStudent.get(s._id.toString())?.status || null,
    }));

    return sendSuccess(res, 200, "Attendance fetched", { students: result });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const ATTENDANCE_STATUSES = ["Present", "Absent", "Late", "Excused"];
const LOW_ATTENDANCE_MIN_CLASSES = 4;

// After attendance is saved: a student whose attendance in this subject
// has fallen below the institution's minimum (with enough classes for that
// to mean something) gets one notification per day, saying how many
// classes in a row it takes to get back to the minimum.
const notifyLowAttendance = async ({ studentIds, subjectId, batchId, institutionId }) => {
  const { attendanceMinimum } = (await loadInstitutionProfile(institutionId)).academicPolicy;
  if (!(attendanceMinimum > 0)) return;
  const rows = await AttendanceRecord.aggregate([
    { $match: { studentId: { $in: studentIds }, subjectId, batchId } },
    { $group: { _id: "$studentId", total: { $sum: { $cond: [{ $ne: ["$status", "Excused"] }, 1, 0] } }, attended: { $sum: { $cond: [{ $in: ["$status", ["Present", "Late"]] }, 1, 0] } } } },
  ]);
  const low = rows.filter((r) => r.total >= LOW_ATTENDANCE_MIN_CLASSES && (r.attended / r.total) * 100 < attendanceMinimum);
  if (!low.length) return;
  const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
  const alreadyToday = new Set(await Notification.find({
    userId: { $in: low.map((r) => r._id) }, type: "attendance.low", createdAt: { $gte: startOfDay },
  }).distinct("userId"));
  const subject = await AdminSubject.findById(subjectId).select("name").lean();
  await Promise.all(low.filter((r) => !alreadyToday.has(r._id)).map((r) => notify({
    userId: r._id,
    userRole: "student",
    type: "attendance.low",
    title: `Low attendance in ${subject?.name || "a subject"}`,
    body: (() => {
      const { mustAttend } = attendanceStanding({ present: r.attended, absent: r.total - r.attended }, attendanceMinimum);
      const recover = mustAttend ? ` Attend the next ${mustAttend} class${mustAttend === 1 ? "" : "es"} to get back to it.` : "";
      return `Your attendance is ${Math.round((r.attended / r.total) * 100)}% (${r.attended}/${r.total} classes). The minimum required is ${attendanceMinimum}%.${recover}`;
    })(),
    link: "results",
  })));
};

const markAttendance = async (req, res) => {
  try {
    const { batchId, subjectId, date, records } = req.body;
    if (!batchId || !subjectId || !date || !Array.isArray(records) || records.length === 0) {
      return sendError(res, 400, "batchId, subjectId, date, and records[] are required.");
    }
    if (typeof date !== "string" || !ISO_DATE.test(date) || Number.isNaN(Date.parse(date))) return sendError(res, 400, "date must be a valid YYYY-MM-DD date.");
    if (date > new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split("T")[0]) return sendError(res, 400, "Attendance can't be marked for a future date.");
    if (records.some((r) => !r || typeof r.studentId !== "string" || !ATTENDANCE_STATUSES.includes(r.status))) {
      return sendError(res, 400, `Each record needs a studentId and a status of ${ATTENDANCE_STATUSES.join(", ")}.`);
    }

    const isAssigned = await SubjectAssignment.exists({
      facultyId: req.user._id.toString(),
      batchId,
      subjectId,
    });
    if (!isAssigned) return sendError(res, 403, "You are not assigned to this subject/batch.");

    const requestedStudentIds = [...new Set(records.map((r) => r.studentId))];
    const enrolledCount = await Student.countDocuments({ _id: { $in: requestedStudentIds }, batchId });
    if (enrolledCount !== requestedStudentIds.length) {
      return sendError(res, 403, "One or more students are not enrolled in this batch.");
    }

    await AttendanceRecord.bulkWrite(
      records.map(({ studentId, status }) => ({
        updateOne: {
          filter: { studentId, subjectId, batchId, date },
          update: { $set: { status, markedById: req.user._id.toString() } },
          upsert: true,
        },
      }))
    );
    await notifyLowAttendance({ studentIds: requestedStudentIds, subjectId, batchId, institutionId: req.user.institutionId });

    return sendSuccess(res, 200, "Attendance marked");
  } catch (err) {
    return sendServerError(res, err);
  }
};

const getInsights = async (req, res) => {
  try {
    const assignments = await SubjectAssignment.find({ facultyId: req.user._id.toString() });
    const subjectIds = [...new Set(assignments.map((a) => a.subjectId))];
    const batchIds = [...new Set(assignments.map((a) => a.batchId))];

    const subjects = await AdminSubject.find({ _id: { $in: subjectIds } });
    const subjectNameSet = new Set(subjects.map((s) => s.name));
    const batches = await Batch.find({ _id: { $in: batchIds } });
    const batchById = new Map(batches.map((b) => [b._id.toString(), b]));

    const students = await Student.find({ batchId: { $in: batchIds } });
    const studentIds = students.map((s) => s._id);
    const studentById = new Map(students.map((s) => [s._id.toString(), s]));

    const weakTopics = await WeakTopic.find({
      studentId: { $in: studentIds },
      subjectName: { $in: Array.from(subjectNameSet) },
      isResolved: false,
    });

    const byTopicKey = new Map();
    for (const wt of weakTopics) {
      const key = `${wt.subjectName}::${wt.topic}`;
      if (!byTopicKey.has(key)) byTopicKey.set(key, { subjectName: wt.subjectName, topic: wt.topic, students: [], accuracySum: 0 });
      const entry = byTopicKey.get(key);
      const student = studentById.get(wt.studentId.toString());
      if (student) entry.students.push(student.name);
      entry.accuracySum += wt.accuracy;
    }

    const weakTopicInsights = Array.from(byTopicKey.values())
      .filter((e) => e.students.length >= 2)
      .map((e) => ({
        type: "weak-topic",
        subjectName: e.subjectName,
        topic: e.topic,
        studentCount: e.students.length,
        studentNames: e.students.slice(0, 5),
        avgAccuracy: Math.round(e.accuracySum / e.students.length),
        severity: e.accuracySum / e.students.length < 40 ? "high" : "medium",
      }))
      .sort((a, b) => a.avgAccuracy - b.avgAccuracy);

    // Batch attendance over the last 14 days against the institution's
    // minimum — Late counts as attended, Excused doesn't count either way.
    const { attendanceMinimum } = (await loadInstitutionProfile(req.user.institutionId)).academicPolicy;
    const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const attendanceInsights = [];
    for (const batchId of batchIds) {
      const records = await AttendanceRecord.find({ batchId, date: { $gte: fourteenDaysAgo } }).select("status").lean();
      const counted = records.filter((r) => r.status !== "Excused");
      if (counted.length === 0) continue;
      const attended = counted.filter((r) => r.status === "Present" || r.status === "Late").length;
      const rate = Math.round((attended / counted.length) * 100);
      if (rate < attendanceMinimum) {
        attendanceInsights.push({
          type: "low-attendance",
          batchName: batchById.get(batchId)?.name || "Unknown batch",
          attendanceRate: rate,
          attendanceMinimum,
          severity: rate < attendanceMinimum - 15 ? "high" : "medium",
        });
      }
    }

    return sendSuccess(res, 200, "Insights fetched", { weakTopicInsights, attendanceInsights });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const generateContent = async (req, res) => {
  try {
    if (!process.env.ANTHROPIC_API_KEY) {
      return sendError(res, 503, "AI generation isn't configured yet — ask your admin to add an Anthropic API key.");
    }

    const { type, subjectName, topic, notes } = req.body;
    if (typeof type !== "string" || typeof subjectName !== "string" || typeof topic !== "string" || !subjectName.trim() || !topic.trim()) {
      return sendError(res, 400, "type, subjectName, and topic are required.");
    }
    if (subjectName.length > 100 || topic.length > 200 || (notes !== undefined && (typeof notes !== "string" || notes.length > 1000))) {
      return sendError(res, 400, "Keep the subject under 100 characters, the topic under 200 and notes under 1000.");
    }

    const typeInstructions = {
      dpp: "a practice problem set with 10 numbered problems of increasing difficulty, each followed by its final answer only (no full solutions)",
      "chapter-test": "a 15-question chapter test outline with question types and approximate difficulty/marks distribution — not full questions, just a structured test blueprint",
      "revision-plan": "a 5-day revision plan with specific sub-topics and practice focus for each day",
      "lesson-plan": "a single-class lesson plan with learning objectives, a suggested time breakdown, and 2-3 in-class activities",
    };

    const instruction = typeInstructions[type];
    if (!instruction) return sendError(res, 400, "Invalid type.");

    // Pitched at the right level for the kind of institution (a college
    // course isn't a school class or a skills bootcamp).
    const { template } = await loadInstitutionProfile(req.user.institutionId);

    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const message = await anthropic.messages.create({
      model: AI_MODEL,
      max_tokens: 1500,
      messages: [
        {
          role: "user",
          content: `You are helping a teacher at a ${template.name.toLowerCase()} institution prepare material for their ${template.terms.students.toLowerCase()}. ${template.terms.subject}: ${subjectName}. Topic: ${topic}. ${notes ? `Additional notes from the teacher: ${notes}.` : ""}\n\nGenerate ${instruction}. Keep it concise and directly usable — no preamble, just the content.`,
        },
      ],
    });

    const output = message.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("\n");

    logAIUsage("faculty-ai-assistant", req.user.institutionId ?? null);

    return sendSuccess(res, 200, "Content generated", { output });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = {
  getMySubjects,
  getMyStudents,
  getMyAssessments,
  getQuestions,
  getQuestionById,
  createQuestion,
  createAssessment,
  submitMarks,
  getAttendance,
  markAttendance,
  getInsights,
  generateContent,
};
