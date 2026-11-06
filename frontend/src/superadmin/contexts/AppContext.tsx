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
import { useSession } from "../../auth/SessionContext";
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
  resendInstitutionInvitation: (id: string) => Promise<void>;
  resetInstitutionActivation: (id: string) => Promise<void>;
  replacePrimaryAdmin: (id: string, name: string, email: string) => Promise<void>;

  // User Actions — all real backend calls now
  suspendUser: (id: string, reason: string) => Promise<void>;
  activateUser: (id: string) => Promise<void>;
  forceLogout: (id: string) => Promise<void>;
  resetUserPassword: (id: string) => Promise<void>;

  // Plan Actions — all real backend calls now
  createPlan: (plan: Omit<Plan, "id">) => Promise<void>;
  updatePlan: (id: string, updates: Partial<Plan>) => Promise<void>;

  // Re-fetches the real server audit log (called after every action)
  refreshAuditLogs: () => void;

  // Toast Notifications
  toasts: ToastNotification[];
  addToast: (toast: Omit<ToastNotification, "id">) => void;
  removeToast: (id: string) => void;

  // Global State
  currentUser: string;
  environment: AppEnvironment;
  // Temporary credentials the server just issued (new institution admin,
  // password reset) — shown once to the super admin, then cleared.
  issuedCredentials: IssuedCredentials | null;
  clearIssuedCredentials: () => void;
}

export interface IssuedCredentials {
  title: string;
  name: string;
  email: string;
  temporaryPassword?: string;
  userId?: string;
  emailed: boolean;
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
  const { session } = useSession();
  const currentUser = session.email;
  const environment: AppEnvironment = import.meta.env.PROD ? "production" : "development";
  const [issuedCredentials, setIssuedCredentials] = useState<IssuedCredentials | null>(null);
  const clearIssuedCredentials = () => setIssuedCredentials(null);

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

