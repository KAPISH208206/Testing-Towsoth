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
  /** Account is using an admin-issued temporary password. */
  mustChangePassword?: boolean;
  // Role-specific extras (optional)
  stream?: string;
  targetRank?: string;
  focusModeEnabled?: boolean;
  department?: string;
  designation?: string;
  subjects?: string[];
  institutionName?: string;
  isMaster?: boolean;
  institutionUserId?: string;
  institutionSlug?: string;
}

/** User payload returned by /auth/login and /auth/me. */
export interface ApiUser {
  id: string; name: string; email: string; avatar?: string | null;
  mustChangePassword?: boolean;
  stream?: string; targetRank?: string; focusModeEnabled?: boolean;
  department?: string; designation?: string; subjects?: string[];
  institutionName?: string; isMaster?: boolean;
  institutionUserId?: string; institutionSlug?: string;
}

/** Maps backend role string -> base route for this unified app */
export const ROLE_BASE_PATH: Record<AppRole, string> = {
  student: "/student/dashboard",
  faculty: "/faculty/dashboard",
  admin: "/admin/dashboard",
  super_admin: "/super-admin/dashboard",
};

export function buildSession(user: ApiUser, role: AppRole, accessToken: string, redirectTo?: string): AuthSession {
  return {
    role,
    userId: String(user.id),
    name: user.name,
    email: user.email,
    avatar: user.avatar ?? undefined,
    mustChangePassword: !!user.mustChangePassword,
    stream: user.stream,
    targetRank: user.targetRank,
    focusModeEnabled: user.focusModeEnabled,
    department: user.department,
    designation: user.designation,
    subjects: user.subjects,
    institutionName: user.institutionName,
    isMaster: user.isMaster,
    institutionUserId: user.institutionUserId,
    institutionSlug: user.institutionSlug,
    accessToken,
    redirectTo: redirectTo || ROLE_BASE_PATH[role],
  };
}

const SESSION_KEY = "towsoth_session";
// A plain yes/no marker (no token or user data) that this browser has an
// active sign-in, so a new tab only asks the server to restore the session
// when there can be one to restore.
const SIGNED_IN_HINT = "towsoth_signed_in";

export function hasSignedInHint(): boolean {
  try { return localStorage.getItem(SIGNED_IN_HINT) === "1"; } catch { return true; }
}

export function setStoredSession(session: AuthSession): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    localStorage.setItem(SIGNED_IN_HINT, "1");
  } catch { /* storage unavailable */ }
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
  try {
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SIGNED_IN_HINT);
    // Cached institution profiles (see services/institutionProfile.tsx).
    Object.keys(sessionStorage)
      .filter((key) => key.startsWith("towsoth_institution_profile_"))
      .forEach((key) => sessionStorage.removeItem(key));
  } catch { /* storage unavailable */ }
  setAccessToken(null);
}
