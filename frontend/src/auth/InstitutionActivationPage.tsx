import { useEffect, useState, type FormEvent } from "react";
import { api } from "../services/apiClient";
import { fetchInstitutionBranding, institutionSlugFromUrl, type InstitutionBranding } from "./institutionBranding";

// Activation tokens are 32 random bytes as hex (utils/institutionIdentity).
// A malformed link cannot be valid, so show the error screen immediately
// instead of letting the user fill in a form that cannot succeed.
const VALID_TOKEN = /^[a-f0-9]{64}$/i;

export function InstitutionActivationPage({ token }: { token: string }) {
  const malformed = !VALID_TOKEN.test(token);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [branding, setBranding] = useState<InstitutionBranding | null>(null);
  const [slug] = useState(() => institutionSlugFromUrl());
  const [activatedSlug, setActivatedSlug] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchInstitutionBranding(slug).then((result) => { if (active) setBranding(result); });
    return () => { active = false; };
  }, [slug]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (password !== confirmation) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const response = await api.post<{ data: { userId: string; email: string; institutionSlug: string | null } }>(
        `/auth/activate/${encodeURIComponent(token)}`,
        { password }
      );
      setActivatedSlug(response.data.institutionSlug || slug);
      setMessage(`Account ${response.data.userId} is active. You can now sign in with your User ID or email.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Activation failed.");
    } finally {
      setLoading(false);
    }
  };

  const primaryColor = branding?.branding.primaryColor || "#1d4ed8";
  const signInHref = activatedSlug ? `/login/${encodeURIComponent(activatedSlug)}` : "/";

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f5f6f8] px-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-xl shadow-sm border border-[#e5e7eb] p-8 space-y-5">
        <div className="text-center space-y-1">
          {branding?.branding.logoUrl && <img src={branding.branding.logoUrl} alt="" className="mx-auto h-12 max-w-40 object-contain" />}
          <h1 className="text-xl font-bold text-[#111827]">{branding?.name || "Activate administrator account"}</h1>
          <p className="text-sm text-[#6b7280]">Create a secure password to begin.</p>
        </div>
        {message && <p role="status" className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-3 py-2">{message}</p>}
        {error && <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">{error}</p>}
        {malformed && (
          <div role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2 space-y-1">
            <p className="font-semibold">This activation link is invalid.</p>
            <p>It may be incomplete. Open the full link from your invitation email, or ask your platform administrator to resend it.</p>
          </div>
        )}
        {!message && !malformed && <>
          <input required minLength={8} maxLength={128} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="New password" aria-label="New password" className="w-full px-3 py-2 text-sm border border-[#d1d5db] rounded-lg" autoComplete="new-password" />
          <input required minLength={8} maxLength={128} type="password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} placeholder="Confirm password" aria-label="Confirm password" className="w-full px-3 py-2 text-sm border border-[#d1d5db] rounded-lg" autoComplete="new-password" />
          <p className="text-[11px] text-[#6b7280]">At least 8 characters, with at least one letter and one number.</p>
          <button disabled={loading} style={{ backgroundColor: primaryColor }} className="w-full py-2.5 text-sm font-semibold text-white rounded-lg disabled:opacity-50">{loading ? "Activating…" : "Activate account"}</button>
          <p className="text-[11px] text-center text-[#9ca3af]">The link is single-use and expires 48 hours after it was sent. If it has expired, ask your platform administrator to resend the invitation.</p>
        </>}
        {message && <a href={signInHref} className="block text-center text-sm" style={{ color: primaryColor }}>Go to sign in</a>}
      </form>
    </div>
  );
}