  // ==================== AUDIT LOG ====================
  // The server writes an AuditLog entry for every action; after each
  // action the real list is re-fetched (never a locally invented entry).
  const refreshAuditLogs = () => {
    superAdminApi
      .get<{ data: { logs: AuditLog[] } }>("/audit-logs")
      .then((res) => setAuditLogs(res.data.logs))
      .catch(() => {});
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
      const res = await superAdminApi.post<{ data: { institution: Institution; admin: { email: string; userId: string; emailed: boolean } } }>("/institutions", {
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

      // The POST response is the raw document; re-read the list so the new
      // row has the same shape (counts, ids) as every other row.
      const institution = res.data.institution as Institution & { _id?: string };
      const newId = institution.id || institution._id || "";
      const list = await superAdminApi.get<{ data: { institutions: Institution[] } }>("/institutions");
      setInstitutions(list.data.institutions);
      setIssuedCredentials({
        title: "Institution admin account created",
        name: data.adminName,
        email: res.data.admin.email,
        userId: res.data.admin.userId,
        emailed: res.data.admin.emailed,
      });

      addToast({
        type: "success",
        title: "Institution Created",
        message: `"${institution.name}" has been added to the platform.`,
      });
      refreshAuditLogs();

      return newId;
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
      refreshAuditLogs();
    } catch (err) {
      handleActionError(err, "Failed to Update Institution");
    }
  };

  const setInstitutionStatusAction = async (
    id: string,
    status: "active" | "suspended" | "archived",
    successTitle: string
  ): Promise<void> => {
    try {
      const res = await superAdminApi.patch<{ data: { institution: Institution } }>(`/institutions/${id}/status`, { status });
      setInstitutions(prev => prev.map(inst => (inst.id === id ? res.data.institution : inst)));

      addToast({ type: "success", title: successTitle, message: `Institution is now ${status}.` });
      refreshAuditLogs();
    } catch (err) {
      handleActionError(err, `Failed to ${successTitle}`);
    }
  };

  const suspendInstitution = (id: string, _reason: string) =>
    setInstitutionStatusAction(id, "suspended", "Institution Suspended");

  const resumeInstitution = (id: string) =>
    setInstitutionStatusAction(id, "active", "Institution Resumed");

  const archiveInstitution = (id: string) =>
    setInstitutionStatusAction(id, "archived", "Institution Archived");

  const changeInstitutionPlan = async (id: string, planId: string): Promise<void> => {
    try {
      const res = await superAdminApi.patch<{ data: { institution: Institution } }>(`/institutions/${id}/plan`, { planId });
      setInstitutions(prev => prev.map(inst => (inst.id === id ? res.data.institution : inst)));

      addToast({ type: "success", title: "Plan Changed", message: `Institution is now on the "${res.data.institution.plan}" plan.` });
      refreshAuditLogs();
    } catch (err) {
      handleActionError(err, "Failed to Change Plan");
    }
  };

  const toggleInstitutionFeature = async (id: string, feature: string): Promise<void> => {
    try {
      const res = await superAdminApi.patch<{ data: { institution: Institution } }>(`/institutions/${id}/feature`, { feature });
      setInstitutions(prev => prev.map(inst => (inst.id === id ? res.data.institution : inst)));

      addToast({ type: "success", title: "Feature Toggled", message: `"${feature}" updated for this institution.` });
      refreshAuditLogs();
    } catch (err) {
      handleActionError(err, "Failed to Toggle Feature");
    }
  };

  const sendInstitutionInvitation = async (id: string, reset: boolean): Promise<void> => {
    try {
      const path = reset ? "reset-activation" : "resend-invitation";
      const res = await superAdminApi.post<{ message: string }>(`/institutions/${id}/admin/${path}`, {});
      addToast({ type: "success", title: reset ? "Activation Reset" : "Invitation Sent", message: res.message });
      await refetch();
    } catch (err) {
      handleActionError(err, reset ? "Failed to Reset Activation" : "Failed to Resend Invitation");
    }
  };

  const resendInstitutionInvitation = (id: string) => sendInstitutionInvitation(id, false);
  const resetInstitutionActivation = (id: string) => sendInstitutionInvitation(id, true);

  const replacePrimaryAdmin = async (id: string, name: string, email: string): Promise<void> => {
    try {
      const res = await superAdminApi.post<{ message: string }>(`/institutions/${id}/admin/replace`, { name, email });
      addToast({ type: "success", title: "Primary Administrator Replaced", message: res.message });
      await refetch();
    } catch (err) {
      handleActionError(err, "Failed to Replace Administrator");
    }
  };

  // ==================== USER ACTIONS ====================
  // The backend's user endpoints are scoped by role (/users/:role/:id/...),
  // so every action below first looks up the user's role from local state.

  const findUserRole = (id: string): string | null => users.find(u => u.id === id)?.role ?? null;

  const setUserStatusAction = async (
    id: string,
    isActive: boolean,
    successTitle: string,
    reason?: string
  ): Promise<void> => {
    const role = findUserRole(id);
    if (!role) {
      addToast({ type: "error", title: successTitle, message: "Could not determine this user's role." });
      return;
    }
    try {
      await superAdminApi.patch(`/users/${role}/${id}/status`, { isActive, reason });
      setUsers(prev => prev.map(u => (u.id === id ? { ...u, status: isActive ? "active" : "suspended" } : u)));

      addToast({ type: "success", title: successTitle, message: `User is now ${isActive ? "active" : "suspended"}.` });
      refreshAuditLogs();
    } catch (err) {
      handleActionError(err, `Failed to ${successTitle}`);
    }
  };

  const suspendUser = (id: string, reason: string) => setUserStatusAction(id, false, "User Suspended", reason);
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
      refreshAuditLogs();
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
      const res = await superAdminApi.post<{ message: string; data: { temporaryPassword: string; emailed: boolean } }>(`/users/${role}/${id}/reset-password`, {});
      const user = users.find((u) => u.id === id);
      setIssuedCredentials({
        title: "Password reset",
        name: user?.name || "User",
        email: user?.email || "",
        temporaryPassword: res.data.temporaryPassword,
        emailed: res.data.emailed,
      });
      addToast({ type: "success", title: "Password Reset", message: res.message });
      refreshAuditLogs();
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
      refreshAuditLogs();
    } catch (err) {
      handleActionError(err, "Failed to Create Plan");
    }
  };

  const updatePlan = async (id: string, updates: Partial<Plan>): Promise<void> => {
    try {
      const res = await superAdminApi.put<{ data: { plan: Plan } }>(`/plans/${id}`, updates);
      setPlans(prev => prev.map(p => (p.id === id ? res.data.plan : p)));

      addToast({ type: "success", title: "Plan Updated", message: "Plan has been updated successfully." });
      refreshAuditLogs();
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
    resendInstitutionInvitation,
    resetInstitutionActivation,
    replacePrimaryAdmin,
    suspendUser,
    activateUser,
    forceLogout,
    resetUserPassword,
    createPlan,
    updatePlan,
    refreshAuditLogs,
    toasts,
    addToast,
    removeToast,
    currentUser,
    environment,
    issuedCredentials,
    clearIssuedCredentials,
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
    resendInstitutionInvitation,
    resetInstitutionActivation,
    replacePrimaryAdmin,
  };

  const usersValue = {
    users,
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
    refreshAuditLogs,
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
