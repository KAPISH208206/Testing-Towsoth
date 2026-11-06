import { useCallback, useEffect, useRef, useState, lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./student/services/queryClient";
import { LoginScreen, ForcedPasswordChange } from "./auth/LoginScreen";
import { InstitutionActivationPage } from "./auth/InstitutionActivationPage";
import { ForgotPasswordPage, ResetPasswordPage } from "./auth/PasswordRecoveryPages";
import { SessionProvider } from "./auth/SessionContext";
import { InstitutionProfileProvider } from "./services/institutionProfile";
import { api, registerSessionHooks, refreshSession, setAccessToken } from "./services/apiClient";
import {
  buildSession,
  getStoredSession,
  hasSignedInHint,
  setStoredSession,
  clearStoredSession,
  type ApiUser,
  type AppRole,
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
      <div className="text-sm text-[#6b7280]" role="status">Loading…</div>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(() => getStoredSession());
  // No stored session in this tab: try to restore it from the refresh
  // cookie (a new tab of a signed-in browser) before showing the login.
  const [restoring, setRestoring] = useState(() => !getStoredSession() && hasSignedInHint() && !window.location.pathname.startsWith("/join/"));
  const [notice, setNotice] = useState<string | null>(null);
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const saveSession = useCallback((s: AuthSession | null) => {
    if (s) setStoredSession(s);
    else clearStoredSession();
    setSession(s);
  }, []);

  useEffect(() => {
    registerSessionHooks({
      getUserId: () => sessionRef.current?.userId ?? null,
      onTokenRefreshed: (token) => {
        const current = sessionRef.current;
        if (current) saveSession({ ...current, accessToken: token });
      },
      onSessionEnded: (reason) => {
        queryClient.clear();
        setNotice(reason);
        saveSession(null);
      },
      onPasswordChangeRequired: () => {
        const current = sessionRef.current;
        if (current && !current.mustChangePassword) saveSession({ ...current, mustChangePassword: true });
      },
    });
  }, [saveSession]);

  useEffect(() => {
    if (!restoring) return;
    let cancelled = false;
    (async () => {
      const refreshed = await refreshSession();
      if (refreshed && !cancelled) {
        setAccessToken(refreshed.accessToken);
        try {
          const me = await api.get<{ data: { user: ApiUser; role: AppRole; redirectTo: string } }>("/auth/me");
          if (!cancelled) saveSession(buildSession(me.data.user, me.data.role, refreshed.accessToken, me.data.redirectTo));
        } catch {
          setAccessToken(null);
        }
      }
      if (!cancelled) setRestoring(false);
    })();
    return () => { cancelled = true; };
  }, [restoring, saveSession]);

  const handleAuthenticated = (s: AuthSession) => {
    setNotice(null);
    saveSession(s);
  };

  const handleLogout = useCallback(() => {
    // Revoke server-side first so the refresh cookie can't restore the session.
    api.post("/auth/logout", {}).catch(() => {}).finally(() => {
      queryClient.clear();
      setNotice(null);
      saveSession(null);
    });
  }, [saveSession]);

  const updateAccessToken = useCallback((token: string) => {
    const current = sessionRef.current;
    if (current) saveSession({ ...current, accessToken: token, mustChangePassword: false });
  }, [saveSession]);

  // Public joining-link route, checked ahead of everything else. The
  // logged-out view isn't routed through react-router, so a direct
  // pathname check is what intercepts this for every visitor.
  if (window.location.pathname.startsWith("/join/")) {
    const token = window.location.pathname.split("/join/")[1]?.split(/[/?#]/)[0] ?? "";
    const handleJoinAuthenticated = (s: AuthSession) => {
      setStoredSession(s);
      window.location.replace(s.redirectTo);
    };
    return (
      <Suspense fallback={<RootSkeleton />}>
        <StudentJoiningPage token={token} onAuthenticated={handleJoinAuthenticated} />
      </Suspense>
    );
  }

  if (window.location.pathname.startsWith("/activate/")) {
    const token = window.location.pathname.split("/activate/")[1]?.split(/[/?#]/)[0] ?? "";
    return <InstitutionActivationPage token={token} />;
  }

  if (window.location.pathname === "/forgot-password") return <ForgotPasswordPage />;
  if (window.location.pathname.startsWith("/reset-password/")) {
    const token = window.location.pathname.split("/reset-password/")[1]?.split(/[/?#]/)[0] ?? "";
    return <ResetPasswordPage token={token} />;
  }

  if (restoring) return <RootSkeleton />;

  if (!session) {
    const loginMatch = window.location.pathname.match(/^\/login\/([^/]+)/);
    return <LoginScreen onAuthenticated={handleAuthenticated} notice={notice} institutionSlug={loginMatch?.[1]} />;
  }

  if (session.mustChangePassword) {
    return <ForcedPasswordChange name={session.name} onChanged={updateAccessToken} onLogout={handleLogout} />;
  }

  return (
    <SessionProvider session={session} logout={handleLogout} updateAccessToken={updateAccessToken}>
      {/* The institution's template and academic policy, for every app except the platform console. */}
      <InstitutionProfileProvider userId={session.userId} enabled={session.role !== "super_admin"}>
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
            element={session.role === "super_admin" ? <SuperAdminApp /> : <Navigate to={session.redirectTo} replace />}
          />

          <Route
            path="/faculty/*"
            element={session.role === "faculty" ? <FacultyApp /> : <Navigate to={session.redirectTo} replace />}
          />

          <Route path="/" element={<Navigate to={session.redirectTo} replace />} />
          <Route path="*" element={<Navigate to={session.redirectTo} replace />} />
        </Routes>
      </Suspense>
      </InstitutionProfileProvider>
    </SessionProvider>
  );
}
