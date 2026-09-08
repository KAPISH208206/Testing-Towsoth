const crypto = require("crypto");
const Stream = require("../models/Stream");
const Batch = require("../models/Batch");
const AdminSubject = require("../models/AdminSubject");
const Student = require("../models/Student");
const Faculty = require("../models/Faculty");
const SubjectAssignment = require("../models/SubjectAssignment");
const Staff = require("../models/Staff");
const { StaffPerformance, FacultyRating } = require("../models/EvaluationModels");
const { TimeSlot, TimetableEntry } = require("../models/TimetableModels");
const { sendSuccess, sendError } = require("../utils/apiResponse");
const { recordAudit } = require("../utils/auditLogger");
const { sendWelcomeEmail } = require("../utils/emailService");
const { notify } = require("../utils/notify");
const { withInstitution, sameInstitution, institutionFilter } = require("../utils/institutionScope");

const toId = (doc) => {
  const obj = doc.toObject ? doc.toObject() : doc;
  obj.id = obj._id.toString();
  delete obj._id;
  delete obj.__v;
  return obj;
};

// ─────────────────────────────────────────────────────────
//  ACADEMIC STRUCTURE — Streams / Batches / Subjects
// ─────────────────────────────────────────────────────────

const createStream = async (req, res) => {
  try {
    const { name, code, programType, duration } = req.body;
    if (!name || !code) return sendError(res, 400, "Stream name and code are required.");

    const stream = await Stream.create(withInstitution({ name, code, programType, duration }, req));

    await recordAudit({ req, action: "stream.created", resource: "Stream", resourceId: stream._id, details: `Created stream "${name}"` });
    return sendSuccess(res, 201, "Stream created", { stream: toId(stream) });
  } catch (err) {
    if (err.code === 11000) return sendError(res, 409, "A stream with this code already exists.");
    return sendError(res, 500, err.message);
  }
};

