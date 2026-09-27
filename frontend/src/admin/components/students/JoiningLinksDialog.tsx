import { useCallback, useEffect, useState } from 'react';
import { Link2, X } from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { listJoiningLinks, revokeJoiningLink, type JoiningLinkSummary } from '../../services/joiningLinkService';

type LinkState = 'pending' | 'used' | 'expired' | 'revoked';

const stateOf = (l: JoiningLinkSummary): LinkState =>
  l.isUsed ? 'used' : l.isRevoked ? 'revoked' : l.isExpired ? 'expired' : 'pending';

const STATE_STYLE: Record<LinkState, string> = {
  pending: 'bg-[#dbeafe] border-[#93c5fd] text-[#1d4ed8]',
  used: 'bg-[#d1fae5] border-[#86efac] text-[#059669]',
  expired: 'bg-[#f3f4f6] border-[#d1d5db] text-[#6b7280]',
  revoked: 'bg-[#fee2e2] border-[#fca5a5] text-[#b91c1c]',
};

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

/** Every joining link this institution issued, with revoke for ones not yet used. */
export function JoiningLinksDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { batches } = useData();
  const [links, setLinks] = useState<JoiningLinkSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setLinks(await listJoiningLinks());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load joining links.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const batchName = (id: string) => batches.find((b) => b.id === id)?.name ?? 'Unknown batch';
  const pending = links.filter((l) => stateOf(l) === 'pending');
  const shown = showAll ? links : pending;

  const revoke = async (link: JoiningLinkSummary) => {
    if (!window.confirm(`Revoke the joining link for ${link.name}? It will stop working immediately.`)) return;
    setRevoking(link.id);
    try {
      await revokeJoiningLink(link.id);
      setLinks((prev) => prev.map((l) => (l.id === link.id ? { ...l, isRevoked: true } : l)));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not revoke the link.');
    } finally {
      setRevoking(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 px-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="joining-links-title"
        className="w-full max-w-2xl bg-white border border-[#e5e7eb] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-[#e5e7eb] flex items-center gap-3">
          <div className="w-9 h-9 bg-[#f3f4f6] flex items-center justify-center">
            <Link2 className="w-4 h-4 text-[#111827]" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 id="joining-links-title" className="text-[15px] font-semibold text-[#111827]">Joining links</h2>
            <p className="text-[12px] text-[#6b7280]">{pending.length} waiting to be used · revoke any link sent to the wrong person</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1.5 hover:bg-[#f3f4f6]">
            <X className="w-4 h-4 text-[#6b7280]" />
          </button>
        </div>

        {error && <div role="alert" className="mx-5 mt-4 px-3 py-2 bg-[#fef2f2] border border-[#fecaca] text-[12px] text-[#b91c1c]">{error}</div>}

        <div className="px-5 pt-4 flex items-center gap-2 text-[12px]">
          <button onClick={() => setShowAll(false)} className={`px-2.5 py-1 border ${!showAll ? 'bg-[#111827] text-white border-[#111827]' : 'border-[#e5e7eb] text-[#374151]'}`}>
            Waiting ({pending.length})
          </button>
          <button onClick={() => setShowAll(true)} className={`px-2.5 py-1 border ${showAll ? 'bg-[#111827] text-white border-[#111827]' : 'border-[#e5e7eb] text-[#374151]'}`}>
            All ({links.length})
          </button>
        </div>

        <div className="max-h-[420px] overflow-y-auto mt-3 border-t border-[#f3f4f6] divide-y divide-[#f3f4f6]">
          {loading && links.length === 0 ? (
            <p className="px-5 py-8 text-center text-[13px] text-[#6b7280]">Loading…</p>
          ) : shown.length === 0 ? (
            <p className="px-5 py-8 text-center text-[13px] text-[#6b7280]">
              {showAll ? 'No joining links have been created yet.' : 'No joining links are waiting to be used.'}
            </p>
          ) : (
            shown.map((l) => {
              const state = stateOf(l);
              return (
                <div key={l.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] text-[#111827] font-medium truncate">
                      {l.name} <span className="text-[11px] text-[#6b7280] font-normal">· roll {l.rollNo} · {batchName(l.batchId)}</span>
                    </p>
                    <p className="text-[12px] text-[#6b7280] truncate">
                      {l.email || 'No email'} · created {formatDate(l.createdAt)}{l.createdByAdminName ? ` by ${l.createdByAdminName}` : ''}
                      {state === 'pending' && ` · expires ${formatDate(l.expiresAt)}`}
                      {state === 'used' && ` · used ${formatDate(l.usedAt)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`px-2 py-0.5 text-[11px] border capitalize ${STATE_STYLE[state]}`}>{state}</span>
                    {state === 'pending' && (
                      <button
                        onClick={() => revoke(l)}
                        disabled={revoking === l.id}
                        className="px-2.5 py-1 text-[12px] text-[#b91c1c] border border-[#fecaca] hover:bg-[#fef2f2] disabled:opacity-50"
                      >
                        {revoking === l.id ? 'Revoking…' : 'Revoke'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="p-4 border-t border-[#e5e7eb] flex justify-end">
          <button type="button" onClick={onClose} className="px-4 py-2 text-[13px] font-medium text-white bg-[#111827] hover:bg-black transition-colors">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
