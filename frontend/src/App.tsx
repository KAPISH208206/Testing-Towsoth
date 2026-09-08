import { useState, lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./student/services/queryClient";
import { LoginScreen } from "./auth/LoginScreen";
import { SessionProvider } from "./auth/SessionContext";
import { api } from "./services/apiClient";
import {
  getStoredSession,
  setStoredSession,
  clearStoredSession,
  type AuthSession,
} from "./auth/auth";

// ── Lazy-load each role's app — keeps initial bundle small and
//    ensures only the active role's code/CSS scan is hot ──────
const StudentApp    = lazy(() => import("./student/App"));
const AdminApp      = lazy(() => import("./admin/App"));
const SuperAdminApp = lazy(() => import("./superadmin/App"));
const FacultyApp    = lazy(() => import("./faculty/App"));

// Public — student self-enrollment via a joining link. Named export, so
// the dynamic import is adapted to the shape React.lazy expects.
const StudentJoiningPage = lazy(() =>
  import("./admin/components/pages/StudentJoiningPage").then((m) => ({ default: m.StudentJoiningPage }))
);

function RootSkeleton() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f5f6f8]">
      <div className="text-sm text-[#6b7280]">Loading…</div>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(() => getStoredSession());

  const handleAuthenticated = (s: AuthSession) => {
    setStoredSession(s);
    setSession(s);
  };

  const handleLogout = () => {
    api.post("/auth/logout", {}).catch(() => {});
    clearStoredSession();
    setSession(null);
  };

  // Public joining-link route, checked ahead of everything else below.
  // This app doesn't route the logged-out view through react-router at
  // all (see the plain `if (!session)` return further down), so a direct
  // pathname check is what actually intercepts this for every visitor —
  // logged out, or still logged in as some other role in this browser.
  if (window.location.pathname.startsWith("/join/")) {
    const token = window.location.pathname.split("/join/")[1]?.split(/[/?#]/)[0] ?? "";
    const handleJoinAuthenticated = (s: AuthSession) => {
      // Persist, then hard-navigate rather than flipping React state —
      // the URL is still /join/<token> at this point, and a full reload
      // at the real destination is the simplest way to guarantee it
      // resolves correctly (same pattern apiClient.ts already uses when
      // a session needs to be dropped/rebuilt from scratch).
      setStoredSession(s);
      window.location.href = s.redirectTo;
    };
    return (
      <Suspense fallback={<RootSkeleton />}>
        <StudentJoiningPage token={token} onAuthenticated={handleJoinAuthenticated} />
      </Suspense>
    );
  }

  if (!session) {
    return <LoginScreen onAuthenticated={handleAuthenticated} />;
  }

  return (
    <SessionProvider session={session} logout={handleLogout}>
      <Suspense fallback={<RootSkeleton />}>
        <Routes>
          <Route
            path="/student/*"
            element={
              session.role === "student" ? (
                <QueryClientProvider client={queryClient}>
                  <StudentApp />
                </QueryClientProvider>
              ) : (
                <Navigate to={session.redirectTo} replace />
              )
            }
          />

          <Route
            path="/admin/*"
            element={
              session.role === "admin" || session.role === "super_admin" ? (
                <AdminApp />
              ) : (
                <Navigate to={session.redirectTo} replace />
              )
            }
          />

          <Route
            path="/super-admin/*"
            element={
              session.role === "super_admin" ? (
                <SuperAdminApp />
              ) : (
                <Navigate to={session.redirectTo} replace />
              )
            }
          />

          <Route
            path="/faculty/*"
            element={
              session.role === "faculty" ? (
                <FacultyApp />
              ) : (
                <Navigate to={session.redirectTo} replace />
              )
            }
          />

          <Route path="/" element={<Navigate to={session.redirectTo} replace />} />
          <Route path="*" element={<Navigate to={session.redirectTo} replace />} />
        </Routes>
      </Suspense>
    </SessionProvider>
  );
}
