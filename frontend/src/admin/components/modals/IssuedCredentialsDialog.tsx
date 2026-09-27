import { useState } from 'react';
import { Check, Copy, Download, KeyRound } from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { toCsv } from '../../../services/csv';

/**
 * Lists temporary passwords the server issued for newly created students
 * or faculty (single create or bulk import). Each account must choose its
 * own password at first sign-in; these are shown once and then discarded.
 */
export function IssuedCredentialsDialog() {
  const { issuedCredentials, clearIssuedCredentials } = useData();
  const [copied, setCopied] = useState(false);
  if (issuedCredentials.length === 0) return null;

  const asText = () => issuedCredentials.map((c) => `${c.name} (${c.role}) — ${c.email} — ${c.temporaryPassword}`).join('\n');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(asText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — values stay visible */
    }
  };

  const downloadCsv = () => {
    const rows = [['Name', 'Role', 'Login email', 'Temporary password'], ...issuedCredentials.map((c) => [c.name, c.role, c.email, c.temporaryPassword])];
    const blob = new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `new-accounts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 px-4">
      <div role="dialog" aria-modal="true" aria-labelledby="issued-title" className="w-full max-w-lg bg-white border border-[#e5e7eb] shadow-xl">
        <div className="p-5 border-b border-[#e5e7eb] flex items-center gap-3">
          <div className="w-9 h-9 bg-[#f3f4f6] flex items-center justify-center">
            <KeyRound className="w-4 h-4 text-[#111827]" />
          </div>
          <div>
            <h2 id="issued-title" className="text-[15px] font-semibold text-[#111827]">
              {issuedCredentials.length === 1 ? 'Account created' : `${issuedCredentials.length} accounts created`}
            </h2>
            <p className="text-[12px] text-[#6b7280]">Temporary sign-in details — shown only once</p>
          </div>
        </div>
        <div className="max-h-72 overflow-y-auto divide-y divide-[#f3f4f6]">
          {issuedCredentials.map((c) => (
            <div key={`${c.role}-${c.email}`} className="px-5 py-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[13px] text-[#111827] font-medium truncate">{c.name} <span className="text-[11px] text-[#6b7280] font-normal capitalize">· {c.role}</span></p>
                <p className="text-[12px] text-[#6b7280] truncate">{c.email}</p>
              </div>
              <span className="font-mono text-[13px] font-semibold text-[#111827] select-all shrink-0">{c.temporaryPassword}</span>
            </div>
          ))}
        </div>
        <p className="px-5 py-3 text-[12px] text-[#6b7280] border-t border-[#e5e7eb] leading-relaxed">
          A welcome email with these details was sent where email is configured. Share them securely — each person must set a new password when they first sign in.
        </p>
        <div className="p-4 border-t border-[#e5e7eb] flex justify-end gap-2">
          <button type="button" onClick={downloadCsv} className="flex items-center gap-1.5 px-3 py-2 text-[13px] text-[#374151] border border-[#e5e7eb] hover:bg-[#f9fafb] transition-colors">
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button type="button" onClick={copy} className="flex items-center gap-1.5 px-3 py-2 text-[13px] text-[#374151] border border-[#e5e7eb] hover:bg-[#f9fafb] transition-colors">
            {copied ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />} {copied ? 'Copied' : 'Copy'}
          </button>
          <button type="button" onClick={clearIssuedCredentials} className="px-4 py-2 text-[13px] font-medium text-white bg-[#111827] hover:bg-black transition-colors">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
