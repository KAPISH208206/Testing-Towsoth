import { createContext, useContext, type ReactNode } from "react";
import type { AuthSession } from "./auth";

interface SessionContextValue {
  session: AuthSession;
  logout: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({
  session,
  logout,
  children,
}: {
  session: AuthSession;
  logout: () => void;
  children: ReactNode;
}) {
  return (
    <SessionContext.Provider value={{ session, logout }}>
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
