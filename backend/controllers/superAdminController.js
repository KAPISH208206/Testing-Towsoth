const Institution = require("../models/Institution");
const Student = require("../models/Student");
const Faculty = require("../models/Faculty");
const Admin = require("../models/Admin");
const SuperAdmin = require("../models/SuperAdmin");
const AuditLog = require("../models/AuditLog");
const Plan = require("../models/Plan");
const UnifiedRefreshToken = require("../models/UnifiedRefreshToken");
const { sendSuccess, sendError, sendServerError } = require("../utils/apiResponse");
const { recordAudit } = require("../utils/auditLogger");
const { sendWelcomeEmail, sendPasswordResetEmail, sendInstitutionAdminInvitation } = require("../utils/emailService");
const { findAccountByEmail, isValidEmail, MODEL_BY_ROLE } = require("../utils/accounts");
const { revokeAllSessions } = require("../utils/session");
const { pick, KNOWN_FEATURES } = require("../utils/pick");
const { invalidateInstitutionStatus } = require("../middleware/authMiddleware");
const { INSTITUTION_TYPES, normalizeInstitutionType } = require("../utils/institutionTypes");
const { recordSecurityEvent } = require("../utils/securityEvents");
const { generateTempPassword } = require("../utils/passwordPolicy");
const { slugify, createActivationToken, hashActivationToken, institutionLoginUrl, institutionActionUrl, createInstitutionAdminUserId } = require("../utils/institutionIdentity");

// Creates the primary institution administrator with a generated TOW-… user
// ID. Two super admins creating institutions with the same abbreviation can
// pick the same next sequence number; the unique index rejects the loser, and
// it retries with the next free ID instead of failing the whole request.
const createInstitutionAdmin = async (fields) => {
  for (let attempt = 0; attempt < 5; attempt++) {
    const institutionUserId = await createInstitutionAdminUserId(Admin, fields.institutionName);
    try {
      return await Admin.create({ ...fields, institutionUserId });
    } catch (err) {
      const duplicateId = err?.code === 11000 && (err.keyPattern?.institutionUserId || /institutionUserId/.test(err.message || ""));
      if (!duplicateId || attempt === 4) throw err;
    }
  }
};

// institutionId (string) → institution name, for list views.
const getInstitutionNameMap = async () => {
  const institutions = await Institution.find().select("name").lean();
  return new Map(institutions.map((i) => [i._id.toString(), i.name]));
};

