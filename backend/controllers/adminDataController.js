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
const { sendSuccess, sendError } = require("../utils/apiResponse");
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
  return obj;
};

// Generic "get all" — used for every institution-scoped collection below
const getAll = (Model, label) => async (req, res) => {
  try {
    const docs = await Model.find(institutionFilter(req));
    return sendSuccess(res, 200, `${label} retrieved`, { [label]: docs.map(toId) });
  } catch (err) {
    return sendError(res, 500, err.message);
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
    return sendError(res, 500, err.message);
  }
};

// ── Institution (singular, not an array) ────────────────────
const getInstitution = async (req, res) => {
  try {
    const institution = req.user?.institutionId
      ? await Institution.findById(req.user.institutionId)
      : await Institution.findOne();
    if (!institution) return sendError(res, 404, "Institution profile not set up yet.");
    return sendSuccess(res, 200, "Institution retrieved", { institution: toId(institution) });
  } catch (err) {
    return sendError(res, 500, err.message);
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
    const docs = await AuditLog.find(institutionFilter(req))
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
    return sendError(res, 500, err.message);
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
  // NOTE: Assessment/AssessmentMark/Project/ResearchPaper/Patent/
  // InnovationParticipation/FacultyRating/StaffPerformance/TimeSlot/
  // TimetableEntry have no institutionId and no creation flow anywhere
  // in the codebase yet (confirmed empty in practice — grepped for
  // `.create(`/`insertMany` against every one of these models, found
  // none). Left unscoped rather than guessing at a scoping strategy for
  // features that don't exist yet — add institutionId (same pattern as
  // Stream/Batch/Staff above) and a filter here when any of these get a
  // real creation flow built.
  getAssessments: getAll(Assessment, "assessments"),
  getAssessmentMarks: getAll(AssessmentMark, "assessmentMarks"),
  getProjects: getAll(Project, "projects"),
  getResearchPapers: getAll(ResearchPaper, "researchPapers"),
  getPatents: getAll(Patent, "patents"),
  getInnovationParticipations: getAll(InnovationParticipation, "innovationParticipations"),
  getFacultyRatings: getAll(FacultyRating, "facultyRatings"),
  getStaffPerformanceRecords: getAll(StaffPerformance, "staffPerformanceRecords"),
  getTimeSlots: getAll(TimeSlot, "timeSlots"),
  getTimetableEntries: getAll(TimetableEntry, "timetableEntries"),
};
