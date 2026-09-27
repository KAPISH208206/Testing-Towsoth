const Institution = require("../models/Institution");
const Stream = require("../models/Stream");
const Batch = require("../models/Batch");
const AdminSubject = require("../models/AdminSubject"); // maps to "Subject" entity in admin frontend
const Student = require("../models/Student");
const Faculty = require("../models/Faculty");
const Staff = require("../models/Staff");
const SubjectAssignment = require("../models/SubjectAssignment");
const AttendanceRecord = require("../models/AttendanceRecord");
const Assessment = require("../models/Assessment");
const AssessmentMark = require("../models/AssessmentMark");
const { Project, ResearchPaper, Patent, InnovationParticipation } = require("../models/ResearchModels");
const { FacultyRating, StaffPerformance } = require("../models/EvaluationModels");
const { TimeSlot, TimetableEntry } = require("../models/TimetableModels");
const AuditLog = require("../models/AuditLog");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const { institutionFilter } = require("../utils/institutionScope");

/**
 * Admin Data Controller — READ ONLY
 *
 * Feeds the admin frontend's DataContext, which today only has
 * get/lookup functions (no create/update/delete UI exists yet).
 * Each endpoint returns the full collection; DataContext is expected
 * to filter/derive client-side exactly as it does with mock data today.
 *
 * IMPORTANT: every document's Mongo `_id` is mapped to `id` (string)
 * so it matches the `id: string` shape the frontend's entities.ts expects.
 */

const toId = (doc) => {
  const obj = doc.toObject ? doc.toObject() : doc;
  obj.id = obj._id.toString();
  delete obj._id;
  delete obj.__v;
  // Student/Faculty accounts store isActive; the admin UI reads status.
  if (typeof obj.isActive === "boolean" && obj.status === undefined) obj.status = obj.isActive && !obj.platformSuspended ? "Active" : "Inactive";
  delete obj.platformSuspended; // platform-side state is never shown to institutions
  return obj;
};

