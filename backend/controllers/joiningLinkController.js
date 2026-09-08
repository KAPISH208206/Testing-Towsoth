const crypto = require("crypto");
const JoiningLink = require("../models/JoiningLink");
const Student = require("../models/Student");
const Batch = require("../models/Batch");
const Stream = require("../models/Stream");
const Institution = require("../models/Institution");
const UnifiedRefreshToken = require("../models/UnifiedRefreshToken");
const { sendJoiningLinkEmail } = require("../utils/emailService");
const { sendSuccess, sendError } = require("../utils/apiResponse");
const { recordAudit } = require("../utils/auditLogger");
const {
  generateAccessToken,
  generateRefreshToken,
  getRefreshTokenExpiry,
} = require("../utils/jwtHelper");
const { withInstitution, sameInstitution } = require("../utils/institutionScope");

const RAW_TOKEN_BYTES = 32;
const DEFAULT_EXPIRY_DAYS = 7;

const hashToken = (rawToken) =>
  crypto.createHash("sha256").update(rawToken).digest("hex");

const toId = (doc) => {
  const obj = doc.toObject ? doc.toObject() : doc;
  obj.id = obj._id.toString();
  delete obj._id;
  delete obj.__v;
  return obj;
};

// Shapes a JoiningLink doc + raw token into exactly the JoiningLinkData
// interface the existing frontend (joiningLinkUtils.ts / JoiningLinkDisplay)
// already expects — no frontend type changes needed.
const toLinkPayload = (link, rawToken) => ({
  id: link._id.toString(),
  token: rawToken,
  studentId: link.rollNo,
  institutionId: link.institutionId || "",
  expiresAt: link.expiresAt,
  createdAt: link.createdAt,
  isUsed: link.isUsed,
  generatedBy: link.createdByAdminName || "Admin",
});

// ─────────────────────────────────────────────────────────
//  ADMIN — create/regenerate, list, revoke
// ─────────────────────────────────────────────────────────

