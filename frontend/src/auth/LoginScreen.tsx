import { useState, type FormEvent, type ReactNode } from "react";
import { api } from "../services/apiClient";
import { buildSession, type ApiUser, type AuthSession, type AppRole } from "./auth";
import { ChangePasswordForm } from "./ChangePasswordForm";

interface LoginApiResponse {
  success: boolean;
  message: string;
  data: { accessToken: string; role: AppRole; redirectTo: string; user: ApiUser };
}

function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f5f6f8] px-4">
      <div className="w-full max-w-sm bg-white rounded-xl shadow-sm border border-[#e5e7eb] p-8 space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-xl font-bold text-[#111827]">{title}</h1>
          <p className="text-sm text-[#6b7280]">{subtitle}</p>
        </div>
        {children}
      </div>
    </div>
  );
}

export function LoginScreen({ onAuthenticated, notice }: { onAuthenticated: (session: AuthSession) => void; notice?: string | null }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.post<LoginApiResponse>("/auth/login", { email: email.trim(), password });
      const { accessToken, role, user, redirectTo } = res.data;
      onAuthenticated(buildSession(user, role, accessToken, redirectTo));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard title="Towsoth Edu" subtitle="Sign in to continue">
      {notice && !error && (
        <p role="status" className="text-xs text-[#1e40af] bg-[#eff6ff] border border-[#bfdbfe] rounded px-3 py-2">{notice}</p>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="login-email" className="text-xs font-semibold text-[#374151] uppercase tracking-wide">Email</label>
          <input
            id="login-email" type="email" required autoComplete="username" value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@institute.edu"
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
          className="w-full py-2.5 text-sm font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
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
