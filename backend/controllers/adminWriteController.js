const Stream = require("../models/Stream");
const Batch = require("../models/Batch");
const AdminSubject = require("../models/AdminSubject");
const Student = require("../models/Student");
const Faculty = require("../models/Faculty");
const SubjectAssignment = require("../models/SubjectAssignment");
const Staff = require("../models/Staff");
const { StaffPerformance, FacultyRating } = require("../models/EvaluationModels");
const { TimeSlot, TimetableEntry } = require("../models/TimetableModels");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const { recordAudit } = require("../utils/auditLogger");
const { sendWelcomeEmail } = require("../utils/emailService");
const { notify } = require("../utils/notify");
const { withInstitution, sameInstitution, institutionFilter } = require("../utils/institutionScope");
const { findAccountByEmail, isValidEmail } = require("../utils/accounts");
const { generateTempPassword } = require("../utils/passwordPolicy");
const { revokeAllSessions } = require("../utils/session");
const { cascadeDeleteStudent } = require("../utils/cascade");
const { pick } = require("../utils/pick");
const { loadInstitutionProfile } = require("../utils/institutionProfile");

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

// The admin UI toggles accounts with status "Active"/"Inactive"; the
// account models store that as isActive.
const statusToIsActive = (body, updates) => {
  if (updates.isActive === undefined && (body.status === "Active" || body.status === "Inactive")) {
    updates.isActive = body.status === "Active";
  }
  return updates;
};

// ─────────────────────────────────────────────────────────
//  ACADEMIC STRUCTURE — Streams / Batches / Subjects
// ─────────────────────────────────────────────────────────

// Checks structure fields against the institution's template (a college's
// programme levels and semesters aren't a school's classes, and so on).
// Returns an error message or null. Only fields present in `values` are
// checked; `current` holds the stored document so an unchanged legacy
// value is never rejected on an unrelated edit.
const checkStreamFields = (values, template, current = {}) => {
  const { structure, terms } = template;
  if (values.programType !== undefined && values.programType !== current.programType) {
    if (!structure.programTypes.includes(values.programType)) {
      return `${terms.programType} must be one of: ${structure.programTypes.join(", ")}.`;
    }
  }
  if (values.duration !== undefined) {
    const d = values.duration;
    if (typeof d !== "number" || !Number.isFinite(d) || d <= 0 || d > structure.maxDuration) {
      return `Duration must be more than 0 and at most ${structure.maxDuration} ${structure.durationUnit}.`;
    }
  }
  return null;
};

const checkSubjectFields = (values, template) => {
  const { structure, terms } = template;
  if (values.semester !== undefined && values.semester !== null) {
    const maxTerm = structure.termsPerYear ? structure.termsPerYear * structure.maxDuration : 1;
    if (!Number.isInteger(values.semester) || values.semester < 1 || values.semester > maxTerm) {
      return structure.termsPerYear
        ? `${terms.term} must be a whole number from 1 to ${maxTerm}.`
        : `This institution doesn't split ${terms.subjects.toLowerCase()} by ${terms.term.toLowerCase()}.`;
    }
  }
  if (values.credits !== undefined && values.credits !== null) {
    const c = values.credits;
    if (typeof c !== "number" || !Number.isFinite(c) || c < 0 || c > 40 || Math.round(c * 2) !== c * 2) {
      return `${terms.credits} must be a number from 0 to 40 (whole or half).`;
    }
  }
  if (values.type !== undefined && !structure.subjectTypes.includes(values.type)) {
    return `${terms.subject} type must be one of: ${structure.subjectTypes.join(", ")}.`;
  }
  return null;
};

const checkBatchFields = (values, current = {}) => {
  const startYear = values.startYear !== undefined ? values.startYear : current.startYear;
  const endYear = values.endYear !== undefined ? values.endYear : current.endYear;
  for (const [key, v] of [["startYear", values.startYear], ["endYear", values.endYear]]) {
    if (v === undefined || v === null) continue;
    if (!Number.isInteger(v) || v < 1900 || v > 2200) return `${key === "startYear" ? "Start" : "End"} year must be a year like 2026.`;
  }
  if (Number.isInteger(startYear) && Number.isInteger(endYear) && endYear < startYear) return "End year can't be before the start year.";
  if (values.capacity !== undefined && values.capacity !== null) {
    if (!Number.isInteger(values.capacity) || values.capacity < 1 || values.capacity > 10000) return "Capacity must be a whole number from 1 to 10000.";
  }
  return null;
};