// POST /api/admin/joining-links
// Creates a fresh single-use joining link for one prospective student.
// If an unused, non-expired, non-revoked link already exists for the same
// rollNo+batch, it is revoked first and a new token issued in its place —
// this is what powers both "Generate Link" and "Regenerate Link" in the UI.
const createJoiningLink = async (req, res) => {
  try {
    const { name, rollNo, email, phone, streamId, batchId, expiryDays } = req.body;

    const batch = await Batch.findById(batchId);
    if (!batch) return sendError(res, 400, "The selected batch does not exist.");
    if (!sameInstitution(batch, req)) return sendError(res, 403, "That batch does not belong to your institution.");
    const stream = await Stream.findById(streamId);
    if (!stream) return sendError(res, 400, "The selected stream does not exist.");
    if (!sameInstitution(stream, req)) return sendError(res, 403, "That stream does not belong to your institution.");

    const normalizedRollNo = rollNo.trim();
    const normalizedEmail = email && email.trim() ? email.trim().toLowerCase() : null;

    // Don't hand out a link for a seat that's already filled.
    const existingStudent = await Student.findOne({ rollNo: normalizedRollNo, batchId });
    if (existingStudent) {
      return sendError(res, 409, `Roll number "${normalizedRollNo}" already exists in this batch.`);
    }
    if (normalizedEmail) {
      const existingByEmail = await Student.findOne({ email: normalizedEmail });
      if (existingByEmail) {
        return sendError(res, 409, `A student with email "${normalizedEmail}" already exists.`);
      }
    }

    // Invalidate any still-live link for the same student so only one
    // working link ever exists at a time (avoids a stale copy floating
    // around after a regenerate).
    await JoiningLink.updateMany(
      { rollNo: normalizedRollNo, batchId, isUsed: false, isRevoked: false },
      { $set: { isRevoked: true } }
    );

    const rawToken = crypto.randomBytes(RAW_TOKEN_BYTES).toString("hex");
    const days = Number.isFinite(Number(expiryDays)) && Number(expiryDays) > 0 ? Number(expiryDays) : DEFAULT_EXPIRY_DAYS;
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    const link = await JoiningLink.create({
      tokenHash: hashToken(rawToken),
      name: name.trim(),
      rollNo: normalizedRollNo,
      email: normalizedEmail,
      phone: phone || null,
      streamId,
      batchId,
      institutionId: req.user?.institutionId || null,
      institutionName: req.user?.institutionName || "Towsoth Edu",
      createdByAdminId: req.user?._id?.toString() || null,
      createdByAdminName: req.user?.name || "Admin",
      expiresAt,
    });

    await recordAudit({
      req,
      action: "joining_link.created",
      resource: "JoiningLink",
      resourceId: link._id,
      details: `Generated joining link for "${link.name}" (roll ${normalizedRollNo}, batch ${batch.name})`,
    });

    return sendSuccess(res, 201, "Joining link generated", { joiningLink: toLinkPayload(link, rawToken) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// GET /api/admin/joining-links
// List, newest first — for a future admin "pending invites" view.
const listJoiningLinks = async (req, res) => {
  try {
    const filter = req.userRole === "super_admin" ? {} : { institutionId: req.user?.institutionId ?? null };
    const links = await JoiningLink.find(filter).sort({ createdAt: -1 }).limit(200);
    const now = new Date();
    const shaped = links.map((l) => {
      const obj = toId(l);
      obj.isExpired = !obj.isUsed && !obj.isRevoked && new Date(obj.expiresAt) < now;
      delete obj.tokenHash; // never expose the hash either
      return obj;
    });
    return sendSuccess(res, 200, "Joining links fetched", { joiningLinks: shaped });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// PATCH /api/admin/joining-links/:id/revoke
const revokeJoiningLink = async (req, res) => {
  try {
    const link = await JoiningLink.findById(req.params.id);
    if (!link) return sendError(res, 404, "Joining link not found.");
    if (!sameInstitution(link, req)) return sendError(res, 403, "Not authorized to revoke this joining link.");
    if (link.isUsed) return sendError(res, 400, "This link has already been used and can't be revoked.");

    link.isRevoked = true;
    await link.save();

    await recordAudit({
      req,
      action: "joining_link.revoked",
      resource: "JoiningLink",
      resourceId: link._id,
      details: `Revoked joining link for "${link.name}" (roll ${link.rollNo})`,
    });

    return sendSuccess(res, 200, "Joining link revoked", { joiningLink: toId(link) });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// ─────────────────────────────────────────────────────────
//  PUBLIC — validate + submit (no auth; token IS the auth)
// ─────────────────────────────────────────────────────────

// Looks up a live link by raw token, returning a reason string on failure
// instead of throwing, so both public handlers can share the same checks.
const findLiveLink = async (rawToken) => {
  const link = await JoiningLink.findOne({ tokenHash: hashToken(rawToken) });
  if (!link) return { link: null, reason: "not_found" };
  if (link.isRevoked) return { link: null, reason: "revoked" };
  if (link.isUsed) return { link: null, reason: "used" };
  if (link.expiresAt < new Date()) return { link: null, reason: "expired" };
  return { link, reason: null };
};

const LINK_ERROR_MESSAGES = {
  not_found: "This joining link is invalid.",
  revoked: "This joining link is no longer active. Please contact your institution.",
  used: "This joining link has already been used. Please contact your institution.",
  expired: "This joining link has expired. Please contact your institution for a new one.",
};

// GET /api/public/join/:token
// Deliberately returns 404/410 — never 401 — so the frontend's shared API
// client (which auto-triggers a cookie-based refresh on any 401) never
// gets involved for an anonymous visitor.
const validateJoiningLinkPublic = async (req, res) => {
  try {
    const { link, reason } = await findLiveLink(req.params.token);
    if (!link) {
      const status = reason === "not_found" ? 404 : 410;
      return sendError(res, status, LINK_ERROR_MESSAGES[reason]);
    }

    const [stream, batch] = await Promise.all([
      Stream.findById(link.streamId).select("name"),
      Batch.findById(link.batchId).select("name"),
    ]);

    return sendSuccess(res, 200, "Joining link valid", {
      name: link.name,
      rollNo: link.rollNo,
      email: link.email,
      streamName: stream?.name || "",
      batchName: batch?.name || "",
      institutionName: link.institutionName || "Towsoth Edu",
      expiresAt: link.expiresAt,
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

// POST /api/public/join/:token
// Body: { password, phone? } — every other field (name/rollNo/stream/
// batch/institution/role) comes ONLY from the server-side JoiningLink doc.
// The request body is never trusted for identity or scope, so a student
// can't self-assign to a different batch/institution or elevate role.
const submitJoining = async (req, res) => {
  try {
    const {
      password,
      personalEmail,
      phone,
      dateOfBirth,
      gender,
      address,
      city,
      state,
      pincode,
      guardianName,
      guardianPhone,
      previousQualification,
    } = req.body;
    const { link, reason } = await findLiveLink(req.params.token);
    if (!link) {
      const status = reason === "not_found" ? 404 : 410;
      return sendError(res, status, LINK_ERROR_MESSAGES[reason]);
    }

    const batch = await Batch.findById(link.batchId);
    if (!batch) return sendError(res, 400, "The batch for this link no longer exists. Please contact your institution.");

    if (link.institutionId) {
      const institution = await Institution.findById(link.institutionId).select("status");
      if (institution && institution.status !== "active") {
        return sendError(res, 403, "This institution's account is not currently active. Please contact your institution for details.");
      }
    }

    // Precedence: the email the student enters on the join form is what
    // they'll actually log in with going forward, so it wins over
    // whatever the admin may have pre-filled — falling back to that only
    // if the student left it blank, and finally to the generated default.
    const submittedEmail = personalEmail && personalEmail.trim() ? personalEmail.trim().toLowerCase() : null;
    const finalEmail = submittedEmail || link.email || `${link.rollNo.toLowerCase().replace(/\s+/g, "")}@towsoth.dev`;

    // Re-check at submit time too — the seat could have been filled by
    // another route (or another tab) since the link was created.
    const existingByRoll = await Student.findOne({ rollNo: link.rollNo, batchId: link.batchId });
    if (existingByRoll) return sendError(res, 409, `Roll number "${link.rollNo}" already exists in this batch.`);
    const existingByEmail = await Student.findOne({ email: finalEmail });
    if (existingByEmail) return sendError(res, 409, `A student with email "${finalEmail}" already exists.`);

    const student = await Student.create({
      name: link.name,
      email: finalEmail,
      password, // hashed by the Student pre-save hook
      rollNo: link.rollNo,
      phone: phone || link.phone || null,
      batchId: link.batchId,
      streamId: link.streamId,
      institutionId: link.institutionId,
      dateOfBirth: dateOfBirth || null,
      gender: gender || null,
      address: address || null,
      city: city || null,
      state: state || null,
      pincode: pincode || null,
      guardianName: guardianName || null,
      guardianPhone: guardianPhone || null,
      previousQualification: previousQualification || null,
    });

    link.isUsed = true;
    link.usedAt = new Date();
    link.studentId = student._id;
    await link.save();

    await recordAudit({
      req,
      action: "student.self_joined",
      resource: "Student",
      resourceId: student._id,
      details: `Student "${student.name}" (roll ${student.rollNo}) completed enrollment via joining link`,
    });

    // Auto-login — same token shape/flow as POST /api/auth/login — so the
    // frontend can drop the student straight into their dashboard.
    const accessToken = generateAccessToken(student._id, "student");
    const refreshToken = generateRefreshToken(student._id, "student");
    await UnifiedRefreshToken.create({
      userId: student._id,
      role: "student",
      token: refreshToken,
      expiresAt: getRefreshTokenExpiry(),
      ipAddress: req.ip || null,
      userAgent: req.headers["user-agent"] || null,
    });
    student.lastLoginAt = new Date();
    await student.save({ validateBeforeSave: false });

    const isProd = process.env.NODE_ENV === "production";
    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return sendSuccess(res, 201, "Enrollment complete", {
      accessToken,
      role: "student",
      redirectTo: "/student/dashboard",
      user: {
        id: student._id,
        name: student.name,
        email: student.email,
        avatar: student.avatar || null,
        stream: student.stream,
        targetRank: student.targetRank,
        focusModeEnabled: student.focusModeEnabled,
      },
    });
  } catch (err) {
    if (err.code === 11000) {
      return sendError(res, 409, "An account with these details already exists.");
    }
    return sendError(res, 500, err.message);
  }
};

// POST /api/admin/joining-links/:id/send-email
// Body: { token } — the raw token the frontend already holds from the
// create/regenerate response. We never store the raw token, so it has to
// be supplied here; we verify it against the stored hash before sending
// anything, so a stale or tampered token can't be used to trigger a send.
const sendJoiningLinkEmailAction = async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) return sendError(res, 400, "token is required.");

    const link = await JoiningLink.findById(req.params.id);
    if (!link) return sendError(res, 404, "Joining link not found.");
    if (!sameInstitution(link, req)) return sendError(res, 403, "Not authorized to act on this joining link.");
    if (hashToken(token) !== link.tokenHash) return sendError(res, 400, "This token no longer matches the current link. Please regenerate.");
    if (link.isUsed) return sendError(res, 400, "This link has already been used.");
    if (link.isRevoked) return sendError(res, 400, "This link has been revoked.");
    if (link.expiresAt < new Date()) return sendError(res, 400, "This link has expired. Please regenerate it first.");
    if (!link.email) return sendError(res, 400, "No email address is on file for this student.");

    const origin = (process.env.CLIENT_ORIGIN || "http://localhost:3000").split(",")[0].trim();
    const joiningUrl = `${origin}/join/${token}`;

    const result = await sendJoiningLinkEmail({
      name: link.name,
      email: link.email,
      joiningUrl,
      institutionName: link.institutionName,
    });

    if (!result.success) return sendError(res, 502, "Failed to send email. Please try again.");

    await recordAudit({
      req,
      action: "joining_link.emailed",
      resource: "JoiningLink",
      resourceId: link._id,
      details: `Emailed joining link to ${link.email} for "${link.name}"`,
    });

    return sendSuccess(res, 200, `Joining link sent to ${link.email}`, {});
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

module.exports = {
  createJoiningLink,
  listJoiningLinks,
  revokeJoiningLink,
  sendJoiningLinkEmailAction,
  validateJoiningLinkPublic,
  submitJoining,
};
