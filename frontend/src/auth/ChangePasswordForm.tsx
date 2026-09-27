import { useState, type FormEvent } from "react";
import { api } from "../services/apiClient";

interface ChangePasswordFormProps {
  /** Called with the fresh access token the server issues after the change. */
  onChanged: (accessToken: string) => void;
  onCancel?: () => void;
  submitLabel?: string;
}

// Mirrors the server policy (utils/passwordPolicy.js) so users see the
// rule before submitting; the server remains the authority.
const policyError = (pw: string) => {
  if (pw.length < 8) return "Use at least 8 characters.";
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return "Include at least one letter and one number.";
  return null;
};

const inputClass =
  "w-full px-3 py-2 text-sm border border-[#d1d5db] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1d4ed8] focus:border-transparent";
const labelClass = "text-xs font-semibold text-[#374151] uppercase tracking-wide";

export function ChangePasswordForm({ onChanged, onCancel, submitLabel = "Update password" }: ChangePasswordFormProps) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const rule = policyError(next);
    if (rule) return setError(rule);
    if (next !== confirm) return setError("The new passwords don't match.");
    if (next === current) return setError("Choose a password different from the current one.");
    setSaving(true);
    try {
      const res = await api.post<{ data: { accessToken: string } }>("/auth/change-password", {
        currentPassword: current,
        newPassword: next,
      });
      onChanged(res.data.accessToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change the password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <label htmlFor="cp-current" className={labelClass}>Current password</label>
        <input id="cp-current" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} className={inputClass} />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="cp-new" className={labelClass}>New password</label>
        <input id="cp-new" type="password" autoComplete="new-password" required value={next} onChange={(e) => setNext(e.target.value)} className={inputClass} />
        <p className="text-xs text-[#6b7280]">At least 8 characters, with a letter and a number.</p>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="cp-confirm" className={labelClass}>Confirm new password</label>
        <input id="cp-confirm" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">{error}</p>
      )}
      <div className="flex gap-2">
        {onCancel && (
          <button type="button" onClick={onCancel} className="flex-1 py-2.5 text-sm font-semibold text-[#374151] bg-white border border-[#d1d5db] hover:bg-[#f9fafb] rounded-lg transition-colors">
            Cancel
          </button>
        )}
        <button type="submit" disabled={saving || !current || !next || !confirm} className="flex-1 py-2.5 text-sm font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
          {saving ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