// Generic "get all" — used for every institution-scoped collection below
const getAll = (Model, label) => async (req, res) => {
  try {
    const docs = await Model.find(institutionFilter(req));
    return sendSuccess(res, 200, `${label} retrieved`, { [label]: docs.map(toId) });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// AttendanceRecord has no institutionId of its own (it's keyed by
// batchId/date/studentId), so it's scoped by first resolving which
// batches belong to this institution, then filtering attendance to those
// — same effective boundary, one extra query.
const getAttendanceRecords = async (req, res) => {
  try {
    let filter = {};
    if (req.userRole !== "super_admin") {
      const batchIds = await Batch.find(institutionFilter(req)).distinct("_id");
      filter = { batchId: { $in: batchIds.map((id) => id.toString()) } };
    }
    const docs = await AttendanceRecord.find(filter);
    return sendSuccess(res, 200, "attendanceRecords retrieved", { attendanceRecords: docs.map(toId) });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// Collections without their own institutionId are scoped through the
// records they hang off: assessments via the institution's batches, marks
// via those assessments, research records via the institution's students.
// This covers existing documents without any data migration.
const scopedBy = (resolveFilter, Model, label) => async (req, res) => {
  try {
    const filter = req.userRole === "super_admin" ? {} : await resolveFilter(req);
    const docs = await Model.find(filter);
    return sendSuccess(res, 200, `${label} retrieved`, { [label]: docs.map(toId) });
  } catch (err) {
    return sendServerError(res, err);
  }
};
const institutionBatchIds = async (req) => (await Batch.find(institutionFilter(req)).distinct("_id")).map(String);
const institutionStudentIds = async (req) => (await Student.find(institutionFilter(req)).distinct("_id")).map(String);
const institutionAssessmentIds = async (req) =>
  (await Assessment.find({ batchId: { $in: await institutionBatchIds(req) } }).distinct("_id")).map(String);
const byBatch = async (req) => ({ batchId: { $in: await institutionBatchIds(req) } });
const byAssessment = async (req) => ({ assessmentId: { $in: await institutionAssessmentIds(req) } });
const byStudent = async (req) => ({ studentId: { $in: await institutionStudentIds(req) } });

// ── Institution (singular, not an array) ────────────────────
const INSTITUTION_PROFILE_FIELDS = [
  "id", "name", "tagline", "establishedYear", "type", "address", "website", "email", "phone", "logo",
  "branding", "country", "timezone", "academicSession", "plan", "featuresEnabled", "status", "autoStructureEnabled",
];

const getInstitution = async (req, res) => {
  try {
    if (!req.user?.institutionId) {
      // An admin not bound to any institution (the legacy bootstrap
      // account) gets a minimal profile of their own — never another
      // tenant's institution record.
      return sendSuccess(res, 200, "Institution retrieved", {
        institution: { id: null, name: req.user?.institutionName || "Towsoth Edu", type: "Other", status: "active", branding: {} },
      });
    }
    const institution = await Institution.findById(req.user.institutionId);
    if (!institution) return sendError(res, 404, "Institution profile not set up yet.");
    // Only the institution's own profile — never the platform-side audit
    // trail (who at the platform changed it, and when).
    const obj = toId(institution);
    const profile = {};
    for (const key of INSTITUTION_PROFILE_FIELDS) if (obj[key] !== undefined) profile[key] = obj[key];
    return sendSuccess(res, 200, "Institution retrieved", { institution: profile });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// GET /api/admin/data/recent-activity
// Real replacement for the Dashboard's old "Recent Activity" widget,
// which only showed local client-side UI-preference-change events
// (mode switches, widget-visibility resets) — never anything an admin,
// faculty member, or student actually DID. Institution-scoped (an admin
// only sees their own institution's activity; super_admin sees the
// platform-wide feed, same as the Activity Log section).
const getRecentActivity = async (req, res) => {
  try {
    const { limit = 20 } = req.query;
    // Institution admins see their own institution's activity only — never
    // Super Admin actions (which are platform-level and carry no
    // institutionId). An admin not bound to an institution sees only
    // their own actions.
    const filter = req.userRole === "super_admin"
      ? {}
      : req.user?.institutionId
        ? { institutionId: String(req.user.institutionId), actorRole: { $ne: "super_admin" } }
        : { actorId: String(req.user?._id), actorRole: { $ne: "super_admin" } };
    const docs = await AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(parseInt(limit, 10) || 20, 100));

    const activity = docs.map((d) => ({
      id: d._id,
      timestamp: d.createdAt,
      user: d.actorName,
      role: d.actorRole,
      action: d.action,
      resource: d.resourceId ? `${d.resource} #${d.resourceId}` : d.resource,
      details: d.details,
      status: d.status,
    }));

    return sendSuccess(res, 200, "Recent activity retrieved", { activity });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = {
  getInstitution,
  getRecentActivity,
  getStreams: getAll(Stream, "streams"),
  getBatches: getAll(Batch, "batches"),
  getSubjects: getAll(AdminSubject, "subjects"),
  getStudents: getAll(Student, "students"),
  getFaculty: getAll(Faculty, "faculty"),
  getStaff: getAll(Staff, "staff"),
  getSubjectAssignments: getAll(SubjectAssignment, "subjectAssignments"),
  getAttendanceRecords,
  getAssessments: scopedBy(byBatch, Assessment, "assessments"),
  getAssessmentMarks: scopedBy(byAssessment, AssessmentMark, "assessmentMarks"),
  getProjects: scopedBy(byStudent, Project, "projects"),
  getResearchPapers: scopedBy(byStudent, ResearchPaper, "researchPapers"),
  getPatents: scopedBy(byStudent, Patent, "patents"),
  getInnovationParticipations: scopedBy(byStudent, InnovationParticipation, "innovationParticipations"),
  // These four carry their own institutionId.
  getFacultyRatings: getAll(FacultyRating, "facultyRatings"),
  getStaffPerformanceRecords: getAll(StaffPerformance, "staffPerformanceRecords"),
  getTimeSlots: getAll(TimeSlot, "timeSlots"),
  getTimetableEntries: getAll(TimetableEntry, "timetableEntries"),
};