// ─────────────────────────────────────────────────────────
//  DASHBOARD
// ─────────────────────────────────────────────────────────
const getDashboardStats = async (req, res) => {
  try {
    const [institutionCount, studentCount, facultyCount, adminCount, recentLogs, allInstitutions] =
      await Promise.all([
        Institution.countDocuments(),
        Student.countDocuments(),
        Faculty.countDocuments(),
        Admin.countDocuments(),
        AuditLog.find().sort({ createdAt: -1 }).limit(10),
        Institution.find().select("createdAt featuresEnabled").sort({ createdAt: 1 }),
      ]);

    const activeInstitutions = await Institution.countDocuments({ status: "active" });
    const suspendedInstitutions = await Institution.countDocuments({ status: "suspended" });

    // Cumulative institution count by month, last 6 months — real, derived
    // from each institution's actual createdAt, not fabricated.
    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleString("en-US", { month: "short" }) });
    }
    const institutionGrowth = months.map(({ key, label }) => {
      const [year, month] = key.split("-").map(Number);
      const cutoff = new Date(year, month + 1, 1); // end of this month
      const count = allInstitutions.filter((inst) => inst.createdAt < cutoff).length;
      return { month: label, count };
    });

    // Real feature-adoption breakdown — % of institutions with each
    // feature actually enabled (Phase 12's requireFeature/toggle data),
    // not a fabricated usage percentage.
    const featureLabels = {
      attendance: "Attendance Tracking",
      timetable: "Timetable Management",
      "ai-scoring": "AI Content Scoring",
      analytics: "Advanced Analytics",
      research: "Research Tracking",
      "custom-integrations": "Custom Integrations",
    };
    const featureAdoption = Object.entries(featureLabels).map(([id, label]) => {
      const enabledCount = allInstitutions.filter((inst) => inst.featuresEnabled?.includes(id)).length;
      const adoption = allInstitutions.length ? Math.round((enabledCount / allInstitutions.length) * 100) : 0;
      return { feature: label, usage: adoption };
    });

    return sendSuccess(res, 200, "Dashboard stats", {
      totalInstitutions: institutionCount,
      activeInstitutions,
      suspendedInstitutions,
      totalUsers: studentCount + facultyCount + adminCount,
      breakdown: { students: studentCount, faculty: facultyCount, admins: adminCount },
      recentActivity: recentLogs,
      institutionGrowth,
      featureAdoption,
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// ─────────────────────────────────────────────────────────
//  INSTITUTIONS
// ─────────────────────────────────────────────────────────
const getInstitutions = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = status ? { status } : {};
    const institutions = await Institution.find(filter).sort({ createdAt: -1 });

    // Was doing 2 count queries PER institution (N+1). Two grouped
    // aggregations gets the same counts in 2 queries total, regardless of
    // how many institutions exist.
    const [studentCounts, facultyCounts, admins] = await Promise.all([
      Student.aggregate([{ $group: { _id: "$institutionId", count: { $sum: 1 } } }]),
      Faculty.aggregate([{ $group: { _id: "$institutionId", count: { $sum: 1 } } }]),
      Admin.find({ isMaster: true }).select("name email institutionId institutionUserId activationStatus isActive").lean(),
    ]);
    const studentCountByInst = new Map(studentCounts.map((c) => [c._id, c.count]));
    const facultyCountByInst = new Map(facultyCounts.map((c) => [c._id, c.count]));
    const adminByInst = new Map(admins.map((admin) => [admin.institutionId, admin]));

    const withCounts = institutions.map((inst) => {
      const obj = inst.toObject();
      const instId = inst._id.toString();
      const activeUsers = (studentCountByInst.get(instId) || 0) + (facultyCountByInst.get(instId) || 0);
      const primaryAdmin = adminByInst.get(instId);

      // Shape to match the Super Admin frontend's Institution contract.
      // storageUsage is genuinely 0 — no file/storage tracking system
      // exists yet, so this is an honest value, not a placeholder.
      return {
        id: obj._id,
        name: obj.name,
        type: obj.type,
        country: obj.country,
        timezone: obj.timezone,
        academicSession: obj.academicSession,
        branding: obj.branding,
        plan: obj.plan,
        featuresEnabled: obj.featuresEnabled,
        activeUsers,
        storageUsage: 0,
        status: obj.status,
        createdDate: obj.createdAt,
        lastModified: obj.updatedAt,
        modifiedBy: obj.modifiedBy,
        adminEmail: obj.adminEmail,
        primaryAdmin: primaryAdmin ? {
          name: primaryAdmin.name,
          email: primaryAdmin.email,
          userId: primaryAdmin.institutionUserId,
          activationStatus: primaryAdmin.activationStatus,
          isActive: primaryAdmin.isActive,
        } : null,
        autoStructureEnabled: obj.autoStructureEnabled,
      };
    });

    return sendSuccess(res, 200, "Institutions retrieved", { institutions: withCounts });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const getInstitutionById = async (req, res) => {
  try {
    const institution = await Institution.findById(req.params.id);
    if (!institution) return sendError(res, 404, "Institution not found.");
    const primaryAdmin = await Admin.findOne({ institutionId: institution._id.toString(), isMaster: true })
      .select("name email institutionUserId activationStatus isActive")
      .lean();
    return sendSuccess(res, 200, "Institution retrieved", { institution, primaryAdmin });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const createInstitution = async (req, res) => {
  let institution = null;
  try {
    const { name, type, country, timezone, academicSession, branding, planId, featuresEnabled, autoStructureEnabled, adminName } = req.body;
    const adminEmail = typeof req.body.adminEmail === "string" ? req.body.adminEmail.trim().toLowerCase() : "";

    if (typeof name !== "string" || !name.trim() || !adminEmail || typeof adminName !== "string" || !adminName.trim()) {
      return sendError(res, 400, "Institution name, admin name, and admin email are required.");
    }
    const institutionType = type === undefined ? "Other" : normalizeInstitutionType(type);
    if (!institutionType) return sendError(res, 400, `Institution type must be one of: ${INSTITUTION_TYPES.join(", ")}.`);
    if (!isValidEmail(adminEmail)) return sendError(res, 400, "Admin email is not a valid email address.");
    if (featuresEnabled !== undefined && (!Array.isArray(featuresEnabled) || featuresEnabled.some((f) => !KNOWN_FEATURES.includes(f)))) {
      return sendError(res, 400, `featuresEnabled must only contain: ${KNOWN_FEATURES.join(", ")}.`);
    }

    // Plan tier (not display name) is what Institution.plan stores.
    let planTier = "starter";
    if (planId) {
      const plan = await Plan.findById(planId);
      if (!plan) return sendError(res, 400, "Selected plan was not found.");
      planTier = plan.tier;
    }

    // Check everything that could make the admin account fail BEFORE the
    // institution exists, so a rejected request never leaves an orphan
    // institution with no admin behind.
    if (await Institution.exists({ name: name.trim() })) {
      return sendError(res, 409, `An institution named "${name.trim()}" already exists.`);
    }
    if (await findAccountByEmail(adminEmail)) {
      return sendError(res, 409, `An account with email "${adminEmail}" already exists.`);
    }

    let slug = slugify(name);
    let slugSuffix = 1;
    while (await Institution.exists({ slug })) slug = `${slugify(name)}-${slugSuffix++}`;

    institution = await Institution.create({
      name: name.trim(), slug, type: institutionType, country, timezone, academicSession, branding,
      plan: planTier,
      featuresEnabled: featuresEnabled || [],
      autoStructureEnabled: !!autoStructureEnabled,
      adminEmail,
      status: "active",
      modifiedBy: req.user?.name || "Super Admin",
    });

    const activationToken = createActivationToken();
    const activationTokenHash = hashActivationToken(activationToken);
    let admin;
    try {
      admin = await createInstitutionAdmin({
        name: adminName.trim(),
        email: adminEmail,
        password: generateTempPassword(),
        institutionName: institution.name,
        institutionId: institution._id.toString(),
        isMaster: true,
        mustChangePassword: false,
        isActive: false,
        activationStatus: "pending",
        activationTokenHash,
        activationTokenExpiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      });
    } catch (adminErr) {
      await Institution.deleteOne({ _id: institution._id });
      throw adminErr;
    }

    const emailResult = await sendInstitutionAdminInvitation({
      name: admin.name,
      email: admin.email,
      userId: admin.institutionUserId,
      institutionName: institution.name,
      loginUrl: institutionLoginUrl(institution.slug),
      activationUrl: institutionActionUrl("/activate", activationToken, institution.slug),
      branding: institution.branding,
    });

    await recordAudit({
      req,
      action: "institution.created",
      resource: "Institution",
      resourceId: institution._id,
      details: `Created institution "${institution.name}" with admin ${adminEmail}`,
    });

    return sendSuccess(res, 201, "Institution created", {
      institution,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        userId: admin.institutionUserId,
        activationStatus: admin.activationStatus,
        loginUrl: institutionLoginUrl(institution.slug),
        emailed: !!emailResult.success && !emailResult.dev,
      },
    });
  } catch (err) {
    if (err.code === 11000) return sendError(res, 409, "An institution or account with these details already exists.");
    return sendServerError(res, err);
  }
};

// Only descriptive fields are editable here — status, plan, and features
// each have their own audited endpoint, and ids/timestamps never change.
const INSTITUTION_EDITABLE = ["name", "tagline", "establishedYear", "type", "address", "website", "email", "phone", "logo", "branding", "country", "timezone", "academicSession", "autoStructureEnabled"];

const updateInstitution = async (req, res) => {
  try {
    const institution = await Institution.findById(req.params.id);
    if (!institution) return sendError(res, 404, "Institution not found.");

    const previousName = institution.name;
    const updates = pick(req.body, INSTITUTION_EDITABLE);
    if (updates.type !== undefined) {
      updates.type = normalizeInstitutionType(updates.type);
      if (!updates.type) return sendError(res, 400, `Institution type must be one of: ${INSTITUTION_TYPES.join(", ")}.`);
    }
    if (updates.name !== undefined && (typeof updates.name !== "string" || !updates.name.trim())) {
      return sendError(res, 400, "Institution name can't be empty.");
    }
    Object.assign(institution, updates, { modifiedBy: req.user?.name || "Super Admin" });
    await institution.save();
    if (institution.name !== previousName) {
      await Admin.updateMany({ institutionId: institution._id.toString() }, { institutionName: institution.name });
    }

    await recordAudit({
      req,
      action: "institution.updated",
      resource: "Institution",
      resourceId: institution._id,
      details: `Updated institution "${institution.name}"`,
    });

    return sendSuccess(res, 200, "Institution updated", { institution });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const setInstitutionStatus = async (req, res) => {
  try {
    const { status } = req.body; // "active" | "suspended" | "archived"
    if (!["active", "suspended", "archived"].includes(status)) {
      return sendError(res, 400, "Invalid status. Must be active, suspended, or archived.");
    }

    const institution = await Institution.findById(req.params.id);
    if (!institution) return sendError(res, 404, "Institution not found.");

    institution.status = status;
    institution.modifiedBy = req.user?.name || "Super Admin";
    await institution.save();
    // Take effect on the institution's users' very next request.
    invalidateInstitutionStatus(institution._id);

    await recordAudit({
      req,
      action: `institution.${status}`,
      resource: "Institution",
      resourceId: institution._id,
      details: `Set institution "${institution.name}" status to ${status}`,
      status: status === "suspended" ? "warning" : "success",
    });

    return sendSuccess(res, 200, `Institution ${status}`, { institution });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const changeInstitutionPlan = async (req, res) => {
  try {
    const { planId } = req.body;
    if (!planId) return sendError(res, 400, "planId is required.");
    const plan = await Plan.findById(planId);
    if (!plan) return sendError(res, 404, "Plan not found.");

    const institution = await Institution.findById(req.params.id);
    if (!institution) return sendError(res, 404, "Institution not found.");

    const previousPlan = institution.plan;
    // Institution.plan stores the plan tier (starter/pro/enterprise), not
    // the display name — writing plan.name failed enum validation.
    institution.plan = plan.tier;
    institution.modifiedBy = req.user?.name || "Super Admin";
    await institution.save();

    await recordAudit({
      req,
      action: "institution.plan_changed",
      resource: "Institution",
      resourceId: institution._id,
      details: `Changed institution "${institution.name}" plan from "${previousPlan}" to "${plan.name}"`,
    });

    return sendSuccess(res, 200, "Institution plan changed", { institution });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const toggleInstitutionFeature = async (req, res) => {
  try {
    const { feature } = req.body;
    if (!KNOWN_FEATURES.includes(feature)) return sendError(res, 400, `feature must be one of: ${KNOWN_FEATURES.join(", ")}.`);

    const institution = await Institution.findById(req.params.id);
    if (!institution) return sendError(res, 404, "Institution not found.");

    const hasFeature = institution.featuresEnabled.includes(feature);
    institution.featuresEnabled = hasFeature
      ? institution.featuresEnabled.filter((f) => f !== feature)
      : [...institution.featuresEnabled, feature];
    institution.modifiedBy = req.user?.name || "Super Admin";
    await institution.save();

    await recordAudit({
      req,
      action: hasFeature ? "institution.feature_disabled" : "institution.feature_enabled",
      resource: "Institution",
      resourceId: institution._id,
      details: `${hasFeature ? "Disabled" : "Enabled"} feature "${feature}" for institution "${institution.name}"`,
    });

    return sendSuccess(res, 200, "Feature toggled", { institution });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const sendAdminInvitation = async (req, res, reset = false) => {
  try {
    const institution = await Institution.findById(req.params.id);
    if (!institution) return sendError(res, 404, "Institution not found.");
    const admin = await Admin.findOne({ institutionId: institution._id.toString(), isMaster: true })
      .select("+activationTokenHash +activationTokenExpiresAt");
    if (!admin) return sendError(res, 404, "Primary institution administrator not found.");
    if (admin.activationStatus === "active" && !reset) {
      return sendError(res, 409, "This administrator has already activated the account.");
    }

    const activationToken = createActivationToken();
    admin.activationStatus = "pending";
    admin.isActive = false;
    admin.activationTokenHash = hashActivationToken(activationToken);
    admin.activationTokenExpiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    // Re-activation means the current credentials stop working immediately.
    admin.sessionsInvalidatedAt = new Date();
    await admin.save({ validateBeforeSave: false });
    await revokeAllSessions(admin._id, "admin");

    const emailResult = await sendInstitutionAdminInvitation({
      name: admin.name,
      email: admin.email,
      userId: admin.institutionUserId,
      institutionName: institution.name,
      loginUrl: institutionLoginUrl(institution.slug),
      activationUrl: institutionActionUrl("/activate", activationToken, institution.slug),
      branding: institution.branding,
    });
    await recordAudit({
      req,
      action: reset ? "institution.admin_activation_reset" : "institution.admin_invitation_resent",
      resource: "Admin",
      resourceId: admin._id,
      details: `${reset ? "Reset activation for" : "Resent invitation to"} institution administrator ${admin.email}`,
      status: "warning",
    });
    return sendSuccess(res, 200, emailResult.success ? "Invitation sent." : "Invitation prepared, but email delivery is not configured.", {
      emailed: !!emailResult.success && !emailResult.dev,
      userId: admin.institutionUserId,
      email: admin.email,
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const resendInstitutionAdminInvitation = (req, res) => sendAdminInvitation(req, res, false);
const resetInstitutionAdminActivation = (req, res) => sendAdminInvitation(req, res, true);

const replacePrimaryInstitutionAdmin = async (req, res) => {
  let newAdmin = null;
  let oldAdmin = null;
  let oldDeactivated = false;
  try {
    const { name, email } = req.body;
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!name?.trim() || !isValidEmail(normalizedEmail)) {
      return sendError(res, 400, "Administrator name and a valid email are required.");
    }
    const institution = await Institution.findById(req.params.id);
    if (!institution) return sendError(res, 404, "Institution not found.");
    const existingAccount = await findAccountByEmail(normalizedEmail);
    if (existingAccount) return sendError(res, 409, "An account with this email already exists.");
    oldAdmin = await Admin.findOne({ institutionId: institution._id.toString(), isMaster: true });
    if (!oldAdmin) return sendError(res, 404, "Primary institution administrator not found.");

    const activationToken = createActivationToken();
    newAdmin = await createInstitutionAdmin({
      name: name.trim(),
      email: normalizedEmail,
      password: generateTempPassword(),
      institutionName: institution.name,
      institutionId: institution._id.toString(),
      isMaster: true,
      isActive: false,
      activationStatus: "pending",
      activationTokenHash: hashActivationToken(activationToken),
      activationTokenExpiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
    });

    oldAdmin.isMaster = false;
    oldAdmin.isActive = false;
    oldAdmin.platformSuspended = true;
    oldAdmin.sessionsInvalidatedAt = new Date();
    await oldAdmin.save({ validateBeforeSave: false });
    oldDeactivated = true;
    await revokeAllSessions(oldAdmin._id, "admin");

    // The institution's contact address follows the primary administrator.
    await Institution.updateOne({ _id: institution._id }, { $set: { adminEmail: newAdmin.email } });

    const emailResult = await sendInstitutionAdminInvitation({
      name: newAdmin.name,
      email: newAdmin.email,
      userId: newAdmin.institutionUserId,
      institutionName: institution.name,
      loginUrl: institutionLoginUrl(institution.slug),
      activationUrl: institutionActionUrl("/activate", activationToken, institution.slug),
      branding: institution.branding,
    });
    await recordAudit({
      req,
      action: "institution.primary_admin_replaced",
      resource: "Institution",
      resourceId: institution._id,
      details: `Replaced primary administrator ${oldAdmin.email} with ${newAdmin.email}`,
      status: "warning",
    });
    return sendSuccess(res, 201, "Primary administrator replaced. Activation invitation sent.", {
      admin: { id: newAdmin._id, name: newAdmin.name, email: newAdmin.email, userId: newAdmin.institutionUserId, emailed: !!emailResult.success && !emailResult.dev },
    });
  } catch (err) {
    // Never leave an institution without a usable primary administrator:
    // if the old one was already switched off, put it back before removing
    // the half-created replacement.
    if (oldDeactivated && oldAdmin?._id) {
      await Admin.updateOne(
        { _id: oldAdmin._id },
        { $set: { isMaster: true, isActive: true, platformSuspended: false } }
      ).catch(() => {});
    }
    if (newAdmin?._id) await Admin.deleteOne({ _id: newAdmin._id }).catch(() => {});
    return sendServerError(res, err);
  }
};

// ─────────────────────────────────────────────────────────
const getPlatformUsers = async (req, res) => {
  try {
    const { role } = req.query; // optional filter: student|faculty|admin|super_admin

    const [students, faculty, admins, superAdmins] = await Promise.all([
      role && role !== "student" ? [] : Student.find().select("-password"),
      role && role !== "faculty" ? [] : Faculty.find().select("-password"),
      role && role !== "admin" ? [] : Admin.find().select("-password"),
      role && role !== "super_admin" ? [] : SuperAdmin.find().select("-password"),
    ]);

    const MS_PER_DAY = 24 * 60 * 60 * 1000;

    // status: "suspended" if explicitly deactivated by an admin (isActive: false),
    // "inactive" if the account has never logged in OR hasn't logged in for 30+
    // days, otherwise "active". This is a real, derivable distinction — not a
    // placeholder — since lastLoginAt is genuinely tracked on every login.
    const deriveStatus = (doc) => {
      if (!doc.isActive || doc.platformSuspended) return "suspended";
      if (!doc.lastLoginAt) return "inactive";
      const daysSinceLogin = (Date.now() - new Date(doc.lastLoginAt).getTime()) / MS_PER_DAY;
      return daysSinceLogin > 30 ? "inactive" : "active";
    };

    // activityLevel: derived from login recency. Genuinely meaningful once
    // real login timestamps accumulate, not a random/fake assignment.
    const deriveActivityLevel = (doc) => {
      if (!doc.lastLoginAt) return "low";
      const daysSinceLogin = (Date.now() - new Date(doc.lastLoginAt).getTime()) / MS_PER_DAY;
      if (daysSinceLogin <= 3) return "high";
      if (daysSinceLogin <= 14) return "medium";
      return "low";
    };

    // Only Admin documents carry institutionName; resolve every user's
    // institution from the real Institution records instead.
    const institutionNameById = await getInstitutionNameMap();
    const normalise = (docs, roleLabel) =>
      docs.map((d) => ({
        id: d._id,
        name: d.name,
        email: d.email,
        role: roleLabel,
        status: deriveStatus(d),
        activityLevel: deriveActivityLevel(d),
        lastLogin: d.lastLoginAt,
        createdDate: d.createdAt,
        institution: roleLabel === "super_admin" ? "Platform" : institutionNameById.get(d.institutionId) || d.institutionName || null,
        institutionId: d.institutionId || null,
      }));

    const users = [
      ...normalise(students, "student"),
      ...normalise(faculty, "faculty"),
      ...normalise(admins, "admin"),
      ...normalise(superAdmins, "super_admin"),
    ];

    return sendSuccess(res, 200, "Platform users retrieved", { users, total: users.length });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// ─────────────────────────────────────────────────────────
//  SECURITY — active sessions (real, from UnifiedRefreshToken)
// ─────────────────────────────────────────────────────────

// GET /api/super-admin/sessions
const getActiveSessions = async (req, res) => {
  try {
    const sessions = await UnifiedRefreshToken.find({
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    }).sort({ updatedAt: -1 });

    if (sessions.length === 0) return sendSuccess(res, 200, "Active sessions retrieved", { sessions: [] });

    const idsByRole = { student: [], faculty: [], admin: [], super_admin: [] };
    sessions.forEach((s) => idsByRole[s.role]?.push(s.userId));

    const [students, faculty, admins, superAdmins, institutionNameById] = await Promise.all([
      idsByRole.student.length ? Student.find({ _id: { $in: idsByRole.student } }).select("name email institutionId") : [],
      idsByRole.faculty.length ? Faculty.find({ _id: { $in: idsByRole.faculty } }).select("name email institutionId") : [],
      idsByRole.admin.length ? Admin.find({ _id: { $in: idsByRole.admin } }).select("name email institutionName institutionId") : [],
      idsByRole.super_admin.length ? SuperAdmin.find({ _id: { $in: idsByRole.super_admin } }).select("name email") : [],
      getInstitutionNameMap(),
    ]);

    const userById = new Map();
    for (const u of students) userById.set(u._id.toString(), u);
    for (const u of faculty) userById.set(u._id.toString(), u);
    for (const u of admins) userById.set(u._id.toString(), u);
    for (const u of superAdmins) userById.set(u._id.toString(), u);

    // A session can outlive its user (account deleted while still logged
    // in elsewhere) — skip rather than show a broken row.
    const shaped = sessions
      .map((s) => {
        const user = userById.get(s.userId.toString());
        if (!user) return null;
        return {
          id: s._id,
          userId: s.userId,
          role: s.role,
          name: user.name,
          email: user.email,
          institution: s.role === "super_admin" ? "Platform" : institutionNameById.get(user.institutionId) || user.institutionName || null,
          ipAddress: s.ipAddress || "Unknown",
          userAgent: s.userAgent || "Unknown device",
          startTime: s.startedAt || s.createdAt,
          lastActivity: s.lastUsedAt || s.createdAt,
        };
      })
      .filter(Boolean);

    return sendSuccess(res, 200, "Active sessions retrieved", { sessions: shaped });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// POST /api/super-admin/sessions/:id/terminate
// Ends exactly the one session clicked — distinct from forceLogoutUser,
// which intentionally revokes every session for a user (used from the
// Users section). A row-level "Terminate" button in a sessions table
// implies ending that one row, not silently logging the user out
// everywhere else too.
const terminateSession = async (req, res) => {
  try {
    const session = await UnifiedRefreshToken.findById(req.params.id);
    if (!session) return sendError(res, 404, "Session not found.");
    if (session.isRevoked) return sendError(res, 400, "This session is already ended.");

    session.isRevoked = true;
    await session.save();

    await recordAudit({
      req,
      action: "session.terminated",
      resource: session.role,
      resourceId: session.userId,
      details: `Terminated one active session for ${session.role} ${session.userId}`,
    });

    return sendSuccess(res, 200, "Session terminated.");
  } catch (err) {
    return sendServerError(res, err);
  }
};

// A super admin must never be able to lock the platform out of its only
// oversight role — not by suspending themselves, nor the last active one.
const guardSuperAdminLockout = async (req, role, id, action) => {
  if (role !== "super_admin") return null;
  if (id === req.user._id.toString()) return `You can't ${action} your own account from here.`;
  const othersActive = await SuperAdmin.countDocuments({ _id: { $ne: id }, isActive: true });
  if (othersActive === 0) return `You can't ${action} the last active super admin.`;
  return null;
};

const setUserStatus = async (req, res) => {
  try {
    const { role, id } = req.params;
    const { isActive, reason } = req.body;
    if (typeof isActive !== "boolean") return sendError(res, 400, "isActive must be true or false.");

    const Model = MODEL_BY_ROLE[role];
    if (!Model) return sendError(res, 400, "Invalid role.");

    const user = await Model.findById(id);
    if (!user) return sendError(res, 404, "User not found.");
    if (!isActive) {
      const blocked = await guardSuperAdminLockout(req, role, id, "suspend");
      if (blocked) return sendError(res, 409, blocked);
    }

    if (role === "super_admin") {
      user.isActive = isActive;
    } else {
      // Platform-level hold the institution can't override. Reactivating
      // from here restores the account fully.
      user.platformSuspended = !isActive;
      if (isActive) user.isActive = true;
    }
    await user.save();

    // Suspending also ends every session immediately (access tokens are
    // already rejected by protect() through the isActive check).
    if (!isActive) await revokeAllSessions(user._id, role);

    const detailParts = [`${isActive ? "Activated" : "Suspended"} ${role} "${user.name}" (${user.email})`];
    if (!isActive && reason) detailParts.push(`Reason: ${reason}`);

    await recordAudit({
      req,
      action: isActive ? "user.activated" : "user.suspended",
      resource: role,
      resourceId: user._id,
      details: detailParts.join(" — "),
      status: isActive ? "success" : "warning",
    });

    return sendSuccess(res, 200, `User ${isActive ? "activated" : "suspended"}`, {
      user: { id: user._id, name: user.name, email: user.email, isActive: user.isActive && !user.platformSuspended },
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

const forceLogoutUser = async (req, res) => {
  try {
    const { role, id } = req.params;
    const Model = MODEL_BY_ROLE[role];
    if (!Model) return sendError(res, 400, "Invalid role.");
    if (role === "super_admin" && id === req.user._id.toString()) {
      return sendError(res, 409, "Use Log out to end your own session.");
    }
    const user = await Model.findById(id).select("name email institutionId");
    if (!user) return sendError(res, 404, "User not found.");

    await revokeAllSessions(user._id, role);
    // Also invalidates access tokens already issued (up to 15 min left).
    await Model.updateOne({ _id: user._id }, { sessionsInvalidatedAt: new Date() });
    recordSecurityEvent(req, { type: "sessions_revoked", severity: "medium", outcome: "completed", email: user.email, role, userId: user._id, institutionId: user.institutionId, detail: `Force-logged-out by super admin ${req.user.email}` });

    await recordAudit({
      req,
      action: "user.force_logout",
      resource: role,
      resourceId: id,
      details: `Force-logged-out ${role} "${user.name}" (${user.email}) from all sessions`,
    });

    return sendSuccess(res, 200, "User has been logged out of all sessions.");
  } catch (err) {
    return sendServerError(res, err);
  }
};

const resetUserPassword = async (req, res) => {
  try {
    const { role, id } = req.params;
    const Model = MODEL_BY_ROLE[role];
    if (!Model) return sendError(res, 400, "Invalid role.");
    if (role === "super_admin" && id === req.user._id.toString()) {
      return sendError(res, 409, "Use Change Password to change your own password.");
    }

    const user = await Model.findById(id).select("+password");
    if (!user) return sendError(res, 404, "User not found.");

    const tempPassword = generateTempPassword();
    user.password = tempPassword; // pre-save hook hashes this on every model
    user.mustChangePassword = true;
    user.sessionsInvalidatedAt = new Date();
    await user.save();
    await revokeAllSessions(user._id, role);
    recordSecurityEvent(req, { type: "password_reset", severity: "medium", outcome: "completed", email: user.email, role, userId: user._id, institutionId: user.institutionId, detail: `Password reset by super admin ${req.user.email}; must be changed at next sign-in` });

    const emailResult = await sendPasswordResetEmail({ name: user.name, email: user.email, newPassword: tempPassword });

    await recordAudit({
      req,
      action: "user.password_reset",
      resource: role,
      resourceId: user._id,
      details: `Reset password for ${role} "${user.name}" (${user.email})`,
      status: "warning",
    });

    // The temporary password is also returned to the super admin (shown
    // once in the UI) so the account is recoverable even when email isn't
    // configured or delivery fails. It only works until the user sets a
    // new password on first login.
    return sendSuccess(res, 200, emailResult.success
      ? "Password reset. The temporary password was emailed to the user."
      : "Password reset, but the email could not be sent — share the temporary password securely.", {
      temporaryPassword: tempPassword,
      emailed: !!emailResult.success && !emailResult.dev,
    });
  } catch (err) {
    return sendServerError(res, err);
  }
};

// ─────────────────────────────────────────────────────────
//  AUDIT LOGS
// ─────────────────────────────────────────────────────────
const getAuditLogs = async (req, res) => {
  try {
    const { role, status, limit = 100 } = req.query;
    const filter = {};
    if (role) filter.actorRole = role;
    if (status) filter.status = status;

    const docs = await AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(Math.max(parseInt(limit, 10) || 100, 1), 500));

    // Shape to exactly match the Super Admin frontend's AuditLog contract:
    // { id, timestamp, user, action, resource, details, ipAddress, status }
    const logs = docs.map((d) => ({
      id: d._id,
      timestamp: d.createdAt,
      user: d.actorName,
      role: d.actorRole,
      action: d.action,
      resource: d.resourceId ? `${d.resource} #${d.resourceId}` : d.resource,
      details: d.details,
      ipAddress: d.ipAddress || "—",
      status: d.status,
    }));

    return sendSuccess(res, 200, "Audit logs retrieved", { logs, total: logs.length });
  } catch (err) {
    return sendServerError(res, err);
  }
};

module.exports = {
  getDashboardStats,
  getInstitutions,
  getInstitutionById,
  createInstitution,
  updateInstitution,
  setInstitutionStatus,
  changeInstitutionPlan,
  toggleInstitutionFeature,
  resendInstitutionAdminInvitation,
  resetInstitutionAdminActivation,
  replacePrimaryInstitutionAdmin,
  getPlatformUsers,
  setUserStatus,
  forceLogoutUser,
  resetUserPassword,
  getActiveSessions,
  terminateSession,
  getAuditLogs,
  getPlans,
  createPlan,
  updatePlan,
};

// ─────────────────────────────────────────────────────────
//  PLANS (Plans & Features section)
// ─────────────────────────────────────────────────────────
// Plans carry a string `id` (the Super Admin UI keys and selects by it);
// `_id` is kept for existing API clients.
const shapePlan = (plan) => {
  const obj = plan.toObject ? plan.toObject() : plan;
  delete obj.__v;
  return { ...obj, id: obj._id.toString() };
};

async function getPlans(req, res) {
  try {
    const plans = await Plan.find().sort({ price: 1 });
    return sendSuccess(res, 200, "Plans retrieved", { plans: plans.map(shapePlan) });
  } catch (err) {
    return sendServerError(res, err);
  }
}

// A plan's feature list: trimmed, non-empty strings, no duplicates
// (case-insensitive), bounded. Returns { features } or { error }.
const MAX_PLAN_FEATURES = 50;
const normalizePlanFeatures = (features) => {
  if (!Array.isArray(features)) return { error: "features must be a list of feature names." };
  const seen = new Set();
  const out = [];
  for (const raw of features) {
    if (typeof raw !== "string") return { error: "Each feature must be text." };
    const feature = raw.trim();
    if (!feature) continue;
    if (feature.length > 60) return { error: "Each feature name must be 60 characters or fewer." };
    const key = feature.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(feature);
  }
  if (out.length > MAX_PLAN_FEATURES) return { error: `A plan can list at most ${MAX_PLAN_FEATURES} features.` };
  return { features: out };
};

async function createPlan(req, res) {
  try {
    const { name, tier, price, userLimit, storageLimit, features } = req.body;
    if (typeof name !== "string" || !name.trim() || price === undefined) {
      return sendError(res, 400, "Plan name and price are required.");
    }
    const normalized = normalizePlanFeatures(features ?? []);
    if (normalized.error) return sendError(res, 400, normalized.error);

    const plan = await Plan.create({
      name: name.trim(), tier, price, userLimit, storageLimit,
      features: normalized.features,
      status: "active",
    });

    await recordAudit({
      req,
      action: "plan.created",
      resource: "Plan",
      resourceId: plan._id,
      details: `Created plan "${name}" (${tier}, $${price})`,
    });

    return sendSuccess(res, 201, "Plan created", { plan: shapePlan(plan) });
  } catch (err) {
    return sendServerError(res, err);
  }
}

async function updatePlan(req, res) {
  try {
    const plan = await Plan.findById(req.params.id);
    if (!plan) return sendError(res, 404, "Plan not found.");

    const updates = pick(req.body, ["name", "tier", "price", "userLimit", "storageLimit", "features", "status"]);
    if (updates.name !== undefined && (typeof updates.name !== "string" || !updates.name.trim())) {
      return sendError(res, 400, "Plan name can't be empty.");
    }
    if (updates.features !== undefined) {
      const normalized = normalizePlanFeatures(updates.features);
      if (normalized.error) return sendError(res, 400, normalized.error);
      updates.features = normalized.features;
    }
    Object.assign(plan, updates);
    await plan.save();

    await recordAudit({
      req,
      action: "plan.updated",
      resource: "Plan",
      resourceId: plan._id,
      details: `Updated plan "${plan.name}"`,
    });

    return sendSuccess(res, 200, "Plan updated", { plan: shapePlan(plan) });
  } catch (err) {
    return sendServerError(res, err);
  }
}
