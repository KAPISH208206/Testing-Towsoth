import { setAccessToken } from "../services/apiClient";

// ── All 4 roles supported by the unified app ──────────────
export type AppRole = "student" | "faculty" | "admin" | "super_admin";

export interface AuthSession {
  role: AppRole;
  userId: string;
  name: string;
  email: string;
  avatar?: string;
  redirectTo: string;
  accessToken: string;
  // Role-specific extras (optional)
  stream?: string;
  targetRank?: string;
  focusModeEnabled?: boolean;
  department?: string;
  designation?: string;
  subjects?: string[];
  institutionName?: string;
  isMaster?: boolean;
}

const SESSION_KEY = "towsoth_session";

export function setStoredSession(session: AuthSession): void {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  setAccessToken(session.accessToken);
}

export function getStoredSession(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session: AuthSession = JSON.parse(raw);
    setAccessToken(session.accessToken);
    return session;
  } catch {
    return null;
  }
}

export function clearStoredSession(): void {
  sessionStorage.removeItem(SESSION_KEY);
  setAccessToken(null);
}

/** Maps backend role string -> base route for this unified app */
export const ROLE_BASE_PATH: Record<AppRole, string> = {
  student: "/student/dashboard",
  faculty: "/faculty/dashboard",
  admin: "/admin/dashboard",
  super_admin: "/super-admin/dashboard",
};
