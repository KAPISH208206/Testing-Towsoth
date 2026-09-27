const Notification = require("../models/Notification");
const Student = require("../models/Student");

// Which student notification switch (Settings → Notifications) controls each
// notification type. Types not listed here always go through.
const STUDENT_PREFERENCE_FOR_TYPE = {
  "assessment.created": "assessments",
  "marks.published": "marks",
  "attendance.low": "attendance",
  "message.received": "messages",
};
// Focus Mode keeps only what a student must not miss.
const FOCUS_MODE_ALLOWED = new Set(["assessments", "attendance"]);

/** True if this student wants this kind of notification right now. */
const studentAccepts = (student, type) => {
  const key = STUDENT_PREFERENCE_FOR_TYPE[type];
  if (!key || !student) return true;
  if (student.focusModeEnabled && !FOCUS_MODE_ALLOWED.has(key)) return false;
  return student.preferences?.notifications?.[key] !== false;
};

const create = async ({ userId, userRole, type, title, body, link }) => {
  try {
    await Notification.create({ userId: String(userId), userRole, type, title, body, link });
  } catch (err) {
    console.error("[notify] failed to create notification:", err.message);
  }
};

/**
 * notify — the single entry point every part of the backend uses to create
 * a notification. Respects a student's own notification switches and Focus
 * Mode. Never throws — a failed notification write should never block the
 * real action that triggered it.
 */
async function notify({ userId, userRole, type, title, body = "", link = null }) {
  try {
    if (userRole === "student" && STUDENT_PREFERENCE_FOR_TYPE[type]) {
      const student = await Student.findById(userId).select("preferences.notifications focusModeEnabled").lean();
      if (!studentAccepts(student, type)) return;
    }
  } catch (err) {
    console.error("[notify] couldn't read notification preferences:", err.message);
  }
  await create({ userId, userRole, type, title, body, link });
}

/** Same as notify(), but for many recipients at once (one preferences lookup). */
async function notifyMany(recipients, { type, title, body = "", link = null }) {
  let accepted = recipients;
  try {
    const studentIds = recipients.filter((r) => r.userRole === "student").map((r) => String(r.userId));
    if (studentIds.length && STUDENT_PREFERENCE_FOR_TYPE[type]) {
      const students = await Student.find({ _id: { $in: studentIds } }).select("preferences.notifications focusModeEnabled").lean();
      const byId = new Map(students.map((s) => [String(s._id), s]));
      accepted = recipients.filter((r) => r.userRole !== "student" || studentAccepts(byId.get(String(r.userId)), type));
    }
  } catch (err) {
    console.error("[notify] couldn't read notification preferences:", err.message);
  }
  await Promise.all(accepted.map((r) => create({ userId: r.userId, userRole: r.userRole, type, title, body, link })));
}

module.exports = { notify, notifyMany, STUDENT_PREFERENCE_FOR_TYPE };
