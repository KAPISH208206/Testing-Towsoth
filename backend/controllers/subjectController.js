const Subject = require("../models/Subject");
const AdminSubject = require("../models/AdminSubject");
const Task = require("../models/Task");
const TestResult = require("../models/TestResult");
const WeakTopic = require("../models/WeakTopic");
const StudentTopicProgress = require("../models/StudentTopicProgress");
const Student = require("../models/Student");
const SubjectAssignment = require("../models/SubjectAssignment");
const Faculty = require("../models/Faculty");
const { FacultyRating } = require("../models/EvaluationModels");
const { sendSuccess, sendError } = require("../utils/apiResponse");

// GET /api/subjects
const getSubjects = async (req, res) => {
  try {
    let subjects = await Subject.find({ studentId: req.user._id }).sort({ name: 1 });

    if (subjects.length === 0) {
      // Nothing in the codebase ever creates a Subject doc up front — the
      // test-submission flow only updates one if it already exists. First
      // real visit to this page for any given student, seed one per real
      // enrolled subject (their batch's subjects, plus stream-wide ones)
      // so mastery/learningLoop start at a real zero instead of the page
      // being permanently empty until a test happens to reference a name
      // that was never seeded either.
      const enrolledSubjects = await AdminSubject.find({
        $or: [{ batchId: req.user.batchId }, { batchId: null, streamId: req.user.streamId }],
      });

      if (enrolledSubjects.length > 0) {
        const seedDocs = enrolledSubjects.map((s) => ({
          studentId: req.user._id,
          name: s.name,
        }));
        try {
          subjects = await Subject.insertMany(seedDocs, { ordered: false });
        } catch {
          // Duplicate-key races (two tabs loading this for the first time
          // at once) are fine — just re-read whatever ended up there.
          subjects = await Subject.find({ studentId: req.user._id }).sort({ name: 1 });
        }
      }
    }

    return sendSuccess(res, 200, "Subjects fetched", { subjects });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/subjects/:id
const getSubjectById = async (req, res) => {
  try {
    const subject = await Subject.findOne({
      _id: req.params.id,
      studentId: req.user._id,
    });

    if (!subject) return sendError(res, 404, "Subject not found.");

    return sendSuccess(res, 200, "Subject fetched", { subject });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// PUT /api/subjects/:id/learning-loop
// Update watched/practiced/revised/tested counts
const updateLearningLoop = async (req, res) => {
  try {
    const { watched, practiced, revised, tested } = req.body;

    const subject = await Subject.findOne({
      _id: req.params.id,
      studentId: req.user._id,
    });

    if (!subject) return sendError(res, 404, "Subject not found.");

    if (watched) subject.learningLoop.watched = { ...subject.learningLoop.watched, ...watched };
    if (practiced) subject.learningLoop.practiced = { ...subject.learningLoop.practiced, ...practiced };
    if (revised) subject.learningLoop.revised = { ...subject.learningLoop.revised, ...revised };
    if (tested) subject.learningLoop.tested = { ...subject.learningLoop.tested, ...tested };

    subject.lastStudied = new Date();
    await subject.save();

    return sendSuccess(res, 200, "Learning loop updated", { subject });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// PUT /api/subjects/:id/mastery
// Called after test submission to update mastery + trend
const updateMastery = async (req, res) => {
  try {
    const { mastery, trend, weakClusters } = req.body;

    const subject = await Subject.findOne({
      _id: req.params.id,
      studentId: req.user._id,
    });

    if (!subject) return sendError(res, 404, "Subject not found.");

    if (mastery !== undefined) subject.mastery = mastery;
    if (trend !== undefined) subject.trend = trend;
    if (weakClusters !== undefined) subject.weakClusters = weakClusters;

    await subject.save();

    return sendSuccess(res, 200, "Subject mastery updated", { subject });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/student/subjects/summary
// Real replacement for the frontend's old hardcoded "student data" strip
// (recentAccuracy / studyStreak / weakTopicsCount / upcomingTests /
// completedToday) — every field derived from real, already-existing
// collections (TestResult, WeakTopic, Task, StudentTopicProgress), none
// of it fabricated.
const getMySummary = async (req, res) => {
  try {
    const studentId = req.user._id;
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayStr = startOfToday.toISOString().split("T")[0];
    const sixtyDaysAgo = new Date(startOfToday);
    sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);

    const [recentResults, weakTopicsCount, upcomingTestsCount, completedTodayCount, taskDates, testDates, progressDates] =
      await Promise.all([
        TestResult.find({ studentId }).sort({ takenAt: -1 }).limit(10).select("score"),
        WeakTopic.countDocuments({ studentId, isResolved: false }),
        Task.countDocuments({ studentId, type: "test", status: { $ne: "completed" }, dueDate: { $gte: todayStr } }),
        Task.countDocuments({ studentId, status: "completed", completedAt: { $gte: startOfToday } }),
        Task.find({ studentId, completedAt: { $gte: sixtyDaysAgo } }).select("completedAt"),
        TestResult.find({ studentId, takenAt: { $gte: sixtyDaysAgo } }).select("takenAt"),
        StudentTopicProgress.find({ studentId, updatedAt: { $gte: sixtyDaysAgo } }).select("updatedAt"),
      ]);

    const recentAccuracy = recentResults.length
      ? Math.round(recentResults.reduce((sum, r) => sum + r.score, 0) / recentResults.length)
      : 0;

    // Streak = consecutive calendar days with any real activity (a
    // completed task, a test taken, or topic progress touched), walking
    // backward from today. A day with nothing yet doesn't break a streak
    // that's still active from previous days — today just hasn't
    // happened yet, it isn't a gap.
    const dateKey = (d) => new Date(d).toISOString().split("T")[0];
    const activeDays = new Set([
      ...taskDates.map((t) => dateKey(t.completedAt)),
      ...testDates.map((t) => dateKey(t.takenAt)),
      ...progressDates.map((p) => dateKey(p.updatedAt)),
    ]);
    let studyStreak = 0;
    const cursor = new Date(startOfToday);
    if (!activeDays.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
    while (activeDays.has(dateKey(cursor))) {
      studyStreak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    return sendSuccess(res, 200, "Summary fetched", {
      recentAccuracy,
      studyStreak,
      weakTopicsCount,
      upcomingTests: upcomingTestsCount,
      completedToday: completedTodayCount,
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/student/subjects/my-faculty
// Real list of faculty actually teaching this student's batch — powers
// the "message a teacher" compose target list on the Student side of
// messaging (Faculty could always message students; Student had no
// equivalent way to know who to message).
const getMyFaculty = async (req, res) => {
  try {
    const student = await Student.findById(req.user._id).select("batchId");
    if (!student?.batchId) return sendSuccess(res, 200, "Faculty fetched", { faculty: [] });

    const assignments = await SubjectAssignment.find({ batchId: student.batchId });
    if (assignments.length === 0) return sendSuccess(res, 200, "Faculty fetched", { faculty: [] });

    const facultyIds = [...new Set(assignments.map((a) => a.facultyId))];
    const subjectIds = [...new Set(assignments.map((a) => a.subjectId))];

    const [facultyDocs, subjectDocs] = await Promise.all([
      Faculty.find({ _id: { $in: facultyIds } }).select("name"),
      AdminSubject.find({ _id: { $in: subjectIds } }).select("name"),
    ]);

    const subjectNameById = new Map(subjectDocs.map((s) => [s._id.toString(), s.name]));
    const faculty = facultyDocs.map((f) => ({
      id: f._id.toString(),
      name: f.name,
      subjects: assignments
        .filter((a) => a.facultyId === f._id.toString())
        .map((a) => subjectNameById.get(a.subjectId))
        .filter(Boolean),
      // Real subjectId alongside each name — needed to submit a rating
      // tied to a specific subject (kept as a separate field so the
      // existing `subjects: string[]` shape MessagesPage.tsx already
      // consumes doesn't change).
      subjectAssignments: assignments
        .filter((a) => a.facultyId === f._id.toString())
        .map((a) => ({ subjectId: a.subjectId, subjectName: subjectNameById.get(a.subjectId) || "Unknown" })),
    }));

    return sendSuccess(res, 200, "Faculty fetched", { faculty });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};


// Academic year auto-computed server-side (April–March cycle) rather
// than asking the student to type a format-prone string.
const currentAcademicYear = () => {
  const now = new Date();
  const y = now.getFullYear();
  return now.getMonth() >= 3 ? `${y}-${(y + 1).toString().slice(-2)}` : `${y - 1}-${y.toString().slice(-2)}`;
};

// POST /api/student/subjects/faculty-ratings
// Body: { facultyId, subjectId, teachingEffectiveness, knowledgeLevel, communication, supportiveness, comments }
const submitFacultyRating = async (req, res) => {
  try {
    const { facultyId, subjectId, teachingEffectiveness, knowledgeLevel, communication, supportiveness, comments } = req.body;
    const dims = [teachingEffectiveness, knowledgeLevel, communication, supportiveness];
    if (!facultyId || !subjectId || dims.some((d) => typeof d !== "number" || d < 1 || d > 5)) {
      return sendError(res, 400, "facultyId, subjectId, and all four ratings (1-5) are required.");
    }

    const student = await Student.findById(req.user._id).select("batchId institutionId");
    const isRealLink = await SubjectAssignment.exists({ facultyId, subjectId, batchId: student.batchId });
    if (!isRealLink) return sendError(res, 403, "This faculty member doesn't teach you this subject.");

    const overallRating = Math.round((dims.reduce((sum, d) => sum + d, 0) / dims.length) * 10) / 10;
    const academicYear = currentAcademicYear();

    // One rating per student+faculty+subject+year — upsert so a student
    // can revise their own rating rather than being blocked outright.
    await FacultyRating.findOneAndUpdate(
      { facultyId, studentId: req.user._id.toString(), subjectId, academicYear },
      {
        facultyId, studentId: req.user._id.toString(), subjectId, academicYear,
        institutionId: student.institutionId ?? null,
        teachingEffectiveness, knowledgeLevel, communication, supportiveness, overallRating,
        comments: comments?.trim() || "",
        submittedDate: new Date().toISOString().split("T")[0],
      },
      { upsert: true, new: true }
    );

    return sendSuccess(res, 200, "Rating submitted", { overallRating });
  } catch (err) {
    return sendError(res, 500, err.message);
  }  
};
module.exports = { getSubjects, getSubjectById, updateLearningLoop, updateMastery, getMySummary, getMyFaculty, submitFacultyRating };