const updateStream = async (req, res) => {
  try {
    const stream = await Stream.findById(req.params.id);
    if (!stream) return sendError(res, 404, "Stream not found.");
    if (!sameInstitution(stream, req)) return sendError(res, 403, "Not authorized to modify this stream.");

    const { _id, __v, institutionId, ...safeUpdates } = req.body;
    Object.assign(stream, safeUpdates);
    await stream.save();

    await recordAudit({ req, action: "stream.updated", resource: "Stream", resourceId: stream._id, details: `Updated stream "${stream.name}"` });
    return sendSuccess(res, 200, "Stream updated", { stream: toId(stream) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const deleteStream = async (req, res) => {
  try {
    const stream = await Stream.findById(req.params.id);
    if (!stream) return sendError(res, 404, "Stream not found.");
    if (!sameInstitution(stream, req)) return sendError(res, 403, "Not authorized to delete this stream.");

    const inUse = await Batch.countDocuments({ streamId: req.params.id });
    if (inUse > 0) return sendError(res, 409, `Cannot delete: ${inUse} batch(es) still reference this stream.`);

    await Stream.findByIdAndDelete(req.params.id);

    await recordAudit({ req, action: "stream.deleted", resource: "Stream", resourceId: req.params.id, details: `Deleted stream "${stream.name}"` });
    return sendSuccess(res, 200, "Stream deleted");
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const createBatch = async (req, res) => {
  try {
    const { name, streamId, academicYear, startYear, endYear, section, capacity } = req.body;
    if (!name || !streamId) return sendError(res, 400, "Batch name and streamId are required.");

    const stream = await Stream.findById(streamId);
    if (!stream) return sendError(res, 400, "The selected stream does not exist.");
    if (!sameInstitution(stream, req)) return sendError(res, 403, "That stream does not belong to your institution.");

    const batch = await Batch.create(withInstitution({ name, streamId, academicYear, startYear, endYear, section, capacity }, req));

    await recordAudit({ req, action: "batch.created", resource: "Batch", resourceId: batch._id, details: `Created batch "${name}" under stream "${stream.name}"` });
    return sendSuccess(res, 201, "Batch created", { batch: toId(batch) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const updateBatch = async (req, res) => {
  try {
    const batch = await Batch.findById(req.params.id);
    if (!batch) return sendError(res, 404, "Batch not found.");
    if (!sameInstitution(batch, req)) return sendError(res, 403, "Not authorized to modify this batch.");

    const { _id, __v, institutionId, ...safeUpdates } = req.body;
    Object.assign(batch, safeUpdates);
    await batch.save();

    await recordAudit({ req, action: "batch.updated", resource: "Batch", resourceId: batch._id, details: `Updated batch "${batch.name}"` });
    return sendSuccess(res, 200, "Batch updated", { batch: toId(batch) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const deleteBatch = async (req, res) => {
  try {
    const batch = await Batch.findById(req.params.id);
    if (!batch) return sendError(res, 404, "Batch not found.");
    if (!sameInstitution(batch, req)) return sendError(res, 403, "Not authorized to delete this batch.");

    const inUse = await Student.countDocuments({ batchId: req.params.id });
    if (inUse > 0) return sendError(res, 409, `Cannot delete: ${inUse} student(s) are enrolled in this batch.`);

    await Batch.findByIdAndDelete(req.params.id);

    await recordAudit({ req, action: "batch.deleted", resource: "Batch", resourceId: req.params.id, details: `Deleted batch "${batch.name}"` });
    return sendSuccess(res, 200, "Batch deleted");
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const createSubject = async (req, res) => {
  try {
    const { name, code, streamId, batchId, semester, credits, type } = req.body;
    if (!name || !code) return sendError(res, 400, "Subject name and code are required.");

    if (streamId) {
      const stream = await Stream.findById(streamId);
      if (!stream) return sendError(res, 400, "The selected stream does not exist.");
      if (!sameInstitution(stream, req)) return sendError(res, 403, "That stream does not belong to your institution.");
    }
    if (batchId) {
      const batch = await Batch.findById(batchId);
      if (!batch) return sendError(res, 400, "The selected batch does not exist.");
      if (!sameInstitution(batch, req)) return sendError(res, 403, "That batch does not belong to your institution.");
    }

    const subject = await AdminSubject.create(withInstitution({ name, code, streamId, batchId, semester, credits, type }, req));

    await recordAudit({ req, action: "subject.created", resource: "Subject", resourceId: subject._id, details: `Created subject "${name}"` });
    return sendSuccess(res, 201, "Subject created", { subject: toId(subject) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const updateSubject = async (req, res) => {
  try {
    const subject = await AdminSubject.findById(req.params.id);
    if (!subject) return sendError(res, 404, "Subject not found.");
    if (!sameInstitution(subject, req)) return sendError(res, 403, "Not authorized to modify this subject.");

    const { _id, __v, institutionId, ...safeUpdates } = req.body;
    Object.assign(subject, safeUpdates);
    await subject.save();

    await recordAudit({ req, action: "subject.updated", resource: "Subject", resourceId: subject._id, details: `Updated subject "${subject.name}"` });
    return sendSuccess(res, 200, "Subject updated", { subject: toId(subject) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const deleteSubject = async (req, res) => {
  try {
    const subject = await AdminSubject.findById(req.params.id);
    if (!subject) return sendError(res, 404, "Subject not found.");
    if (!sameInstitution(subject, req)) return sendError(res, 403, "Not authorized to delete this subject.");

    const inUse = await SubjectAssignment.countDocuments({ subjectId: req.params.id });
    if (inUse > 0) return sendError(res, 409, `Cannot delete: ${inUse} faculty assignment(s) still reference this subject. Remove those assignments first.`);

    await AdminSubject.findByIdAndDelete(req.params.id);

    await recordAudit({ req, action: "subject.deleted", resource: "Subject", resourceId: req.params.id, details: `Deleted subject "${subject.name}"` });
    return sendSuccess(res, 200, "Subject deleted");
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// ─────────────────────────────────────────────────────────
//  STUDENTS
// ─────────────────────────────────────────────────────────
// Password policy (explicit decision): initial password = the student's
// roll number. Email is required for login; if the admin leaves email
// blank in the form, we auto-generate one from the roll number so the
// account is still usable: "<rollNo>@towsoth.dev" (lowercased, spaces
// stripped). A welcome email is always sent with these credentials.

const createStudent = async (req, res) => {
  try {
    const { name, rollNo, email, phone, streamId, batchId, enrollmentDate } = req.body;

    if (!name || !rollNo) return sendError(res, 400, "Student name and roll number are required.");
    if (!streamId || !batchId) return sendError(res, 400, "Stream and batch are required.");

    const batch = await Batch.findById(batchId);
    if (!batch) return sendError(res, 400, "The selected batch does not exist.");
    if (!sameInstitution(batch, req)) return sendError(res, 403, "That batch does not belong to your institution.");

    const normalizedRollNo = rollNo.trim();
    const finalEmail = (email && email.trim())
      ? email.trim().toLowerCase()
      : `${normalizedRollNo.toLowerCase().replace(/\s+/g, "")}@towsoth.dev`;

    const existingByEmail = await Student.findOne({ email: finalEmail });
    if (existingByEmail) return sendError(res, 409, `A student with email "${finalEmail}" already exists.`);

    const existingByRoll = await Student.findOne({ rollNo: normalizedRollNo, batchId });
    if (existingByRoll) return sendError(res, 409, `Roll number "${normalizedRollNo}" already exists in this batch.`);

    // Explicit policy: initial password = roll number, exactly as given.
    const initialPassword = normalizedRollNo;

    const student = await Student.create({
      name: name.trim(),
      email: finalEmail,
      password: initialPassword,
      rollNo: normalizedRollNo,
      phone: phone || null,
      batchId,
      streamId,
      institutionId: req.user?.institutionId || null,
    });

    await sendWelcomeEmail({
      name: student.name,
      email: student.email,
      password: initialPassword,
      role: "student",
      institutionName: req.user?.institutionName || "Towsoth Edu",
    });

    await recordAudit({
      req,
      action: "student.created",
      resource: "Student",
      resourceId: student._id,
      details: `Created student "${student.name}" (roll ${normalizedRollNo}), welcome email sent to ${student.email}`,
    });

    const result = toId(student);
    delete result.password;
    result.enrollmentDate = enrollmentDate || student.createdAt;

    return sendSuccess(res, 201, "Student created and welcome email sent.", { student: result });
  } catch (err) {
    if (err.code === 11000) {
      const dupField = Object.keys(err.keyPattern || {})[0];
      if (dupField === "rollNo") return sendError(res, 409, `Roll number "${req.body.rollNo}" already exists in this batch.`);
      return sendError(res, 409, "A student with this email already exists.");
    }
    return sendError(res, 500, err.message);
  }
};

// PATCH /api/admin/data/students/:id/risk-flag
// Body: { flagged: boolean }
// Risk level is otherwise fully computed from real GPA/attendance — this
// lets an admin manually flag a student they have real concern about
// beyond what that formula captures (or clear a flag once resolved).
const setStudentRiskFlag = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return sendError(res, 404, "Student not found.");
    if (!sameInstitution(student, req)) return sendError(res, 403, "Not authorized to modify this student.");

    student.manualRiskFlag = !!req.body.flagged;
    await student.save();

    await recordAudit({
      req,
      action: student.manualRiskFlag ? "student.risk_flagged" : "student.risk_flag_removed",
      resource: "Student",
      resourceId: student._id,
      details: `${student.manualRiskFlag ? "Flagged" : "Removed risk flag for"} "${student.name}"`,
    });

    return sendSuccess(res, 200, "Risk flag updated", { manualRiskFlag: student.manualRiskFlag });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/admin/data/students/:id/notify-faculty
// Real notification to every faculty member actually teaching this
// student's batch (derived from real SubjectAssignment data, same
// pattern as Phase 23's student-side "my faculty" lookup).
const notifyFacultyAboutStudent = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return sendError(res, 404, "Student not found.");
    if (!sameInstitution(student, req)) return sendError(res, 403, "Not authorized to act on this student.");

    const assignments = await SubjectAssignment.find({ batchId: student.batchId });
    const facultyIds = [...new Set(assignments.map((a) => a.facultyId))];
    if (facultyIds.length === 0) return sendError(res, 404, "No faculty are currently assigned to this student's batch.");

    await Promise.all(
      facultyIds.map((facultyId) =>
        notify({
          userId: facultyId,
          userRole: "faculty",
          type: "student.risk_alert",
          title: `Performance concern: ${student.name}`,
          body: `${req.user.name} flagged a performance concern for ${student.name} (roll ${student.rollNo}). Please review their recent attendance and assessment results.`,
        })
      )
    );

    await recordAudit({
      req,
      action: "student.faculty_notified",
      resource: "Student",
      resourceId: student._id,
      details: `Notified ${facultyIds.length} faculty member(s) about "${student.name}"`,
    });

    return sendSuccess(res, 200, `Notified ${facultyIds.length} faculty member(s).`);
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const updateStudent = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return sendError(res, 404, "Student not found.");
    if (!sameInstitution(student, req)) return sendError(res, 403, "Not authorized to modify this student.");

    const { password, institutionId, ...safeUpdates } = req.body; // never allow password/institution change through this endpoint
    Object.assign(student, safeUpdates);
    await student.save();

    await recordAudit({ req, action: "student.updated", resource: "Student", resourceId: student._id, details: `Updated student "${student.name}"` });

    const result = toId(student);
    delete result.password;
    return sendSuccess(res, 200, "Student updated", { student: result });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const deleteStudent = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return sendError(res, 404, "Student not found.");
    if (!sameInstitution(student, req)) return sendError(res, 403, "Not authorized to delete this student.");

    await Student.findByIdAndDelete(req.params.id);

    await recordAudit({ req, action: "student.deleted", resource: "Student", resourceId: req.params.id, details: `Deleted student "${student.name}"`, status: "warning" });
    return sendSuccess(res, 200, "Student deleted");
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// ─────────────────────────────────────────────────────────
//  FACULTY
// ─────────────────────────────────────────────────────────
// Password policy: faculty have no roll-number equivalent, so a random
// temporary password is generated and emailed, same as the existing
// Super Admin "reset password" pattern.

const createFaculty = async (req, res) => {
  try {
    const { name, employeeId, email, department, designation, specialization, subjectIds, batchIds } = req.body;

    if (!name || !email) return sendError(res, 400, "Faculty name and email are required.");

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await Faculty.findOne({ email: normalizedEmail });
    if (existing) return sendError(res, 409, `A faculty member with email "${normalizedEmail}" already exists.`);

    const tempPassword = crypto.randomBytes(6).toString("hex");

    const faculty = await Faculty.create({
      name: name.trim(),
      email: normalizedEmail,
      password: tempPassword,
      employeeId: employeeId || null,
      department: department || null,
      designation: designation || null,
      specialization: specialization || null,
      subjects: subjectIds || [],
      batchIds: batchIds || [],
      institutionId: req.user?.institutionId || null,
    });

    // The rest of the admin panel (FacultyManagement table, load/subject
    // distribution, faculty dashboards) all read from SubjectAssignment,
    // not from Faculty.subjects/batchIds — so the selections made in this
    // form need to become real assignment records here, or they're
    // invisible everywhere else. Pairing: a subject with a specific
    // batchId only pairs with that batch; a subject with batchId=null
    // ("applies to all batches") pairs with every batch selected here.
    if (Array.isArray(subjectIds) && subjectIds.length && Array.isArray(batchIds) && batchIds.length) {
      const institutionFilter = req.userRole === "super_admin" ? {} : { institutionId: req.user?.institutionId ?? null };
      const [selectedSubjects, selectedBatches] = await Promise.all([
        AdminSubject.find({ _id: { $in: subjectIds }, ...institutionFilter }),
        Batch.find({ _id: { $in: batchIds }, ...institutionFilter }),
      ]);
      const batchById = new Map(selectedBatches.map((b) => [b._id.toString(), b]));
      const assignmentDocs = [];
      for (const subject of selectedSubjects) {
        const targetBatchIds = subject.batchId
          ? (batchById.has(subject.batchId) ? [subject.batchId] : [])
          : Array.from(batchById.keys());
        for (const batchId of targetBatchIds) {
          const batch = batchById.get(batchId);
          assignmentDocs.push({
            subjectId: subject._id.toString(),
            facultyId: faculty._id.toString(),
            batchId,
            streamId: batch.streamId,
            semester: 1,
            academicYear: batch.academicYear || "2024-25",
            institutionId: req.user?.institutionId ?? null,
          });
        }
      }
      if (assignmentDocs.length) {
        // Best-effort: a brand-new faculty member can't already have a
        // conflicting assignment, but insertMany + unique index is kept
        // defensive rather than failing faculty creation over it.
        await SubjectAssignment.insertMany(assignmentDocs, { ordered: false }).catch(() => {});
      }
    }

    await sendWelcomeEmail({
      name: faculty.name,
      email: faculty.email,
      password: tempPassword,
      role: "faculty",
      institutionName: req.user?.institutionName || "Towsoth Edu",
    });

    await recordAudit({
      req,
      action: "faculty.created",
      resource: "Faculty",
      resourceId: faculty._id,
      details: `Created faculty "${faculty.name}", welcome email sent to ${faculty.email}`,
    });

    const result = toId(faculty);
    delete result.password;
    return sendSuccess(res, 201, "Faculty created and welcome email sent.", { faculty: result });
  } catch (err) {
    if (err.code === 11000) return sendError(res, 409, "A faculty member with this email already exists.");
    return sendError(res, 500, err.message);
  }
};

const updateFaculty = async (req, res) => {
  try {
    const faculty = await Faculty.findById(req.params.id);
    if (!faculty) return sendError(res, 404, "Faculty not found.");
    if (!sameInstitution(faculty, req)) return sendError(res, 403, "Not authorized to modify this faculty member.");

    const { password, institutionId, ...safeUpdates } = req.body;
    Object.assign(faculty, safeUpdates);
    await faculty.save();

    await recordAudit({ req, action: "faculty.updated", resource: "Faculty", resourceId: faculty._id, details: `Updated faculty "${faculty.name}"` });

    const result = toId(faculty);
    delete result.password;
    return sendSuccess(res, 200, "Faculty updated", { faculty: result });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const deleteFaculty = async (req, res) => {
  try {
    const faculty = await Faculty.findById(req.params.id);
    if (!faculty) return sendError(res, 404, "Faculty not found.");
    if (!sameInstitution(faculty, req)) return sendError(res, 403, "Not authorized to delete this faculty member.");

    await Faculty.findByIdAndDelete(req.params.id);

    await recordAudit({ req, action: "faculty.deleted", resource: "Faculty", resourceId: req.params.id, details: `Deleted faculty "${faculty.name}"`, status: "warning" });
    return sendSuccess(res, 200, "Faculty deleted");
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// ─────────────────────────────────────────────────────────
//  STAFF (no login — HR-style record only)
// ─────────────────────────────────────────────────────────

const createStaff = async (req, res) => {
  try {
    const { name, employeeId, email, department } = req.body;
    if (!name || !email) return sendError(res, 400, "Staff name and email are required.");

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await Staff.findOne({ email: normalizedEmail });
    if (existing) return sendError(res, 409, `A staff member with email "${normalizedEmail}" already exists.`);

    const staff = await Staff.create(withInstitution({ name: name.trim(), email: normalizedEmail, employeeId, department }, req));

    await recordAudit({ req, action: "staff.created", resource: "Staff", resourceId: staff._id, details: `Created staff "${staff.name}"` });

    const result = toId(staff);
    delete result.password;
    return sendSuccess(res, 201, "Staff created", { staff: result });
  } catch (err) {
    if (err.code === 11000) return sendError(res, 409, "A staff member with this email already exists.");
    return sendError(res, 500, err.message);
  }
};

// GET /api/admin/data/staff-performance
// Real replacement for StaffPerformance.tsx's hardcoded staff array.
// Each staff member's most recent review (if any) is shown — a live
// dashboard should reflect current standing, not a blended average
// across every review ever given.
const getStaffPerformanceOverview = async (req, res) => {
  try {
    const staffList = await Staff.find(institutionFilter(req));
    const staffIds = staffList.map((s) => s._id.toString());
    const allReviews = await StaffPerformance.find({ staffId: { $in: staffIds } }).sort({ createdAt: -1 });

    const latestByStaff = new Map();
    for (const r of allReviews) {
      if (!latestByStaff.has(r.staffId)) latestByStaff.set(r.staffId, r);
    }

    const overview = staffList.map((s) => {
      const review = latestByStaff.get(s._id.toString());
      return {
        id: s._id.toString(),
        name: s.name,
        staffId: s.employeeId,
        role: s.role,
        department: s.department,
        hasReview: !!review,
        productivity: review?.productivity ?? null,
        punctuality: review?.punctuality ?? null,
        teamwork: review?.teamwork ?? null,
        initiative: review?.initiative ?? null,
        overallScore: review?.overallScore ?? null,
        period: review?.period ?? null,
      };
    });

    return sendSuccess(res, 200, "Staff performance overview fetched", { staff: overview });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/admin/data/staff/:id/performance-reviews
// Body: { period, productivity, punctuality, teamwork, initiative, comments }
// The missing piece that made this whole feature structurally unusable
// — no code anywhere could previously create a StaffPerformance record.
const createStaffPerformanceReview = async (req, res) => {
  try {
    const staff = await Staff.findById(req.params.id);
    if (!staff) return sendError(res, 404, "Staff member not found.");
    if (!sameInstitution(staff, req)) return sendError(res, 403, "Not authorized to review this staff member.");

    const { period, productivity, punctuality, teamwork, initiative, comments } = req.body;
    const dims = [productivity, punctuality, teamwork, initiative];
    if (!period?.trim() || dims.some((d) => typeof d !== "number" || d < 1 || d > 5)) {
      return sendError(res, 400, "period is required, and productivity/punctuality/teamwork/initiative must each be a number from 1 to 5.");
    }

    const overallScore = Math.round((dims.reduce((sum, d) => sum + d, 0) / dims.length) * 10) / 10;

    const review = await StaffPerformance.create(
      withInstitution(
        {
          staffId: staff._id.toString(),
          evaluatorId: req.user._id.toString(),
          period: period.trim(),
          productivity,
          punctuality,
          teamwork,
          initiative,
          overallScore,
          comments: comments?.trim() || "",
          evaluatedDate: new Date().toISOString().split("T")[0],
        },
        req
      )
    );

    await recordAudit({
      req,
      action: "staff.performance_reviewed",
      resource: "Staff",
      resourceId: staff._id,
      details: `Reviewed "${staff.name}" for ${period.trim()} (overall ${overallScore}/5)`,
    });

    return sendSuccess(res, 201, "Review recorded", { review: { id: review._id.toString(), overallScore } });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/admin/data/faculty-ratings
// Real replacement for FacultyRating.tsx's hardcoded faculty array.
// Each real faculty member's average rating across all real student
// submissions (or null if none yet) — averaged, not "most recent," since
// a teaching-quality rating is inherently about the accumulated student
// experience over a term, not a single point-in-time snapshot the way a
// staff performance review is.
const getFacultyRatingsOverview = async (req, res) => {
  try {
    const facultyList = await Faculty.find(institutionFilter(req));
    const facultyIds = facultyList.map((f) => f._id.toString());
    const allRatings = await FacultyRating.find({ facultyId: { $in: facultyIds } });

    const ratingsByFaculty = new Map();
    for (const r of allRatings) {
      if (!ratingsByFaculty.has(r.facultyId)) ratingsByFaculty.set(r.facultyId, []);
      ratingsByFaculty.get(r.facultyId).push(r);
    }

    const avg = (nums) => (nums.length ? Math.round((nums.reduce((s, n) => s + n, 0) / nums.length) * 10) / 10 : null);

    const overview = facultyList.map((f) => {
      const ratings = ratingsByFaculty.get(f._id.toString()) || [];
      return {
        id: f._id.toString(),
        name: f.name,
        department: f.department,
        designation: f.designation,
        ratingCount: ratings.length,
        teachingEffectiveness: avg(ratings.map((r) => r.teachingEffectiveness)),
        knowledgeLevel: avg(ratings.map((r) => r.knowledgeLevel)),
        communication: avg(ratings.map((r) => r.communication)),
        supportiveness: avg(ratings.map((r) => r.supportiveness)),
        overallRating: avg(ratings.map((r) => r.overallRating)),
      };
    });

    return sendSuccess(res, 200, "Faculty ratings overview fetched", { faculty: overview });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/admin/data/time-slots
// Body: { name, startTime, endTime, order }
// Institutions define their own periods before any class can be
// scheduled against one — this was entirely missing before.
const createTimeSlot = async (req, res) => {
  try {
    const { name, startTime, endTime, order } = req.body;
    if (!name?.trim() || !startTime || !endTime) {
      return sendError(res, 400, "name, startTime, and endTime are required.");
    }
    const slot = await TimeSlot.create(withInstitution({ name: name.trim(), startTime, endTime, order: order ?? 0 }, req));
    return sendSuccess(res, 201, "Time slot created", { timeSlot: { id: slot._id.toString(), name: slot.name, startTime, endTime, order: slot.order } });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/admin/data/timetable-entries
// Body: { batchId, subjectId, facultyId, dayOfWeek, timeSlotId, room, semester, academicYear }
// The missing piece that made this whole feature structurally unusable:
// the real grid/workload/utilization display logic was always correct,
// but nothing anywhere could create the entries it reads.
const createTimetableEntry = async (req, res) => {
  try {
    const { batchId, subjectId, facultyId, dayOfWeek, timeSlotId, room, semester, academicYear } = req.body;
    if (!batchId || !subjectId || !facultyId || !dayOfWeek || !timeSlotId) {
      return sendError(res, 400, "batchId, subjectId, facultyId, dayOfWeek, and timeSlotId are all required.");
    }

    const isRealAssignment = await SubjectAssignment.exists({ facultyId, subjectId, batchId });
    if (!isRealAssignment) return sendError(res, 403, "This faculty member isn't assigned to teach this subject for this batch.");

    const clash = await TimetableEntry.findOne({ batchId, dayOfWeek, timeSlotId });
    if (clash) return sendError(res, 409, "This batch already has a class scheduled in this slot.");

    const entry = await TimetableEntry.create(
      withInstitution({ batchId, subjectId, facultyId, dayOfWeek, timeSlotId, room: room || "", semester: semester || 1, academicYear: academicYear || "2025-26" }, req)
    );

    await recordAudit({
      req,
      action: "timetable.entry_created",
      resource: "TimetableEntry",
      resourceId: entry._id,
      details: `Scheduled a class for batch ${batchId} on ${dayOfWeek}`,
    });

    return sendSuccess(res, 201, "Class scheduled", { entry: { id: entry._id.toString(), batchId, subjectId, facultyId, dayOfWeek, timeSlotId, room: room || "", semester: semester || 1, academicYear: academicYear || "2025-26" } });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// DELETE /api/admin/data/timetable-entries/:id
const deleteTimetableEntry = async (req, res) => {
  try {
    const entry = await TimetableEntry.findById(req.params.id);
    if (!entry) return sendError(res, 404, "Entry not found.");
    if (!sameInstitution(entry, req)) return sendError(res, 403, "Not authorized to remove this entry.");
    await TimetableEntry.findByIdAndDelete(req.params.id);
    return sendSuccess(res, 200, "Class removed");
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const updateStaff = async (req, res) => {
  try {
    const staff = await Staff.findById(req.params.id);
    if (!staff) return sendError(res, 404, "Staff not found.");
    if (!sameInstitution(staff, req)) return sendError(res, 403, "Not authorized to modify this staff member.");

    const { password, institutionId, ...safeUpdates } = req.body;
    Object.assign(staff, safeUpdates);
    await staff.save();

    await recordAudit({ req, action: "staff.updated", resource: "Staff", resourceId: staff._id, details: `Updated staff "${staff.name}"` });

    const result = toId(staff);
    delete result.password;
    return sendSuccess(res, 200, "Staff updated", { staff: result });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const deleteStaff = async (req, res) => {
  try {
    const staff = await Staff.findById(req.params.id);
    if (!staff) return sendError(res, 404, "Staff not found.");
    if (!sameInstitution(staff, req)) return sendError(res, 403, "Not authorized to delete this staff member.");

    await Staff.findByIdAndDelete(req.params.id);

    await recordAudit({ req, action: "staff.deleted", resource: "Staff", resourceId: req.params.id, details: `Deleted staff "${staff.name}"`, status: "warning" });
    return sendSuccess(res, 200, "Staff deleted");
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/admin/subject-assignments
// Assigns a faculty member to teach a subject for a specific batch —
// previously admins had no real way to create these, only a read
// endpoint existed. This is what makes the faculty module actually
// usable (a faculty account with zero assignments sees nothing).
const createSubjectAssignment = async (req, res) => {
  try {
    const { subjectId, facultyId, batchId, semester, academicYear } = req.body;
    if (!subjectId || !facultyId || !batchId) {
      return sendError(res, 400, "subjectId, facultyId, and batchId are required.");
    }

    const [subject, faculty, batch] = await Promise.all([
      AdminSubject.findById(subjectId),
      Faculty.findById(facultyId),
      Batch.findById(batchId),
    ]);
    if (!subject) return sendError(res, 404, "Subject not found.");
    if (!faculty) return sendError(res, 404, "Faculty not found.");
    if (!batch) return sendError(res, 404, "Batch not found.");
    if (!sameInstitution(subject, req) || !sameInstitution(faculty, req) || !sameInstitution(batch, req)) {
      return sendError(res, 403, "Subject, faculty, and batch must all belong to your institution.");
    }

    const existing = await SubjectAssignment.findOne({ subjectId, facultyId, batchId });
    if (existing) return sendError(res, 409, "This faculty is already assigned to this subject/batch.");

    const assignment = await SubjectAssignment.create({
      subjectId, facultyId, batchId,
      streamId: batch.streamId,
      semester: semester || 1,
      academicYear: academicYear || batch.academicYear || "2024-25",
      institutionId: req.user?.institutionId ?? null,
    });

    await recordAudit({
      req,
      action: "subjectAssignment.created",
      resource: "SubjectAssignment",
      resourceId: assignment._id,
      details: `Assigned ${faculty.name} to teach "${subject.name}" for ${batch.name}`,
    });

    await notify({
      userId: faculty._id.toString(),
      userRole: "faculty",
      type: "subject.assigned",
      title: `You've been assigned to ${subject.name}`,
      body: `You are now teaching "${subject.name}" for ${batch.name}.`,
      link: "subjects",
    });

    return sendSuccess(res, 201, "Faculty assigned", { assignment: toId(assignment) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const deleteSubjectAssignment = async (req, res) => {
  try {
    const assignment = await SubjectAssignment.findById(req.params.id);
    if (!assignment) return sendError(res, 404, "Assignment not found.");
    if (!sameInstitution(assignment, req)) return sendError(res, 403, "Not authorized to remove this assignment.");

    await SubjectAssignment.findByIdAndDelete(req.params.id);

    await recordAudit({
      req,
      action: "subjectAssignment.deleted",
      resource: "SubjectAssignment",
      resourceId: req.params.id,
      details: "Removed a faculty subject assignment",
      status: "warning",
    });

    return sendSuccess(res, 200, "Assignment removed");
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

module.exports = {
  createStream, updateStream, deleteStream,
  createBatch, updateBatch, deleteBatch,
  createSubject, updateSubject, deleteSubject,
  createStudent, updateStudent, deleteStudent,
  setStudentRiskFlag, notifyFacultyAboutStudent,
  createFaculty, updateFaculty, deleteFaculty,
  createStaff, updateStaff, deleteStaff,
  getStaffPerformanceOverview, createStaffPerformanceReview,
  getFacultyRatingsOverview,
  createTimeSlot, createTimetableEntry, deleteTimetableEntry,
  createSubjectAssignment, deleteSubjectAssignment,
};