const createStream = async (req, res) => {
  try {
    const { name, code } = req.body;
    const { template } = await loadInstitutionProfile(req.user?.institutionId);
    if (!name || !code) return sendError(res, 400, `${template.terms.program} name and code are required.`);
    const programType = req.body.programType ?? template.structure.defaultProgramType;
    const duration = req.body.duration ?? template.structure.defaultDuration;
    const invalid = checkStreamFields({ programType, duration }, template);
    if (invalid) return sendError(res, 400, invalid);

    const stream = await Stream.create(withInstitution({ name, code, programType, duration }, req));

    await recordAudit({ req, action: "stream.created", resource: "Stream", resourceId: stream._id, details: `Created stream "${name}"` });
    return sendSuccess(res, 201, "Stream created", { stream: toId(stream) });
  } catch (err) {
    if (err.code === 11000) return sendError(res, 409, "A stream with this code already exists.");
    return sendServerError(res, err);
  }
};

const updateStream = async (req, res) => {
  try {
    const stream = await Stream.findById(req.params.id);
    if (!stream) return sendError(res, 404, "Stream not found.");
    if (!sameInstitution(stream, req)) return sendError(res, 403, "Not authorized to modify this stream.");

    const updates = pick(req.body, ["name", "code", "programType", "duration", "status"]);
    const { template } = await loadInstitutionProfile(stream.institutionId);
    const invalid = checkStreamFields(updates, template, stream);
    if (invalid) return sendError(res, 400, invalid);
    Object.assign(stream, updates);
    await stream.save();

    await recordAudit({ req, action: "stream.updated", resource: "Stream", resourceId: stream._id, details: `Updated stream "${stream.name}"` });
    return sendSuccess(res, 200, "Stream updated", { stream: toId(stream) });
  } catch (err) {
    return sendServerError(res, err);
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
    return sendServerError(res, err);
  }
};

