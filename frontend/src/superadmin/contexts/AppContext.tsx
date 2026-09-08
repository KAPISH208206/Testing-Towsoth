import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import {
  AuditProvider,
  InstitutionsProvider,
  PlansProvider,
  SystemProvider,
  ToastsProvider,
  UsersProvider,
} from "./domainProviders";
import { superAdminApi } from "../services/apiClient";
import type {
  AppEnvironment,
  AuditLog,
  Institution,
  NewInstitutionData,
  Plan,
  ToastNotification,
  User,
} from "../types/domain";

export type {
  AppEnvironment,
  AuditLog,
  Institution,
  NewInstitutionData,
  Plan,
  ToastNotification,
  User,
} from "../types/domain";

interface AppContextType {
  // Loading/error state for the initial fetch from the backend
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;

  // Data State
  institutions: Institution[];
  users: User[];
  plans: Plan[];
  auditLogs: AuditLog[];

  // Institution Actions — all real backend calls now
  createInstitution: (data: NewInstitutionData) => Promise<string | null>;
  updateInstitution: (id: string, updates: Partial<Institution>) => Promise<void>;
  suspendInstitution: (id: string, reason: string) => Promise<void>;
  resumeInstitution: (id: string) => Promise<void>;
  archiveInstitution: (id: string) => Promise<void>;
  changeInstitutionPlan: (id: string, planId: string) => Promise<void>;
  toggleInstitutionFeature: (id: string, feature: string) => Promise<void>;

  // User Actions — all real backend calls now
  updateUser: (id: string, updates: Partial<User>) => Promise<void>;
  suspendUser: (id: string, reason: string) => Promise<void>;
  activateUser: (id: string) => Promise<void>;
  forceLogout: (id: string) => Promise<void>;
  resetUserPassword: (id: string) => Promise<void>;

  // Plan Actions — all real backend calls now
  createPlan: (plan: Omit<Plan, "id">) => Promise<void>;
  updatePlan: (id: string, updates: Partial<Plan>) => Promise<void>;

  // Audit Actions (client-side toast trail; server already records its own audit log per action)
  addAuditLog: (log: Omit<AuditLog, "id" | "timestamp">) => void;

  // Toast Notifications
  toasts: ToastNotification[];
  addToast: (toast: Omit<ToastNotification, "id">) => void;
  removeToast: (id: string) => void;

  // Global State
  currentUser: string;
  environment: AppEnvironment;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

// ==================== PROVIDER ====================

export function AppProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [currentUser] = useState("admin@platform.com");
  const [environment] = useState<AppEnvironment>("production");

  // ==================== INITIAL LOAD ====================
  // institutions, users, plans, and audit logs are all fetched live from
  // the real backend. IDs are genuine MongoDB ObjectId strings end-to-end —
  // no numeric-id casting anywhere (that temporary boundary has been
  // removed now that Institution/User/Plan/AuditLog all declare id: string).

  const loadAll = async (cancelledRef?: { current: boolean }) => {
    setIsLoading(true);
    setError(null);

    try {
      const [institutionsRes, usersRes, plansRes, auditLogsRes] = await Promise.all([
        superAdminApi.get<{ data: { institutions: Institution[] } }>("/institutions"),
        superAdminApi.get<{ data: { users: User[] } }>("/users"),
        superAdminApi.get<{ data: { plans: Plan[] } }>("/plans"),
        superAdminApi.get<{ data: { logs: AuditLog[] } }>("/audit-logs"),
      ]);

      if (cancelledRef?.current) return;

      setInstitutions(institutionsRes.data.institutions);
      setUsers(usersRes.data.users.map((u) => ({ ...u, institution: u.institution || "—" })));
      setPlans(plansRes.data.plans);
      setAuditLogs(auditLogsRes.data.logs);
    } catch (err) {
      if (!cancelledRef?.current) {
        setError(err instanceof Error ? err.message : "Failed to load platform data.");
      }
    } finally {
      if (!cancelledRef?.current) setIsLoading(false);
    }
  };

