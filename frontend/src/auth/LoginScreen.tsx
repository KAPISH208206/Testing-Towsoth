import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api } from "../services/apiClient";
import { buildSession, type ApiUser, type AuthSession, type AppRole } from "./auth";
import { ChangePasswordForm } from "./ChangePasswordForm";

interface LoginApiResponse {
  success: boolean;
  message: string;
  data: { accessToken: string; role: AppRole; redirectTo: string; user: ApiUser };
}

interface InstitutionBranding {
  name: string;
  tagline: string;
  branding: { primaryColor?: string; secondaryColor?: string; logoUrl?: string };
}

function AuthCard({ title, subtitle, children, branding }: { title: string; subtitle: string; children: ReactNode; branding?: InstitutionBranding | null }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f5f6f8] px-4">
      <div className="w-full max-w-sm bg-white rounded-xl shadow-sm border border-[#e5e7eb] p-8 space-y-6">
        <div className="text-center space-y-2">
          {branding?.branding.logoUrl && <img src={branding.branding.logoUrl} alt="" className="mx-auto h-12 max-w-40 object-contain" />}
          <h1 className="text-xl font-bold text-[#111827]">{title}</h1>
          <p className="text-sm text-[#6b7280]">{subtitle}</p>
          {branding && <p className="text-xs text-[#6b7280]">{branding.tagline || "Secure institution portal"}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}

export function LoginScreen({ onAuthenticated, notice, institutionSlug }: { onAuthenticated: (session: AuthSession) => void; notice?: string | null; institutionSlug?: string }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [branding, setBranding] = useState<InstitutionBranding | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!institutionSlug) return;
    api.get<{ data: { institution: InstitutionBranding } }>(`/public/institutions/${encodeURIComponent(institutionSlug)}`)
      .then((res) => setBranding(res.data.institution))
      .catch(() => setBranding(null));
  }, [institutionSlug]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.post<LoginApiResponse>("/auth/login", { identifier: identifier.trim(), password });
      const { accessToken, role, user, redirectTo } = res.data;
      onAuthenticated(buildSession(user, role, accessToken, redirectTo));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard title={branding?.name || "Towsoth Edu"} subtitle={branding ? "Sign in to manage your institution" : "Sign in to continue"} branding={branding}>
      {notice && !error && (
        <p role="status" className="text-xs text-[#1e40af] bg-[#eff6ff] border border-[#bfdbfe] rounded px-3 py-2">{notice}</p>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="login-identifier" className="text-xs font-semibold text-[#374151] uppercase tracking-wide">User ID or email address</label>
          <input
            id="login-identifier" type="text" required autoComplete="username" value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="TOW-ABC-ADM-001 or you@institute.edu"
            className="w-full px-3 py-2 text-sm border border-[#d1d5db] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1d4ed8] focus:border-transparent"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="login-password" className="text-xs font-semibold text-[#374151] uppercase tracking-wide">Password</label>
          <input
            id="login-password" type="password" required autoComplete="current-password" value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full px-3 py-2 text-sm border border-[#d1d5db] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1d4ed8] focus:border-transparent"
          />
        </div>
        {error && (
          <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">{error}</p>
        )}
        <button
          type="submit" disabled={loading}
          style={{ backgroundColor: branding?.branding.primaryColor || "#1d4ed8" }}
          className="w-full py-2.5 text-sm font-semibold text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <a href="/forgot-password" className="block text-center text-xs text-[#1d4ed8] hover:underline">Forgot password?</a>
      {branding && <p className="text-center text-[10px] text-[#9ca3af]">Powered by Towsoth</p>}
    </AuthCard>
  );
}

/** Shown after signing in with a temporary password — the only thing the account can do until it's changed. */
export function ForcedPasswordChange({ name, onChanged, onLogout }: { name: string; onChanged: (token: string) => void; onLogout: () => void }) {
  return (
    <AuthCard title="Set your password" subtitle={`Welcome, ${name}. Your account was created with a temporary password — choose your own to continue.`}>
      <ChangePasswordForm onChanged={onChanged} submitLabel="Save and continue" />
      <button type="button" onClick={onLogout} className="w-full text-xs text-[#6b7280] hover:text-[#111827]">
        Sign out
      </button>
    </AuthCard>
  );
}