const createBatch = async (req, res) => {
  try {
    const { name, streamId, academicYear, startYear, endYear, section, capacity } = req.body;
    if (!name || !streamId) return sendError(res, 400, "Batch name and streamId are required.");

    const stream = await Stream.findById(streamId);
    if (!stream) return sendError(res, 400, "The selected stream does not exist.");
    if (!sameInstitution(stream, req)) return sendError(res, 403, "That stream does not belong to your institution.");

    const invalidBatch = checkBatchFields({ startYear, endYear, capacity });
    if (invalidBatch) return sendError(res, 400, invalidBatch);

    const batch = await Batch.create(withInstitution({ name, streamId, academicYear, startYear, endYear, section, capacity }, req));

    await recordAudit({ req, action: "batch.created", resource: "Batch", resourceId: batch._id, details: `Created batch "${name}" under stream "${stream.name}"` });
    return sendSuccess(res, 201, "Batch created", { batch: toId(batch) });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const updateBatch = async (req, res) => {
  try {
    const batch = await Batch.findById(req.params.id);
    if (!batch) return sendError(res, 404, "Batch not found.");
    if (!sameInstitution(batch, req)) return sendError(res, 403, "Not authorized to modify this batch.");

    const updates = pick(req.body, ["name", "streamId", "academicYear", "startYear", "endYear", "section", "capacity", "status"]);
    const invalidBatch = checkBatchFields(updates, batch);
    if (invalidBatch) return sendError(res, 400, invalidBatch);
    const streamChanged = updates.streamId !== undefined && updates.streamId !== batch.streamId;
    if (streamChanged) {
      const stream = await Stream.findById(updates.streamId);
      if (!stream) return sendError(res, 400, "The selected stream does not exist.");
      if (stream.institutionId !== batch.institutionId) return sendError(res, 403, "That stream does not belong to your institution.");
    }
    Object.assign(batch, updates);
    await batch.save();
    // Students carry a denormalised streamId — keep them consistent.
    if (streamChanged) await Student.updateMany({ batchId: batch._id.toString() }, { streamId: batch.streamId });

    await recordAudit({ req, action: "batch.updated", resource: "Batch", resourceId: batch._id, details: `Updated batch "${batch.name}"` });
    return sendSuccess(res, 200, "Batch updated", { batch: toId(batch) });
  } catch (err) {
    return sendServerError(res, err);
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
    return sendServerError(res, err);
  }
};

const createSubject = async (req, res) => {
  try {
    const { name, code, streamId, batchId, semester, credits, type } = req.body;
    const { template } = await loadInstitutionProfile(req.user?.institutionId);
    if (!name || !code) return sendError(res, 400, `${template.terms.subject} name and code are required.`);
    const invalid = checkSubjectFields({ semester, credits, type }, template);
    if (invalid) return sendError(res, 400, invalid);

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

    const subject = await AdminSubject.create(withInstitution({
      name, code, streamId, batchId, semester, type,
      credits: credits ?? template.structure.defaultCredits,
    }, req));

    await recordAudit({ req, action: "subject.created", resource: "Subject", resourceId: subject._id, details: `Created subject "${name}"` });
    return sendSuccess(res, 201, "Subject created", { subject: toId(subject) });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const updateSubject = async (req, res) => {
  try {
    const subject = await AdminSubject.findById(req.params.id);
    if (!subject) return sendError(res, 404, "Subject not found.");
    if (!sameInstitution(subject, req)) return sendError(res, 403, "Not authorized to modify this subject.");

    const updates = pick(req.body, ["name", "code", "streamId", "batchId", "semester", "credits", "type"]);
    const { template } = await loadInstitutionProfile(subject.institutionId);
    const invalid = checkSubjectFields(updates, template);
    if (invalid) return sendError(res, 400, invalid);
    if (updates.streamId) {
      const stream = await Stream.findById(updates.streamId);
      if (!stream || stream.institutionId !== subject.institutionId) return sendError(res, 403, "That stream does not belong to your institution.");
    }
    if (updates.batchId) {
      const batch = await Batch.findById(updates.batchId);
      if (!batch || batch.institutionId !== subject.institutionId) return sendError(res, 403, "That batch does not belong to your institution.");
    }
    Object.assign(subject, updates);
    await subject.save();

    await recordAudit({ req, action: "subject.updated", resource: "Subject", resourceId: subject._id, details: `Updated subject "${subject.name}"` });
    return sendSuccess(res, 200, "Subject updated", { subject: toId(subject) });
  } catch (err) {
    return sendServerError(res, err);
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
    return sendServerError(res, err);
  }
};

// ─────────────────────────────────────────────────────────
//  STUDENTS
// ─────────────────────────────────────────────────────────
// Credentials policy: every admin-created account gets a random temporary
// password (never derived from the roll number, which classmates know),
// flagged mustChangePassword so it only works until the first login.
// The temporary password is emailed AND returned once in this response
// so the admin can hand it over when email isn't configured. If the
// admin leaves email blank, a login email is generated from the roll
// number: "<rollNo>@<institution-domain>" style "<rollno>@towsoth.dev".

const STUDENT_EDITABLE = ["name", "email", "phone", "rollNo", "batchId", "isActive", "avatar", "dateOfBirth", "gender", "address", "city", "state", "pincode", "guardianName", "guardianPhone", "previousQualification"];

const createStudent = async (req, res) => {
  try {
    const { name, rollNo, email, phone, batchId, enrollmentDate } = req.body;

    if (typeof name !== "string" || !name.trim() || typeof rollNo !== "string" || !rollNo.trim()) {
      return sendError(res, 400, "Student name and roll number are required.");
    }
    if (!batchId) return sendError(res, 400, "Stream and batch are required.");
    if (email && !isValidEmail(email)) return sendError(res, 400, "Email is not a valid email address.");

    const batch = await Batch.findById(batchId);
    if (!batch) return sendError(res, 400, "The selected batch does not exist.");
    if (!sameInstitution(batch, req)) return sendError(res, 403, "That batch does not belong to your institution.");
    // The stream always comes from the batch, so the two can never disagree.
    const streamId = batch.streamId;

    const normalizedRollNo = rollNo.trim();
    const finalEmail = (email && email.trim())
      ? email.trim().toLowerCase()
      : `${normalizedRollNo.toLowerCase().replace(/[^a-z0-9._-]/g, "")}@towsoth.dev`;

    const existingAccount = await findAccountByEmail(finalEmail);
    if (existingAccount) return sendError(res, 409, `An account with email "${finalEmail}" already exists.`);

    const existingByRoll = await Student.findOne({ rollNo: normalizedRollNo, batchId });
    if (existingByRoll) return sendError(res, 409, `Roll number "${normalizedRollNo}" already exists in this batch.`);

    const tempPassword = generateTempPassword();

    const student = await Student.create({
      name: name.trim(),
      email: finalEmail,
      password: tempPassword,
      mustChangePassword: true,
      rollNo: normalizedRollNo,
      phone: phone || null,
      batchId,
      streamId,
      institutionId: req.user?.institutionId || null,
    });

    const emailResult = await sendWelcomeEmail({
      name: student.name,
      email: student.email,
      password: tempPassword,
      role: "student",
      institutionName: req.user?.institutionName || "Towsoth Edu",
    });

    await recordAudit({
      req,
      action: "student.created",
      resource: "Student",
      resourceId: student._id,
      details: `Created student "${student.name}" (roll ${normalizedRollNo}) with login ${student.email}`,
    });

    const result = toId(student);
    delete result.password;
    result.enrollmentDate = enrollmentDate || student.createdAt;

    return sendSuccess(res, 201, emailResult.success ? "Student created and welcome email sent." : "Student created. The welcome email could not be sent — share the temporary password securely.", {
      student: result,
      credentials: { email: student.email, temporaryPassword: tempPassword },
    });
  } catch (err) {
    if (err.code === 11000) {
      const dupField = Object.keys(err.keyPattern || {})[0];
      if (dupField === "rollNo") return sendError(res, 409, `Roll number "${req.body.rollNo}" already exists in this batch.`);
      return sendError(res, 409, "A student with this email already exists.");
    }
    return sendServerError(res, err);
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
    return sendServerError(res, err);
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
          link: "reports",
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
    return sendServerError(res, err);
  }
};

const updateStudent = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return sendError(res, 404, "Student not found.");
    if (!sameInstitution(student, req)) return sendError(res, 403, "Not authorized to modify this student.");

    const updates = statusToIsActive(req.body, pick(req.body, STUDENT_EDITABLE));
    if (updates.batchId !== undefined && updates.batchId !== student.batchId) {
      const batch = await Batch.findById(updates.batchId);
      if (!batch) return sendError(res, 400, "The selected batch does not exist.");
      if (!sameInstitution(batch, req) || batch.institutionId !== student.institutionId) {
        return sendError(res, 403, "That batch does not belong to this student's institution.");
      }
      updates.streamId = batch.streamId;
    }
    if (updates.email !== undefined) {
      if (!isValidEmail(updates.email)) return sendError(res, 400, "Email is not a valid email address.");
      updates.email = updates.email.trim().toLowerCase();
      if (updates.email !== student.email && (await findAccountByEmail(updates.email))) {
        return sendError(res, 409, `An account with email "${updates.email}" already exists.`);
      }
    }
    if (updates.isActive !== undefined) updates.isActive = !!updates.isActive;
    if (updates.isActive === true && student.platformSuspended) {
      return sendError(res, 409, "This account can't be activated right now. Contact platform support.");
    }
    Object.assign(student, updates);
    await student.save();
    if (updates.isActive === false) await revokeAllSessions(student._id, "student");

    await recordAudit({ req, action: "student.updated", resource: "Student", resourceId: student._id, details: `Updated student "${student.name}"` });

    const result = toId(student);
    delete result.password;
    return sendSuccess(res, 200, "Student updated", { student: result });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const deleteStudent = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return sendError(res, 404, "Student not found.");
    if (!sameInstitution(student, req)) return sendError(res, 403, "Not authorized to delete this student.");

    await Student.findByIdAndDelete(req.params.id);
    await cascadeDeleteStudent(student._id);

    await recordAudit({ req, action: "student.deleted", resource: "Student", resourceId: req.params.id, details: `Deleted student "${student.name}" and their academic records`, status: "warning" });
    return sendSuccess(res, 200, "Student deleted");
  } catch (err) {
    return sendServerError(res, err);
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

    if (typeof name !== "string" || !name.trim() || typeof email !== "string" || !email.trim()) {
      return sendError(res, 400, "Faculty name and email are required.");
    }
    if (!isValidEmail(email)) return sendError(res, 400, "Email is not a valid email address.");

    const normalizedEmail = email.trim().toLowerCase();
    if (await findAccountByEmail(normalizedEmail)) return sendError(res, 409, `An account with email "${normalizedEmail}" already exists.`);

    const tempPassword = generateTempPassword();

    const faculty = await Faculty.create({
      name: name.trim(),
      email: normalizedEmail,
      password: tempPassword,
      mustChangePassword: true,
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

    const emailResult = await sendWelcomeEmail({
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
      details: `Created faculty "${faculty.name}" with login ${faculty.email}`,
    });

    const result = toId(faculty);
    delete result.password;
    return sendSuccess(res, 201, emailResult.success ? "Faculty created and welcome email sent." : "Faculty created. The welcome email could not be sent — share the temporary password securely.", {
      faculty: result,
      credentials: { email: faculty.email, temporaryPassword: tempPassword },
    });
  } catch (err) {
    if (err.code === 11000) return sendError(res, 409, "A faculty member with this email already exists.");
    return sendServerError(res, err);
  }
};

const FACULTY_EDITABLE = ["name", "email", "employeeId", "department", "designation", "specialization", "isActive", "avatar"];

const updateFaculty = async (req, res) => {
  try {
    const faculty = await Faculty.findById(req.params.id);
    if (!faculty) return sendError(res, 404, "Faculty not found.");
    if (!sameInstitution(faculty, req)) return sendError(res, 403, "Not authorized to modify this faculty member.");

    const updates = statusToIsActive(req.body, pick(req.body, FACULTY_EDITABLE));
    if (updates.email !== undefined) {
      if (!isValidEmail(updates.email)) return sendError(res, 400, "Email is not a valid email address.");
      updates.email = updates.email.trim().toLowerCase();
      if (updates.email !== faculty.email && (await findAccountByEmail(updates.email))) {
        return sendError(res, 409, `An account with email "${updates.email}" already exists.`);
      }
    }
    if (updates.isActive !== undefined) updates.isActive = !!updates.isActive;
    if (updates.isActive === true && faculty.platformSuspended) {
      return sendError(res, 409, "This account can't be activated right now. Contact platform support.");
    }
    Object.assign(faculty, updates);
    await faculty.save();
    if (updates.isActive === false) await revokeAllSessions(faculty._id, "faculty");

    await recordAudit({ req, action: "faculty.updated", resource: "Faculty", resourceId: faculty._id, details: `Updated faculty "${faculty.name}"` });

    const result = toId(faculty);
    delete result.password;
    return sendSuccess(res, 200, "Faculty updated", { faculty: result });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const deleteFaculty = async (req, res) => {
  try {
    const faculty = await Faculty.findById(req.params.id);
    if (!faculty) return sendError(res, 404, "Faculty not found.");
    if (!sameInstitution(faculty, req)) return sendError(res, 403, "Not authorized to delete this faculty member.");

    await Faculty.findByIdAndDelete(req.params.id);
    // Their teaching assignments and scheduled classes would otherwise
    // point at a faculty member who no longer exists.
    const facultyId = faculty._id.toString();
    await Promise.all([
      SubjectAssignment.deleteMany({ facultyId }),
      TimetableEntry.deleteMany({ facultyId }),
      revokeAllSessions(faculty._id, "faculty"),
    ]);

    await recordAudit({ req, action: "faculty.deleted", resource: "Faculty", resourceId: req.params.id, details: `Deleted faculty "${faculty.name}" and their subject assignments`, status: "warning" });
    return sendSuccess(res, 200, "Faculty deleted");
  } catch (err) {
    return sendServerError(res, err);
  }
};

// ─────────────────────────────────────────────────────────
//  STAFF (no login — HR-style record only)
// ─────────────────────────────────────────────────────────

const createStaff = async (req, res) => {
  try {
    const { name, employeeId, email, department, role } = req.body;
    if (typeof name !== "string" || !name.trim() || typeof email !== "string" || !isValidEmail(email)) {
      return sendError(res, 400, "Staff name and a valid email are required.");
    }
    if (role !== undefined && (typeof role !== "string" || role.length > 60)) return sendError(res, 400, "Role must be text of at most 60 characters.");

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await Staff.findOne({ email: normalizedEmail });
    if (existing) return sendError(res, 409, `A staff member with email "${normalizedEmail}" already exists.`);

    const staff = await Staff.create(withInstitution({ name: name.trim(), email: normalizedEmail, employeeId, department, role: role?.trim() || "staff" }, req));

    await recordAudit({ req, action: "staff.created", resource: "Staff", resourceId: staff._id, details: `Created staff "${staff.name}"` });

    const result = toId(staff);
    delete result.password;
    return sendSuccess(res, 201, "Staff created", { staff: result });
  } catch (err) {
    if (err.code === 11000) return sendError(res, 409, "A staff member with this email already exists.");
    return sendServerError(res, err);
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
    return sendServerError(res, err);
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
    return sendServerError(res, err);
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
    return sendServerError(res, err);
  }
};

// POST /api/admin/data/time-slots
// Body: { name, startTime, endTime, order }
// Institutions define their own periods before any class can be
// scheduled against one — this was entirely missing before.
const createTimeSlot = async (req, res) => {
  try {
    const { name, startTime, endTime, order } = req.body;
    if (typeof name !== "string" || !name.trim() || !startTime || !endTime) {
      return sendError(res, 400, "name, startTime, and endTime are required.");
    }
    const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!HHMM.test(startTime) || !HHMM.test(endTime)) return sendError(res, 400, "startTime and endTime must be in HH:MM (24-hour) format.");
    if (endTime <= startTime) return sendError(res, 400, "endTime must be after startTime.");
    const slot = await TimeSlot.create(withInstitution({ name: name.trim(), startTime, endTime, order: Number(order) || 0 }, req));
    await recordAudit({ req, action: "timetable.slot_created", resource: "TimeSlot", resourceId: slot._id, details: `Created period "${slot.name}" (${startTime}–${endTime})` });
    return sendSuccess(res, 201, "Time slot created", { timeSlot: { id: slot._id.toString(), name: slot.name, startTime, endTime, order: slot.order } });
  } catch (err) {
    return sendServerError(res, err);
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

    const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    if (!DAYS.includes(dayOfWeek)) return sendError(res, 400, `dayOfWeek must be one of ${DAYS.join(", ")}.`);

    const [assignment, slot] = await Promise.all([
      SubjectAssignment.findOne({ facultyId, subjectId, batchId }),
      TimeSlot.findById(timeSlotId),
    ]);
    if (!assignment || !sameInstitution(assignment, req)) return sendError(res, 403, "This faculty member isn't assigned to teach this subject for this batch.");
    if (!slot || !sameInstitution(slot, req)) return sendError(res, 400, "The selected time slot does not exist.");

    // The same teacher can't be in two rooms at once.
    const facultyClash = await TimetableEntry.findOne({ facultyId, dayOfWeek, timeSlotId });
    if (facultyClash) return sendError(res, 409, "This faculty member already teaches another class in this slot.");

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
    return sendServerError(res, err);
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
    return sendServerError(res, err);
  }
};

const updateStaff = async (req, res) => {
  try {
    const staff = await Staff.findById(req.params.id);
    if (!staff) return sendError(res, 404, "Staff not found.");
    if (!sameInstitution(staff, req)) return sendError(res, 403, "Not authorized to modify this staff member.");

    const updates = pick(req.body, ["name", "email", "employeeId", "department", "role", "status", "profileImage", "isActive"]);
    if (updates.email !== undefined) {
      if (!isValidEmail(updates.email)) return sendError(res, 400, "Email is not a valid email address.");
      updates.email = updates.email.trim().toLowerCase();
    }
    Object.assign(staff, updates);
    await staff.save();

    await recordAudit({ req, action: "staff.updated", resource: "Staff", resourceId: staff._id, details: `Updated staff "${staff.name}"` });

    const result = toId(staff);
    delete result.password;
    return sendSuccess(res, 200, "Staff updated", { staff: result });
  } catch (err) {
    return sendServerError(res, err);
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
    return sendServerError(res, err);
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
    return sendServerError(res, err);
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
    return sendServerError(res, err);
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
