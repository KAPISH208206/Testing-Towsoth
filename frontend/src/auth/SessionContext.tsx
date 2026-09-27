import { createContext, useContext, type ReactNode } from "react";
import type { AuthSession } from "./auth";

interface SessionContextValue {
  session: AuthSession;
  logout: () => void;
  /** Stores a new access token (e.g. after a password change). */
  updateAccessToken: (token: string) => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({
  session,
  logout,
  updateAccessToken,
  children,
}: SessionContextValue & { children: ReactNode }) {
  return (
    <SessionContext.Provider value={{ session, logout, updateAccessToken }}>
      {children}
    </SessionContext.Provider>
  );
}

/**
 * useSession — available to ANY child app (student/admin/superadmin/faculty)
 * to read the current user and trigger a shared logout.
 */
export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used within <SessionProvider> (set up by the root App.tsx)");
  }
  return ctx;
}
