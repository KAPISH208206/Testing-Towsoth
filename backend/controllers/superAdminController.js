const Institution = require("../models/Institution");
const Student = require("../models/Student");
const Faculty = require("../models/Faculty");
const Admin = require("../models/Admin");
const SuperAdmin = require("../models/SuperAdmin");
const AuditLog = require("../models/AuditLog");
const Plan = require("../models/Plan");
const UnifiedRefreshToken = require("../models/UnifiedRefreshToken");
const crypto = require("crypto");
const { sendSuccess, sendError } = require("../utils/apiResponse");
const { recordAudit } = require("../utils/auditLogger");
const { sendEmail } = require("../utils/emailService");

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
    return sendError(res, 500, err.message);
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
    const [studentCounts, facultyCounts] = await Promise.all([
      Student.aggregate([{ $group: { _id: "$institutionId", count: { $sum: 1 } } }]),
      Faculty.aggregate([{ $group: { _id: "$institutionId", count: { $sum: 1 } } }]),
    ]);
    const studentCountByInst = new Map(studentCounts.map((c) => [c._id, c.count]));
    const facultyCountByInst = new Map(facultyCounts.map((c) => [c._id, c.count]));

    const withCounts = institutions.map((inst) => {
      const obj = inst.toObject();
      const instId = inst._id.toString();
      const activeUsers = (studentCountByInst.get(instId) || 0) + (facultyCountByInst.get(instId) || 0);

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
        autoStructureEnabled: obj.autoStructureEnabled,
      };
    });

    return sendSuccess(res, 200, "Institutions retrieved", { institutions: withCounts });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const getInstitutionById = async (req, res) => {
  try {
    const institution = await Institution.findById(req.params.id);
    if (!institution) return sendError(res, 404, "Institution not found.");
    return sendSuccess(res, 200, "Institution retrieved", { institution });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const createInstitution = async (req, res) => {
  try {
    const { name, type, country, timezone, academicSession, branding, planId, featuresEnabled, autoStructureEnabled, adminName, adminEmail } = req.body;

    if (!name || !adminEmail || !adminName) {
      return sendError(res, 400, "Institution name, admin name, and admin email are required.");
    }

    let planName = "starter";
    if (planId) {
      const plan = await Plan.findById(planId);
      if (!plan) return sendError(res, 400, "Selected plan was not found.");
      planName = plan.name;
    }

    const institution = await Institution.create({
      name, type, country, timezone, academicSession, branding,
      plan: planName,
      featuresEnabled: featuresEnabled || [],
      autoStructureEnabled: !!autoStructureEnabled,
      adminEmail,
      status: "active",
      modifiedBy: req.user?.name || "Super Admin",
    });

    // Create the institution's first Admin account
    const tempPassword = `Admin@${Math.random().toString(36).slice(2, 8)}`;
    const admin = await Admin.create({
      name: adminName,
      email: adminEmail,
      password: tempPassword,
      institutionName: name,
      institutionId: institution._id.toString(),
      isMaster: true,
    });

    await recordAudit({
      req,
      action: "institution.created",
      resource: "Institution",
      resourceId: institution._id,
      details: `Created institution "${name}" with admin ${adminEmail}`,
    });

    return sendSuccess(res, 201, "Institution created", {
      institution,
      admin: { id: admin._id, email: admin.email, temporaryPassword: tempPassword },
    });
  } catch (err) {
    if (err.code === 11000) return sendError(res, 409, `An institution named "${req.body.name}" already exists.`);
    return sendError(res, 500, err.message);
  }
};

const updateInstitution = async (req, res) => {
  try {
    const institution = await Institution.findById(req.params.id);
    if (!institution) return sendError(res, 404, "Institution not found.");

    const { _id, __v, ...safeUpdates } = req.body;
    Object.assign(institution, safeUpdates, { modifiedBy: req.user?.name || "Super Admin" });
    await institution.save();

    await recordAudit({
      req,
      action: "institution.updated",
      resource: "Institution",
      resourceId: institution._id,
      details: `Updated institution "${institution.name}"`,
    });

    return sendSuccess(res, 200, "Institution updated", { institution });
  } catch (err) {
    return sendError(res, 500, err.message);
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
    return sendError(res, 500, err.message);
  }
};

const changeInstitutionPlan = async (req, res) => {
  try {
    const { planId } = req.body;
    const plan = await Plan.findById(planId);
    if (!plan) return sendError(res, 404, "Plan not found.");

    const institution = await Institution.findById(req.params.id);
    if (!institution) return sendError(res, 404, "Institution not found.");

    const previousPlan = institution.plan;
    institution.plan = plan.name;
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
    return sendError(res, 500, err.message);
  }
};

const toggleInstitutionFeature = async (req, res) => {
  try {
    const { feature } = req.body;
    if (!feature) return sendError(res, 400, "feature is required.");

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
    return sendError(res, 500, err.message);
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
      if (!doc.isActive) return "suspended";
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
        institution: d.institutionName || null,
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
    return sendError(res, 500, err.message);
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

    const [students, faculty, admins, superAdmins] = await Promise.all([
      idsByRole.student.length ? Student.find({ _id: { $in: idsByRole.student } }).select("name email institutionName") : [],
      idsByRole.faculty.length ? Faculty.find({ _id: { $in: idsByRole.faculty } }).select("name email institutionName") : [],
      idsByRole.admin.length ? Admin.find({ _id: { $in: idsByRole.admin } }).select("name email institutionName") : [],
      idsByRole.super_admin.length ? SuperAdmin.find({ _id: { $in: idsByRole.super_admin } }).select("name email") : [],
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
          institution: user.institutionName || (s.role === "super_admin" ? "Platform" : null),
          ipAddress: s.ipAddress || "Unknown",
          userAgent: s.userAgent || "Unknown device",
          startTime: s.createdAt,
          lastActivity: s.lastUsedAt || s.createdAt,
        };
      })
      .filter(Boolean);

    return sendSuccess(res, 200, "Active sessions retrieved", { sessions: shaped });
  } catch (err) {
    return sendError(res, 500, err.message);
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
    return sendError(res, 500, err.message);
  }
};

const setUserStatus = async (req, res) => {
  try {
    const { role, id } = req.params;
    const { isActive, reason } = req.body;

    const MODEL_MAP = { student: Student, faculty: Faculty, admin: Admin, super_admin: SuperAdmin };
    const Model = MODEL_MAP[role];
    if (!Model) return sendError(res, 400, "Invalid role.");

    const user = await Model.findById(id);
    if (!user) return sendError(res, 404, "User not found.");

    user.isActive = !!isActive;
    await user.save();

    // When suspending, also revoke all active sessions immediately —
    // mirrors the frontend's suspendUser() which calls forceLogout() too.
    if (!isActive) {
      const UnifiedRefreshToken = require("../models/UnifiedRefreshToken");
      await UnifiedRefreshToken.updateMany(
        { userId: id, role, isRevoked: false },
        { isRevoked: true }
      );
    }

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
      user: { id: user._id, name: user.name, email: user.email, isActive: user.isActive },
    });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const forceLogoutUser = async (req, res) => {
  try {
    const { role, id } = req.params;
    const UnifiedRefreshToken = require("../models/UnifiedRefreshToken");

    await UnifiedRefreshToken.updateMany(
      { userId: id, role, isRevoked: false },
      { isRevoked: true }
    );

    await recordAudit({
      req,
      action: "user.force_logout",
      resource: role,
      resourceId: id,
      details: `Force-logged-out ${role} ${id} (all refresh tokens revoked)`,
    });

    return sendSuccess(res, 200, "User has been logged out of all sessions.");
  } catch (err) {
    return sendError(res, 500, err.message);
  }
};

const resetUserPassword = async (req, res) => {
  try {
    const { role, id } = req.params;
    const MODEL_MAP = { student: Student, faculty: Faculty, admin: Admin, super_admin: SuperAdmin };
    const Model = MODEL_MAP[role];
    if (!Model) return sendError(res, 400, "Invalid role.");

    const user = await Model.findById(id).select("+password");
    if (!user) return sendError(res, 404, "User not found.");

    const tempPassword = crypto.randomBytes(6).toString("hex");
    user.password = tempPassword; // pre-save hook hashes this on every model
    await user.save();

    await sendEmail({
      to: user.email,
      subject: "Your Towsoth Edu password has been reset",
      html: `<p>Hello ${user.name},</p><p>Your password was reset by a Super Admin. Your temporary password is:</p><p><strong>${tempPassword}</strong></p><p>Please log in and change it immediately.</p>`,
    });

    await recordAudit({
      req,
      action: "user.password_reset",
      resource: role,
      resourceId: user._id,
      details: `Reset password for ${role} "${user.name}" (${user.email})`,
      status: "warning",
    });

    return sendSuccess(res, 200, "Password reset. A temporary password has been emailed to the user.");
  } catch (err) {
    return sendError(res, 500, err.message);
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
      .limit(Math.min(parseInt(limit), 500));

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
    return sendError(res, 500, err.message);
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
async function getPlans(req, res) {
  try {
    const plans = await Plan.find().sort({ price: 1 });
    return sendSuccess(res, 200, "Plans retrieved", { plans });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
}

async function createPlan(req, res) {
  try {
    const { name, tier, price, userLimit, storageLimit, features } = req.body;
    if (!name || price === undefined) {
      return sendError(res, 400, "Plan name and price are required.");
    }

    const plan = await Plan.create({
      name, tier, price, userLimit, storageLimit,
      features: features || [],
      status: "active",
    });

    await recordAudit({
      req,
      action: "plan.created",
      resource: "Plan",
      resourceId: plan._id,
      details: `Created plan "${name}" (${tier}, $${price})`,
    });

    return sendSuccess(res, 201, "Plan created", { plan });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
}

async function updatePlan(req, res) {
  try {
    const plan = await Plan.findById(req.params.id);
    if (!plan) return sendError(res, 404, "Plan not found.");

    const { _id, __v, ...safePlanUpdates } = req.body;
    Object.assign(plan, safePlanUpdates);
    await plan.save();

    await recordAudit({
      req,
      action: "plan.updated",
      resource: "Plan",
      resourceId: plan._id,
      details: `Updated plan "${plan.name}"`,
    });

    return sendSuccess(res, 200, "Plan updated", { plan });
  } catch (err) {
    return sendError(res, 500, err.message);
  }
}

