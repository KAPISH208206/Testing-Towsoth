const Subject = require("../models/Subject");
const TestResult = require("../models/TestResult");
const WeakTopic = require("../models/WeakTopic");
const FixPlan = require("../models/FixPlan");
const Task = require("../models/Task");
const DailyPoints = require("../models/DailyPoints");
const Analytics = require("../models/Analytics");
const RevisionItem = require("../models/RevisionItem");
const StudentTopicProgress = require("../models/StudentTopicProgress");
const Leaderboard = require("../models/Leaderboard");
const CircleMembership = require("../models/CircleMembership");
const StudyCircle = require("../models/StudyCircle");
const StrategyPost = require("../models/StrategyPost");
const AttendanceRecord = require("../models/AttendanceRecord");
const AssessmentMark = require("../models/AssessmentMark");
const Notification = require("../models/Notification");
const { FacultyRating } = require("../models/EvaluationModels");
const { revokeAllSessions } = require("./session");

// Removes every record that belongs only to a deleted student, so no
// orphaned grades, attendance, sessions, or personal study data remain.
// Community Q&A (doubts/answers) and messages sent to others are kept —
// they are part of other people's conversations.
const cascadeDeleteStudent = async (studentObjectId) => {
  const id = studentObjectId;
  const idStr = String(studentObjectId);

  const membership = await CircleMembership.findOneAndDelete({ studentId: id });
  if (membership) await StudyCircle.updateOne({ _id: membership.circleId, memberCount: { $gt: 0 } }, { $inc: { memberCount: -1 } });

  await Promise.all([
    Subject.deleteMany({ studentId: id }),
    TestResult.deleteMany({ studentId: id }),
    WeakTopic.deleteMany({ studentId: id }),
    FixPlan.deleteMany({ studentId: id }),
    Task.deleteMany({ studentId: id }),
    DailyPoints.deleteMany({ studentId: id }),
    Analytics.deleteMany({ studentId: id }),
    RevisionItem.deleteMany({ studentId: id }),
    StudentTopicProgress.deleteMany({ studentId: id }),
    Leaderboard.deleteMany({ studentId: id }),
    StrategyPost.deleteMany({ authorId: id }),
    AttendanceRecord.deleteMany({ studentId: idStr }),
    AssessmentMark.deleteMany({ studentId: idStr }),
    FacultyRating.deleteMany({ studentId: idStr }),
    Notification.deleteMany({ userId: idStr, userRole: "student" }),
    revokeAllSessions(id, "student"),
  ]);
};

module.exports = { cascadeDeleteStudent };
