const express = require("express");
const router = express.Router();
const { protect, requireSuperAdmin } = require("../middleware/authMiddleware");
const ctrl = require("../controllers/superAdminController");
const systemCtrl = require("../controllers/systemControlController");
const aiCtrl = require("../controllers/aiControlController");
const securityCtrl = require("../controllers/securityController");
const institutionProfileCtrl = require("../controllers/institutionProfileController");

// Every route here requires a valid super_admin session
router.use(protect, requireSuperAdmin);

// ── Dashboard ────────────────────────────────────────────
router.get("/dashboard", ctrl.getDashboardStats);

// ── Emergency Controls (real) ────────────────────────────
router.get("/system/status", systemCtrl.getSystemStatus);
router.post("/system/freeze", systemCtrl.setFreeze);
router.post("/system/kill-switch", systemCtrl.setKillSwitch);
router.get("/ai-usage", aiCtrl.getAIUsage);
router.get("/system/settings", systemCtrl.getPlatformSettings);
router.put("/system/settings", systemCtrl.updatePlatformSettings);

// ── Institutions ─────────────────────────────────────────
router.get("/institutions", ctrl.getInstitutions);
router.get("/institutions/:id", ctrl.getInstitutionById);
router.post("/institutions", ctrl.createInstitution);
router.put("/institutions/:id", ctrl.updateInstitution);
router.patch("/institutions/:id/status", ctrl.setInstitutionStatus);
router.patch("/institutions/:id/plan", ctrl.changeInstitutionPlan);
router.patch("/institutions/:id/feature", ctrl.toggleInstitutionFeature);
router.post("/institutions/:id/admin/resend-invitation", ctrl.resendInstitutionAdminInvitation);
router.post("/institutions/:id/admin/reset-activation", ctrl.resetInstitutionAdminActivation);
router.post("/institutions/:id/admin/replace", ctrl.replacePrimaryInstitutionAdmin);

// ── Platform-wide Users ──────────────────────────────────
router.get("/users", ctrl.getPlatformUsers);
router.patch("/users/:role/:id/status", ctrl.setUserStatus);
router.post("/users/:role/:id/force-logout", ctrl.forceLogoutUser);
router.post("/users/:role/:id/reset-password", ctrl.resetUserPassword);

// Security — active sessions
router.get("/sessions", ctrl.getActiveSessions);
router.post("/sessions/:id/terminate", ctrl.terminateSession);
router.get("/security/events", securityCtrl.getSecurityEvents);
router.get("/security/policies", securityCtrl.getSecurityPolicies);
router.get("/templates", institutionProfileCtrl.getTemplateCatalog);

// ── Plans (Plans & Features section) ─────────────────────
router.get("/plans", ctrl.getPlans);
router.post("/plans", ctrl.createPlan);
router.put("/plans/:id", ctrl.updatePlan);

// ── Audit Logs (System Logs section) ─────────────────────
router.get("/audit-logs", ctrl.getAuditLogs);

module.exports = router;
