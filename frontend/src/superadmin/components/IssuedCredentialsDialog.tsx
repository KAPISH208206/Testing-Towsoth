import { useState } from "react";
import { KeyRound, Copy, Check } from "lucide-react";
import { useApp } from "../contexts/AppContext";

/**
 * Shows the generated administrator User ID or a one-time reset password.
 */
export function IssuedCredentialsDialog() {
  const { issuedCredentials: creds, clearIssuedCredentials } = useApp();
  const [copied, setCopied] = useState(false);
  if (!creds) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText([
        `Email: ${creds.email}`,
        creds.userId ? `User ID: ${creds.userId}` : `Temporary password: ${creds.temporaryPassword}`,
      ].join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — the values remain visible to copy manually */
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 px-4">
      <div role="dialog" aria-modal="true" aria-labelledby="issued-creds-title" className="w-full max-w-md bg-white border border-[#d8dce2] rounded-lg shadow-xl">
        <div className="p-5 border-b border-[#e8eaed] flex items-center gap-3">
          <div className="w-9 h-9 rounded bg-[#eff6ff] flex items-center justify-center">
            <KeyRound className="w-4 h-4 text-[#1e40af]" />
          </div>
          <div>
            <h2 id="issued-creds-title" className="text-[14px] font-semibold text-[#1f2937]">{creds.title}</h2>
            <p className="text-[12px] text-[#6b7280]">{creds.name}</p>
          </div>
        </div>
        <div className="p-5 space-y-3">
          <div className="bg-[#f5f6f8] border border-[#e8eaed] rounded p-3 space-y-2">
            <div className="flex justify-between gap-4 text-[12px]">
              <span className="text-[#6b7280]">Email</span>
              <span className="text-[#1f2937] font-medium break-all text-right">{creds.email}</span>
            </div>
            {creds.userId && <div className="flex justify-between gap-4 text-[12px]">
              <span className="text-[#6b7280]">Institution User ID</span>
              <span className="text-[#1f2937] font-mono font-semibold select-all">{creds.userId}</span>
            </div>}
            {creds.temporaryPassword && <div className="flex justify-between gap-4 text-[12px]">
              <span className="text-[#6b7280]">Temporary password</span>
              <span className="text-[#1f2937] font-mono font-semibold select-all">{creds.temporaryPassword}</span>
            </div>}
          </div>
          <p className="text-[12px] text-[#6b7280] leading-relaxed">
            {creds.userId
              ? `${creds.emailed ? "The activation invitation was emailed. " : "Email delivery is not configured; share the activation workflow securely. "}The administrator must activate the account before signing in.`
              : `${creds.emailed ? "These details were also emailed to the user. " : "Share these details with the user through a secure channel. "}The user must choose a new password when they first sign in.`}
          </p>
        </div>
        <div className="p-4 border-t border-[#e8eaed] flex justify-end gap-2">
          <button onClick={copy} className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#1f2937] border border-[#d8dce2] rounded hover:bg-[#f5f6f8] transition-colors">
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
          <button onClick={clearIssuedCredentials} className="px-3 py-1.5 text-[12px] font-medium text-white bg-[#1e40af] rounded hover:bg-[#1e3a8a] transition-colors">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
