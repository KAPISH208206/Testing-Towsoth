import { useState, type FormEvent, type ReactNode } from "react";
import { api } from "../services/apiClient";

export function ForgotPasswordPage() {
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
    <RecoveryCard title="Forgot password" subtitle="Enter your administrator email or User ID.">
      {message && <p role="status" className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-3 py-2">{message}</p>}
      {error && <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">{error}</p>}
      <form onSubmit={submit} className="space-y-4">
        <input required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="Email or TOW-ABC-ADM-001" className="w-full px-3 py-2 text-sm border border-[#d1d5db] rounded-lg" autoComplete="username" />
        <button disabled={loading} className="w-full py-2.5 text-sm font-semibold text-white bg-[#1d4ed8] rounded-lg disabled:opacity-50">{loading ? "Sending…" : "Send reset link"}</button>
      </form>
      <a href="/" className="block text-center text-sm text-[#1d4ed8]">Back to sign in</a>
    </RecoveryCard>
  );
}

export function ResetPasswordPage({ token }: { token: string }) {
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
    <RecoveryCard title="Reset password" subtitle="Choose a new password for your administrator account.">
      {message && <p role="status" className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-3 py-2">{message}</p>}
      {error && <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">{error}</p>}
      {!message && <form onSubmit={submit} className="space-y-4">
        <input required minLength={8} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="New password" className="w-full px-3 py-2 text-sm border border-[#d1d5db] rounded-lg" autoComplete="new-password" />
        <input required minLength={8} type="password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} placeholder="Confirm password" className="w-full px-3 py-2 text-sm border border-[#d1d5db] rounded-lg" autoComplete="new-password" />
        <button disabled={loading} className="w-full py-2.5 text-sm font-semibold text-white bg-[#1d4ed8] rounded-lg disabled:opacity-50">{loading ? "Saving…" : "Reset password"}</button>
      </form>}
      {message && <a href="/" className="block text-center text-sm text-[#1d4ed8]">Go to sign in</a>}
    </RecoveryCard>
  );
}

function RecoveryCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return <div className="min-h-screen flex items-center justify-center bg-[#f5f6f8] px-4"><div className="w-full max-w-sm bg-white rounded-xl shadow-sm border border-[#e5e7eb] p-8 space-y-5"><div className="text-center space-y-1"><h1 className="text-xl font-bold text-[#111827]">{title}</h1><p className="text-sm text-[#6b7280]">{subtitle}</p></div>{children}</div></div>;
}