  useEffect(() => {
    const cancelledRef = { current: false };
    loadAll(cancelledRef);
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  // Exposed so screens (e.g. Users) can offer a "Retry" button on error
  // without needing their own separate fetch logic.
  const refetch = () => loadAll();

  // ==================== AUDIT LOGGING (client-side toast trail) ====================
  // NOTE: the backend independently writes its own AuditLog document for
  // every write action (see utils/auditLogger.js on the server). This
  // client-side list is a fast local echo so the UI feels instant; it is
  // NOT the source of truth — a page refresh will reload the real list
  // from /audit-logs, which includes these same actions plus a few the
  // server logs that have no matching client action (e.g. login events).

  const addAuditLog = (log: Omit<AuditLog, "id" | "timestamp">) => {
    const newLog: AuditLog = {
      ...log,
      id: `local-${Date.now()}`,
      timestamp: new Date().toISOString(),
    };
    setAuditLogs(prev => [newLog, ...prev]);
  };

  // ==================== TOAST NOTIFICATIONS ====================

  const addToast = (toast: Omit<ToastNotification, "id">) => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    const newToast: ToastNotification = { ...toast, id };
    setToasts(prev => [...prev, newToast]);

    setTimeout(() => {
      removeToast(id);
    }, toast.duration || 5000);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // Shared error-handling helper for every write action below
  const handleActionError = (err: unknown, fallbackTitle: string) => {
    const message = err instanceof Error ? err.message : "Something went wrong.";
    addToast({ type: "error", title: fallbackTitle, message });
  };

  // ==================== INSTITUTION ACTIONS ====================

  const createInstitution = async (data: NewInstitutionData): Promise<string | null> => {
    try {
      const res = await superAdminApi.post<{ data: { institution: Institution } }>("/institutions", {
        name: data.name,
        type: data.type,
        country: data.country,
        timezone: data.timezone,
        academicSession: data.academicSession,
        branding: data.branding,
        planId: data.planId,
        featuresEnabled: data.featuresEnabled,
        autoStructureEnabled: data.autoStructureEnabled,
        adminName: data.adminName,
        adminEmail: data.adminEmail,
      });

      const institution = res.data.institution;
      setInstitutions(prev => [institution, ...prev]);

      addToast({
        type: "success",
        title: "Institution Created",
        message: `"${institution.name}" has been added to the platform.`,
      });

      addAuditLog({
        user: currentUser,
        action: "Institution Created",
        resource: `Institution: ${institution.name}`,
        details: JSON.stringify(data),
        ipAddress: "—",
        status: "success",
      });

      return institution.id;
    } catch (err) {
      handleActionError(err, "Failed to Create Institution");
      return null;
    }
  };

  const updateInstitution = async (id: string, updates: Partial<Institution>): Promise<void> => {
    try {
      const res = await superAdminApi.put<{ data: { institution: Institution } }>(`/institutions/${id}`, updates);
      setInstitutions(prev => prev.map(inst => (inst.id === id ? res.data.institution : inst)));

      addToast({ type: "success", title: "Institution Updated", message: "Changes have been saved." });
      addAuditLog({
        user: currentUser,
        action: "Institution Updated",
        resource: `Institution #${id}`,
        details: JSON.stringify(updates),
        ipAddress: "—",
        status: "success",
      });
    } catch (err) {
      handleActionError(err, "Failed to Update Institution");
    }
  };

  const setInstitutionStatusAction = async (
    id: string,
    status: "active" | "suspended" | "archived",
    successTitle: string,
    auditAction: string
  ): Promise<void> => {
    try {
      const res = await superAdminApi.patch<{ data: { institution: Institution } }>(`/institutions/${id}/status`, { status });
      setInstitutions(prev => prev.map(inst => (inst.id === id ? res.data.institution : inst)));

      addToast({ type: "success", title: successTitle, message: `Institution is now ${status}.` });
      addAuditLog({
        user: currentUser,
        action: auditAction,
        resource: `Institution #${id}`,
        details: `Status changed to ${status}`,
        ipAddress: "—",
        status: status === "suspended" ? "warning" : "success",
      });
    } catch (err) {
      handleActionError(err, `Failed to ${successTitle}`);
    }
  };

  const suspendInstitution = (id: string, _reason: string) =>
    setInstitutionStatusAction(id, "suspended", "Institution Suspended", "Institution Suspended");

  const resumeInstitution = (id: string) =>
    setInstitutionStatusAction(id, "active", "Institution Resumed", "Institution Resumed");

  const archiveInstitution = (id: string) =>
    setInstitutionStatusAction(id, "archived", "Institution Archived", "Institution Archived");

  const changeInstitutionPlan = async (id: string, planId: string): Promise<void> => {
    try {
      const res = await superAdminApi.patch<{ data: { institution: Institution } }>(`/institutions/${id}/plan`, { planId });
      setInstitutions(prev => prev.map(inst => (inst.id === id ? res.data.institution : inst)));

      addToast({ type: "success", title: "Plan Changed", message: `Institution is now on the "${res.data.institution.plan}" plan.` });
      addAuditLog({
        user: currentUser,
        action: "Institution Plan Changed",
        resource: `Institution #${id}`,
        details: `Changed to plan ${planId}`,
        ipAddress: "—",
        status: "success",
      });
    } catch (err) {
      handleActionError(err, "Failed to Change Plan");
    }
  };

  const toggleInstitutionFeature = async (id: string, feature: string): Promise<void> => {
    try {
      const res = await superAdminApi.patch<{ data: { institution: Institution } }>(`/institutions/${id}/feature`, { feature });
      setInstitutions(prev => prev.map(inst => (inst.id === id ? res.data.institution : inst)));

      addToast({ type: "success", title: "Feature Toggled", message: `"${feature}" updated for this institution.` });
      addAuditLog({
        user: currentUser,
        action: "Institution Feature Toggled",
        resource: `Institution #${id}`,
        details: `Toggled feature: ${feature}`,
        ipAddress: "—",
        status: "success",
      });
    } catch (err) {
      handleActionError(err, "Failed to Toggle Feature");
    }
  };

  // ==================== USER ACTIONS ====================
  // The backend's user endpoints are scoped by role (/users/:role/:id/...),
  // so every action below first looks up the user's role from local state.

  const findUserRole = (id: string): string | null => users.find(u => u.id === id)?.role ?? null;

  const updateUser = async (id: string, updates: Partial<User>): Promise<void> => {
    // NOTE: there is currently no generic "update user profile" endpoint on
    // the backend (only status/force-logout/reset-password are implemented).
    // We still update local state optimistically so the UI reflects intent,
    // but flag this clearly rather than pretending it persisted.
    setUsers(prev => prev.map(u => (u.id === id ? { ...u, ...updates } : u)));
    addToast({
      type: "warning",
      title: "Saved Locally Only",
      message: "Profile-field editing isn't wired to the backend yet — only status, force-logout, and password reset are.",
    });
  };

  const setUserStatusAction = async (
    id: string,
    isActive: boolean,
    successTitle: string
  ): Promise<void> => {
    const role = findUserRole(id);
    if (!role) {
      addToast({ type: "error", title: successTitle, message: "Could not determine this user's role." });
      return;
    }
    try {
      await superAdminApi.patch(`/users/${role}/${id}/status`, { isActive });
      setUsers(prev => prev.map(u => (u.id === id ? { ...u, status: isActive ? "active" : "suspended" } : u)));

      addToast({ type: "success", title: successTitle, message: `User is now ${isActive ? "active" : "suspended"}.` });
      addAuditLog({
        user: currentUser,
        action: successTitle,
        resource: `User #${id}`,
        details: `Status set to ${isActive ? "active" : "suspended"}`,
        ipAddress: "—",
        status: isActive ? "success" : "warning",
      });
    } catch (err) {
      handleActionError(err, `Failed to ${successTitle}`);
    }
  };

  const suspendUser = (id: string, _reason: string) => setUserStatusAction(id, false, "User Suspended");
  const activateUser = (id: string) => setUserStatusAction(id, true, "User Activated");

  const forceLogout = async (id: string): Promise<void> => {
    const role = findUserRole(id);
    if (!role) {
      addToast({ type: "error", title: "Force Logout Failed", message: "Could not determine this user's role." });
      return;
    }
    try {
      await superAdminApi.post(`/users/${role}/${id}/force-logout`, {});
      addToast({ type: "success", title: "User Logged Out", message: "All active sessions for this user have been revoked." });
      addAuditLog({
        user: currentUser,
        action: "User Force Logout",
        resource: `User #${id}`,
        details: "All refresh tokens revoked",
        ipAddress: "—",
        status: "warning",
      });
    } catch (err) {
      handleActionError(err, "Failed to Force Logout");
    }
  };

  const resetUserPassword = async (id: string): Promise<void> => {
    const role = findUserRole(id);
    if (!role) {
      addToast({ type: "error", title: "Password Reset Failed", message: "Could not determine this user's role." });
      return;
    }
    try {
      await superAdminApi.post(`/users/${role}/${id}/reset-password`, {});
      addToast({ type: "success", title: "Password Reset", message: "A temporary password has been emailed to the user." });
      addAuditLog({
        user: currentUser,
        action: "User Password Reset",
        resource: `User #${id}`,
        details: "Temporary password issued via email",
        ipAddress: "—",
        status: "warning",
      });
    } catch (err) {
      handleActionError(err, "Failed to Reset Password");
    }
  };

  // ==================== PLAN ACTIONS ====================

  const createPlan = async (plan: Omit<Plan, "id">): Promise<void> => {
    try {
      const res = await superAdminApi.post<{ data: { plan: Plan } }>("/plans", plan);
      setPlans(prev => [...prev, res.data.plan]);

      addToast({ type: "success", title: "Plan Created", message: `Plan "${plan.name}" has been created successfully.` });
      addAuditLog({
        user: currentUser,
        action: "Plan Created",
        resource: `Plan: ${plan.name}`,
        details: JSON.stringify(plan),
        ipAddress: "—",
        status: "success",
      });
    } catch (err) {
      handleActionError(err, "Failed to Create Plan");
    }
  };

  const updatePlan = async (id: string, updates: Partial<Plan>): Promise<void> => {
    try {
      const res = await superAdminApi.put<{ data: { plan: Plan } }>(`/plans/${id}`, updates);
      setPlans(prev => prev.map(p => (p.id === id ? res.data.plan : p)));

      addToast({ type: "success", title: "Plan Updated", message: "Plan has been updated successfully." });
      addAuditLog({
        user: currentUser,
        action: "Plan Updated",
        resource: `Plan #${id}`,
        details: JSON.stringify(updates),
        ipAddress: "—",
        status: "success",
      });
    } catch (err) {
      handleActionError(err, "Failed to Update Plan");
    }
  };

  // ==================== CONTEXT VALUE ====================

  const value: AppContextType = {
    isLoading,
    error,
    refetch,
    institutions,
    users,
    plans,
    auditLogs,
    createInstitution,
    updateInstitution,
    suspendInstitution,
    resumeInstitution,
    archiveInstitution,
    changeInstitutionPlan,
    toggleInstitutionFeature,
    updateUser,
    suspendUser,
    activateUser,
    forceLogout,
    resetUserPassword,
    createPlan,
    updatePlan,
    addAuditLog,
    toasts,
    addToast,
    removeToast,
    currentUser,
    environment,
  };

  const institutionsValue = {
    institutions,
    createInstitution,
    updateInstitution,
    suspendInstitution,
    resumeInstitution,
    archiveInstitution,
    changeInstitutionPlan,
    toggleInstitutionFeature,
  };

  const usersValue = {
    users,
    updateUser,
    suspendUser,
    activateUser,
    forceLogout,
    resetUserPassword,
  };

  const plansValue = {
    plans,
    createPlan,
    updatePlan,
  };

  const auditValue = {
    auditLogs,
    addAuditLog,
  };

  const toastsValue = {
    toasts,
    addToast,
    removeToast,
  };

  const systemValue = {
    currentUser,
    environment,
  };

  return (
    <SystemProvider value={systemValue}>
      <ToastsProvider value={toastsValue}>
        <AuditProvider value={auditValue}>
          <PlansProvider value={plansValue}>
            <UsersProvider value={usersValue}>
              <InstitutionsProvider value={institutionsValue}>
                <AppContext.Provider value={value}>{children}</AppContext.Provider>
              </InstitutionsProvider>
            </UsersProvider>
          </PlansProvider>
        </AuditProvider>
      </ToastsProvider>
    </SystemProvider>
  );
}

// ==================== HOOK ====================

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within AppProvider");
  }
  return context;
}
