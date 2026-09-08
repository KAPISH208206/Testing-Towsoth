const StudyCircle = require("../models/StudyCircle");
const CircleMembership = require("../models/CircleMembership");
const Subject = require("../models/Subject");
const Task = require("../models/Task");
const TestResult = require("../models/TestResult");
const StudentTopicProgress = require("../models/StudentTopicProgress");
const { sendSuccess, sendError } = require("../utils/apiResponse");
const { institutionFilter, withInstitution } = require("../utils/institutionScope");

const toId = (doc) => {
  const obj = doc.toObject ? doc.toObject() : doc;
  obj.id = obj._id.toString();
  delete obj._id;
  delete obj.__v;
  return obj;
};

// GET /api/student/circles
// Real replacement for CommunityPage.tsx's hardcoded studyCircles array.
// currentFocus is genuinely derived from the circle's own members' real
// weak-topic data (Subject.weakClusters, matched on subject name) —
// changes as membership and real performance change, not authored copy.
// "Active This Week" replaces the old fabricated "avg study hours" (no
// per-day study-duration tracking exists anywhere in this app) with a
// real, honestly-computable signal instead.
const getCircles = async (req, res) => {
  try {
    const circles = await StudyCircle.find(institutionFilter(req)).sort({ lastActivityAt: -1 });
    if (circles.length === 0) return sendSuccess(res, 200, "Circles fetched", { circles: [] });

    const circleIds = circles.map((c) => c._id);
    const allMemberships = await CircleMembership.find({ circleId: { $in: circleIds } });

    const membersByCircle = new Map();
    for (const m of allMemberships) {
      const key = m.circleId.toString();
      if (!membersByCircle.has(key)) membersByCircle.set(key, []);
      membersByCircle.get(key).push(m.studentId);
    }

    const myMembership = await CircleMembership.findOne({ studentId: req.user._id });
    const myCircleId = myMembership ? myMembership.circleId.toString() : null;

    const allMemberIds = allMemberships.map((m) => m.studentId);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [subjectsForFocus, recentProgress, recentTasks, recentTests] = await Promise.all([
      Subject.find({ studentId: { $in: allMemberIds } }).select("studentId name weakClusters"),
      StudentTopicProgress.find({ studentId: { $in: allMemberIds }, updatedAt: { $gte: sevenDaysAgo } }).select("studentId"),
      Task.find({ studentId: { $in: allMemberIds }, completedAt: { $gte: sevenDaysAgo } }).select("studentId"),
      TestResult.find({ studentId: { $in: allMemberIds }, takenAt: { $gte: sevenDaysAgo } }).select("studentId"),
    ]);

    const activeStudentIds = new Set([
      ...recentProgress.map((p) => p.studentId.toString()),
      ...recentTasks.map((t) => t.studentId.toString()),
      ...recentTests.map((t) => t.studentId.toString()),
    ]);

    const shaped = circles.map((c) => {
      const memberIds = (membersByCircle.get(c._id.toString()) || []).map((id) => id.toString());
      const activeThisWeek = memberIds.filter((id) => activeStudentIds.has(id)).length;

      const focusClusters = subjectsForFocus
        .filter((s) => memberIds.includes(s.studentId.toString()) && s.name.toLowerCase().includes(c.subject.toLowerCase()))
        .flatMap((s) => s.weakClusters);
      const currentFocus = [...new Set(focusClusters)].slice(0, 3);

      const obj = toId(c);
      obj.memberCount = memberIds.length;
      obj.activeMembersThisWeek = activeThisWeek;
      obj.currentFocus = currentFocus;
      obj.isJoined = myCircleId === c._id.toString();
      return obj;
    });

    return sendSuccess(res, 200, "Circles fetched", { circles: shaped, myCircleId });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/student/circles
// Body: { name, exam, subject, phase }
const createCircle = async (req, res) => {
  try {
    const { name, exam, subject, phase } = req.body;
    if (!name?.trim() || !exam?.trim() || !subject?.trim() || !phase?.trim()) {
      return sendError(res, 400, "name, exam, subject, and phase are all required.");
    }

    const circle = await StudyCircle.create(
      withInstitution({ name: name.trim(), exam: exam.trim(), subject: subject.trim(), phase: phase.trim(), createdBy: req.user._id }, req)
    );

    return sendSuccess(res, 201, "Circle created", { circle: toId(circle) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/student/circles/:id/join
const joinCircle = async (req, res) => {
  try {
    const circle = await StudyCircle.findById(req.params.id);
    if (!circle) return sendError(res, 404, "Circle not found.");
    if (circle.institutionId !== (req.user.institutionId ?? null)) {
      return sendError(res, 403, "This circle isn't in your institution.");
    }

    const existing = await CircleMembership.findOne({ studentId: req.user._id });
    if (existing) {
      if (existing.circleId.toString() === circle._id.toString()) {
        return sendError(res, 400, "You're already in this circle.");
      }
      return sendError(res, 409, "You're already in another circle. Leave it first to join a different one.");
    }

    const memberCount = await CircleMembership.countDocuments({ circleId: circle._id });
    if (memberCount >= circle.capacity) return sendError(res, 409, "This circle is full.");

    await CircleMembership.create({ circleId: circle._id, studentId: req.user._id, studentName: req.user.name });
    circle.memberCount = memberCount + 1;
    circle.lastActivityAt = new Date();
    await circle.save();

    return sendSuccess(res, 200, "Joined circle");
  } catch (err) {
    if (err.code === 11000) return sendError(res, 409, "You're already in another circle. Leave it first to join a different one.");
    return sendError(res, 500, err.message);
  }
};

// POST /api/student/circles/:id/leave
const leaveCircle = async (req, res) => {
  try {
    const membership = await CircleMembership.findOne({ studentId: req.user._id, circleId: req.params.id });
    if (!membership) return sendError(res, 404, "You're not a member of this circle.");

    await CircleMembership.deleteOne({ _id: membership._id });

    const circle = await StudyCircle.findById(req.params.id);
    if (circle) {
      circle.memberCount = Math.max(0, circle.memberCount - 1);
      circle.lastActivityAt = new Date();
      await circle.save();
    }

    return sendSuccess(res, 200, "Left circle");
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

module.exports = { getCircles, createCircle, joinCircle, leaveCircle };
