const SubjectAssignment = require("../models/SubjectAssignment");
const AdminSubject = require("../models/AdminSubject");
const Batch = require("../models/Batch");
const Student = require("../models/Student");
const Assessment = require("../models/Assessment");
const AssessmentMark = require("../models/AssessmentMark");
const AttendanceRecord = require("../models/AttendanceRecord");
const WeakTopic = require("../models/WeakTopic");
const Anthropic = require("@anthropic-ai/sdk");
const { logAIUsage } = require("../utils/logAIUsage");
const { notifyMany } = require("../utils/notify");
const { sendSuccess, sendError } = require("../utils/apiResponse");

const toId = (doc) => {
  const obj = doc.toObject ? doc.toObject() : doc;
  const { _id, __v, ...rest } = obj;
  return { id: _id.toString(), ...rest };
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
    return sendError(res, 500, err.message);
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
    return sendError(res, 500, err.message);
  }
};

const getMyAssessments = async (req, res) => {
  try {
    const assignments = await SubjectAssignment.find({ facultyId: req.user._id.toString() });
    const subjectIds = [...new Set(assignments.map((a) => a.subjectId))];

    const assessments = await Assessment.find({ subjectId: { $in: subjectIds } }).sort({ date: -1 });

    const results = await Promise.all(
      assessments.map(async (a) => {
        const submittedCount = await AssessmentMark.countDocuments({ assessmentId: a._id.toString() });
        const totalStudents = await Student.countDocuments({ batchId: a.batchId });
        return { ...toId(a), status: a.status || "Published", submittedCount, totalStudents };
      })
    );

    return sendSuccess(res, 200, "Assessments fetched", { assessments: results });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/faculty/assessments
// Body: { subjectId, batchId, name, type, totalMarks, weightage, date }
// This is the missing piece that made the whole Assessments/Grading
// feature structurally unusable: getMyAssessments/submitMarks were
// always real and correctly built, but nothing anywhere could create an
// Assessment document in the first place — a faculty member would see
// "No assessments yet" forever, regardless of real classroom activity.
const createAssessment = async (req, res) => {
  try {
    const { subjectId, batchId, name, type, totalMarks, weightage, date } = req.body;
    if (!subjectId || !batchId || !name?.trim() || !date) {
      return sendError(res, 400, "subjectId, batchId, name, and date are required.");
    }

    const isAssigned = await SubjectAssignment.exists({
      facultyId: req.user._id.toString(),
      subjectId,
      batchId,
    });
    if (!isAssigned) return sendError(res, 403, "You are not assigned to this subject/batch.");

    const assessment = await Assessment.create({
      subjectId,
      batchId,
      name: name.trim(),
      type: type || "Quiz",
      totalMarks: totalMarks || 100,
      weightage: weightage || 0,
      date,
      createdBy: req.user._id.toString(),
    });

    return sendSuccess(res, 201, "Assessment created", { assessment: { ...toId(assessment), submittedCount: 0, totalStudents: await Student.countDocuments({ batchId }) } });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const submitMarks = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) return sendError(res, 404, "Assessment not found.");

    const isAssigned = await SubjectAssignment.exists({
      facultyId: req.user._id.toString(),
      subjectId: assessment.subjectId,
    });
    if (!isAssigned) {
      return sendError(res, 403, "You are not assigned to this subject.");
    }

    const { marks } = req.body;
    if (!Array.isArray(marks) || marks.length === 0) {
      return sendError(res, 400, "marks must be a non-empty array of { studentId, marksObtained }.");
    }

    // Every studentId must actually be enrolled in this assessment's
    // batch — without this, an assigned faculty member could submit
    // marks for any student anywhere in the database by id, not just
    // their own class.
    const requestedStudentIds = [...new Set(marks.map((m) => m.studentId).filter(Boolean))];
    const enrolledCount = await Student.countDocuments({ _id: { $in: requestedStudentIds }, batchId: assessment.batchId });
    if (enrolledCount !== requestedStudentIds.length) {
      return sendError(res, 403, "One or more students are not enrolled in this assessment's batch.");
    }

    const today = new Date().toISOString().split("T")[0];
    const results = await Promise.all(
      marks.map(({ studentId, marksObtained, feedback }) => {
        if (!studentId || marksObtained === undefined) return null;
        if (marksObtained < 0 || marksObtained > assessment.totalMarks) {
          throw new Error(`marksObtained for student ${studentId} must be between 0 and ${assessment.totalMarks}.`);
        }
        return AssessmentMark.findOneAndUpdate(
          { assessmentId: req.params.id, studentId },
          { marksObtained, feedback, submittedDate: today },
          { upsert: true, new: true }
        );
      })
    );

    const gradedStudentIds = results.filter(Boolean).map((r) => r.studentId);
    const students = await Student.find({ _id: { $in: gradedStudentIds } });
    await notifyMany(
      students.map((s) => ({ userId: s._id.toString(), userRole: "student" })),
      {
        type: "marks.published",
        title: `Marks published: ${assessment.name}`,
        body: `Your marks for "${assessment.name}" are now available.`,
        link: "tests",
      }
    );

    return sendSuccess(res, 200, "Marks submitted", { marks: results.filter(Boolean).map(toId) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const getAttendance = async (req, res) => {
  try {
    const { batchId, date } = req.query;
    if (!batchId || !date) return sendError(res, 400, "batchId and date are required.");

    const isAssigned = await SubjectAssignment.exists({ facultyId: req.user._id.toString(), batchId });
    if (!isAssigned) return sendError(res, 403, "You are not assigned to this batch.");

    const students = await Student.find({ batchId }).select("-password");
    const records = await AttendanceRecord.find({ batchId, date });
    const recordByStudent = new Map(records.map((r) => [r.studentId, r]));

    const result = students.map((s) => ({
      studentId: s._id.toString(),
      name: s.name,
      rollNo: s.rollNo,
      status: recordByStudent.get(s._id.toString())?.status || null,
    }));

    return sendSuccess(res, 200, "Attendance fetched", { students: result });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const markAttendance = async (req, res) => {
  try {
    const { batchId, subjectId, date, records } = req.body;
    if (!batchId || !subjectId || !date || !Array.isArray(records)) {
      return sendError(res, 400, "batchId, subjectId, date, and records[] are required.");
    }

    const isAssigned = await SubjectAssignment.exists({
      facultyId: req.user._id.toString(),
      batchId,
      subjectId,
    });
    if (!isAssigned) return sendError(res, 403, "You are not assigned to this subject/batch.");

    const requestedStudentIds = [...new Set(records.map((r) => r.studentId).filter(Boolean))];
    const enrolledCount = await Student.countDocuments({ _id: { $in: requestedStudentIds }, batchId });
    if (enrolledCount !== requestedStudentIds.length) {
      return sendError(res, 403, "One or more students are not enrolled in this batch.");
    }

    await Promise.all(
      records.map(({ studentId, status }) =>
        AttendanceRecord.findOneAndUpdate(
          { studentId, subjectId, batchId, date },
          { status, markedById: req.user._id.toString() },
          { upsert: true }
        )
      )
    );

    return sendSuccess(res, 200, "Attendance marked");
  } catch (err) {
    return sendError(res, 500, err.message);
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

    const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const attendanceInsights = [];
    for (const batchId of batchIds) {
      const records = await AttendanceRecord.find({ batchId, date: { $gte: fourteenDaysAgo } });
      if (records.length === 0) continue;
      const presentCount = records.filter((r) => r.status === "Present").length;
      const rate = Math.round((presentCount / records.length) * 100);
      if (rate < 75) {
        attendanceInsights.push({
          type: "low-attendance",
          batchName: batchById.get(batchId)?.name || "Unknown batch",
          attendanceRate: rate,
          severity: rate < 60 ? "high" : "medium",
        });
      }
    }

    return sendSuccess(res, 200, "Insights fetched", { weakTopicInsights, attendanceInsights });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const generateContent = async (req, res) => {
  try {
    if (!process.env.ANTHROPIC_API_KEY) {
      return sendError(res, 503, "AI generation isn't configured yet — ask your admin to add an Anthropic API key.");
    }

    const { type, subjectName, topic, notes } = req.body;
    if (!type || !subjectName || !topic) {
      return sendError(res, 400, "type, subjectName, and topic are required.");
    }

    const typeInstructions = {
      dpp: "a Daily Practice Problem (DPP) set with 10 numbered problems of increasing difficulty, each followed by its final answer only (no full solutions)",
      "chapter-test": "a 15-question chapter test outline with question types and approximate difficulty/marks distribution — not full questions, just a structured test blueprint",
      "revision-plan": "a 5-day revision plan with specific sub-topics and practice focus for each day",
      "lesson-plan": "a single-class lesson plan with learning objectives, a suggested time breakdown, and 2-3 in-class activities",
    };

    const instruction = typeInstructions[type];
    if (!instruction) return sendError(res, 400, "Invalid type.");

    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 1500,
      messages: [
        {
          role: "user",
          content: `You are helping a teacher prepare classroom material. Subject: ${subjectName}. Topic: ${topic}. ${notes ? `Additional notes from the teacher: ${notes}.` : ""}\n\nGenerate ${instruction}. Keep it concise and directly usable — no preamble, just the content.`,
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
    return sendError(res, 500, err.message || "AI generation failed.");
  }
};

module.exports = {
  getMySubjects,
  getMyStudents,
  getMyAssessments,
  createAssessment,
  submitMarks,
  getAttendance,
  markAttendance,
  getInsights,
  generateContent,
};
