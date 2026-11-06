import { useState, type FormEvent } from "react";
import { api } from "../services/apiClient";

export function InstitutionActivationPage({ token }: { token: string }) {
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
      const response = await api.post<{ data: { userId: string; email: string } }>(`/auth/activate/${encodeURIComponent(token)}`, { password });
      setMessage(`Account ${response.data.userId} is active. You can now sign in with your User ID or email.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Activation failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f5f6f8] px-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-xl shadow-sm border border-[#e5e7eb] p-8 space-y-5">
        <div className="text-center space-y-1">
          <h1 className="text-xl font-bold text-[#111827]">Activate administrator account</h1>
          <p className="text-sm text-[#6b7280]">Create a secure password to begin.</p>
        </div>
        {message && <p role="status" className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-3 py-2">{message}</p>}
        {error && <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">{error}</p>}
        {!message && <>
          <input required minLength={8} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="New password" className="w-full px-3 py-2 text-sm border border-[#d1d5db] rounded-lg" autoComplete="new-password" />
          <input required minLength={8} type="password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} placeholder="Confirm password" className="w-full px-3 py-2 text-sm border border-[#d1d5db] rounded-lg" autoComplete="new-password" />
          <button disabled={loading} className="w-full py-2.5 text-sm font-semibold text-white bg-[#1d4ed8] rounded-lg disabled:opacity-50">{loading ? "Activating…" : "Activate account"}</button>
        </>}
        {message && <a href="/" className="block text-center text-sm text-[#1d4ed8]">Go to sign in</a>}
      </form>
    </div>
  );
}
