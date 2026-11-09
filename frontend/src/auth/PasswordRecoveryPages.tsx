import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api } from "../services/apiClient";
import { fetchInstitutionBranding, institutionSlugFromUrl, type InstitutionBranding } from "./institutionBranding";

function useBranding() {
  const [slug] = useState(() => institutionSlugFromUrl());
  const [branding, setBranding] = useState<InstitutionBranding | null>(null);
  useEffect(() => {
    let active = true;
    fetchInstitutionBranding(slug).then((result) => { if (active) setBranding(result); });
    return () => { active = false; };
  }, [slug]);
  return { slug, branding };
}

export function ForgotPasswordPage() {
  const { slug, branding } = useBranding();
  const [identifier, setIdentifier] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await api.post<{ message: string }>("/auth/forgot-password", { identifier });
      setMessage(response.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to process the request.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <RecoveryCard branding={branding} title="Forgot password" subtitle="Enter the email address on your account.">
      {message && <p role="status" className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-3 py-2">{message}</p>}
      {error && <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">{error}</p>}
      {!message && <form onSubmit={submit} className="space-y-4">
        <input required maxLength={254} value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="you@institute.edu or TOW-ABC-ADM-001" aria-label="Email or User ID" className="w-full px-3 py-2 text-sm border border-[#d1d5db] rounded-lg" autoComplete="username" />
        <button disabled={loading} style={{ backgroundColor: branding?.branding.primaryColor || "#1d4ed8" }} className="w-full py-2.5 text-sm font-semibold text-white rounded-lg disabled:opacity-50">{loading ? "Sending…" : "Send reset link"}</button>
        <p className="text-[11px] text-[#6b7280]">Administrators can also use their TOW-… User ID. Super Admin accounts are reset by another platform administrator.</p>
      </form>}
      <a href={slug ? `/login/${encodeURIComponent(slug)}` : "/"} className="block text-center text-sm" style={{ color: branding?.branding.primaryColor || "#1d4ed8" }}>Back to sign in</a>
    </RecoveryCard>
  );
}

const VALID_TOKEN = /^[a-f0-9]{64}$/i;

export function ResetPasswordPage({ token }: { token: string }) {
  const { slug, branding } = useBranding();
  const malformed = !VALID_TOKEN.test(token);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (password !== confirmation) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const response = await api.post<{ message: string }>(`/auth/reset-password/${encodeURIComponent(token)}`, { password });
      setMessage(response.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to reset the password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <RecoveryCard branding={branding} title="Reset password" subtitle="Choose a new password for your account.">
      {message && <p role="status" className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-3 py-2">{message}</p>}
      {error && <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">{error}</p>}
      {malformed && (
        <div role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2 space-y-1">
          <p className="font-semibold">This password reset link is invalid.</p>
          <p>It may be incomplete or already used. Request a new link below.</p>
        </div>
      )}
      {!message && !malformed && <form onSubmit={submit} className="space-y-4">
        <input required minLength={8} maxLength={128} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="New password" aria-label="New password" className="w-full px-3 py-2 text-sm border border-[#d1d5db] rounded-lg" autoComplete="new-password" />
        <input required minLength={8} maxLength={128} type="password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} placeholder="Confirm password" aria-label="Confirm password" className="w-full px-3 py-2 text-sm border border-[#d1d5db] rounded-lg" autoComplete="new-password" />
        <p className="text-[11px] text-[#6b7280]">At least 8 characters, with at least one letter and one number.</p>
        <button disabled={loading} style={{ backgroundColor: branding?.branding.primaryColor || "#1d4ed8" }} className="w-full py-2.5 text-sm font-semibold text-white rounded-lg disabled:opacity-50">{loading ? "Saving…" : "Reset password"}</button>
        <p className="text-[11px] text-[#9ca3af]">The link is single-use and expires one hour after it was sent. Signing in on other devices ends after a reset.</p>
      </form>}
      {message && <a href={slug ? `/login/${encodeURIComponent(slug)}` : "/"} className="block text-center text-sm" style={{ color: branding?.branding.primaryColor || "#1d4ed8" }}>Go to sign in</a>}
      {(malformed || !!error) && (
        <a
          href={slug ? `/forgot-password?institution=${encodeURIComponent(slug)}` : "/forgot-password"}
          className="block text-center text-sm"
          style={{ color: branding?.branding.primaryColor || "#1d4ed8" }}
        >
          Request a new reset link
        </a>
      )}
    </RecoveryCard>
  );
}

function RecoveryCard({ title, subtitle, children, branding }: { title: string; subtitle: string; children: ReactNode; branding?: InstitutionBranding | null }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f5f6f8] px-4">
      <div className="w-full max-w-sm bg-white rounded-xl shadow-sm border border-[#e5e7eb] p-8 space-y-5">
        <div className="text-center space-y-1">
          {branding?.branding.logoUrl && <img src={branding.branding.logoUrl} alt="" className="mx-auto h-12 max-w-40 object-contain" />}
          {branding && <p className="text-xs font-semibold text-[#111827]">{branding.name}</p>}
          <h1 className="text-xl font-bold text-[#111827]">{title}</h1>
          <p className="text-sm text-[#6b7280]">{subtitle}</p>
        </div>
        {children}
      </div>
    </div>
  );
}
