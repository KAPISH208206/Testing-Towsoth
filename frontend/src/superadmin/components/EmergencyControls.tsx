import { AlertOctagon, Power, Pause, Database, Activity, Shield, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { superAdminApi } from "../services/apiClient";

interface ApiResponse<T> { success: boolean; data: T; message?: string }
interface SystemStatus { isFrozen: boolean; isKilled: boolean; database: string }
interface AuditLogEntry { id: string; timestamp: string; user: string; action: string; details: string }

type PendingAction = { type: 'kill'; activate: boolean } | { type: 'freeze'; freeze: boolean } | null;

export function EmergencyControls() {
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isActing, setIsActing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [recentActions, setRecentActions] = useState<AuditLogEntry[]>([]);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [reason, setReason] = useState('');

  const loadRecentActions = () => {
    superAdminApi
      .get<ApiResponse<{ logs: AuditLogEntry[] }>>("/audit-logs?limit=50")
      .then((res) => setRecentActions(res.data.logs.filter((l) => l.action.startsWith("system."))))
      .catch(() => {
        // Leave empty — the section shows an honest "none yet" state.
      });
  };

  const loadStatus = () => {
    setIsLoading(true);
    superAdminApi
      .get<ApiResponse<SystemStatus>>("/system/status")
      .then((res) => setStatus(res.data))
      .catch(() => {
        // Leave status null — the page shows a clear error state below.
      })
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    loadStatus();
    loadRecentActions();
  }, []);

  const handleToggleKillSwitch = () => {
    if (!status) return;
    setPendingAction({ type: 'kill', activate: !status.isKilled });
    setReason('');
  };

  const handleToggleFreeze = () => {
    if (!status) return;
    setPendingAction({ type: 'freeze', freeze: !status.isFrozen });
    setReason('');
  };

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    setIsActing(true);
    setActionError(null);
    setPendingAction(null);
    try {
      if (pendingAction.type === 'kill') {
        await superAdminApi.post<ApiResponse<{ isKilled: boolean }>>("/system/kill-switch", {
          activate: pendingAction.activate,
          reason: reason.trim(),
        });
        toast.success(pendingAction.activate ? 'Kill switch activated' : 'Kill switch deactivated');
      } else {
        await superAdminApi.post<ApiResponse<{ isFrozen: boolean }>>("/system/freeze", {
          freeze: pendingAction.freeze,
          reason: reason.trim(),
        });
        toast.success(pendingAction.freeze ? 'Platform frozen' : 'Platform unfrozen');
      }
      loadStatus();
      loadRecentActions();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Action failed.';
      setActionError(msg);
      toast.error(msg);
    } finally {
      setIsActing(false);
      setReason('');
    }
  };

  const handleCancelAction = () => {
    setPendingAction(null);
    setReason('');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#f5f6f8] p-6">
      {/* Inline confirm modal — replaces browser confirm/prompt */}
      {pendingAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full mx-4">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <AlertOctagon className="w-5 h-5 text-red-600 flex-shrink-0" />
                <h2 className="text-[#1f2937] font-semibold">
                  {pendingAction.type === 'kill'
                    ? pendingAction.activate ? 'Activate Kill Switch?' : 'Deactivate Kill Switch?'
                    : pendingAction.freeze ? 'Freeze Platform?' : 'Unfreeze Platform?'}
                </h2>
              </div>
              <button onClick={handleCancelAction} className="p-1 hover:bg-gray-100 rounded">
                <X className="w-4 h-4 text-[#6b7280]" />
              </button>
            </div>
            <p className="text-[13px] text-[#6b7280] mb-4">
              {pendingAction.type === 'kill' && pendingAction.activate
                ? 'This will lock out every student, faculty, and admin from the entire platform immediately. Super Admin access is preserved. This action is audit-logged.'
                : pendingAction.type === 'kill'
                ? 'This will restore access for all users. This action is audit-logged.'
                : pendingAction.freeze
                ? 'This will block all write operations platform-wide. Read access remains available. Super Admin writes are preserved.'
                : 'This will restore normal write access for all users.'}
            </p>
            {((pendingAction.type === 'kill' && pendingAction.activate) || (pendingAction.type === 'freeze' && pendingAction.freeze)) && (
              <div className="mb-4">
                <label className="block text-[12px] font-medium text-[#374151] mb-1">
                  Reason (optional — recorded in audit log)
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Scheduled maintenance"
                  className="w-full px-3 py-2 text-[13px] border border-[#d1d5db] rounded focus:outline-none focus:ring-2 focus:ring-red-300"
                  autoFocus
                  onKeyDown={(e) => { if (e.key === 'Enter') handleConfirmAction(); if (e.key === 'Escape') handleCancelAction(); }}
                />
              </div>
            )}
            <div className="flex justify-end gap-3">
              <button
                onClick={handleCancelAction}
                className="px-4 py-2 text-[13px] font-medium text-[#374151] bg-[#f3f4f6] hover:bg-[#e5e7eb] rounded transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmAction}
                className={`px-4 py-2 text-[13px] font-medium text-white rounded transition-colors ${
                  pendingAction.type === 'kill' && pendingAction.activate
                    ? 'bg-red-600 hover:bg-red-700'
                    : pendingAction.type === 'freeze' && pendingAction.freeze
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="max-w-[1200px] mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <AlertOctagon className="w-6 h-6 text-red-600" />
          <div>
            <h1 className="text-[#1f2937] mb-1">Emergency Controls</h1>
            <p className="text-[13px] text-[#6b7280]">Real, enforced platform-wide overrides</p>
          </div>
        </div>

        {/* Warning Banner */}
        <div className="bg-red-50 border border-red-200 rounded p-4">
          <div className="flex items-start gap-3">
            <AlertOctagon className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-red-700 mb-1 font-medium">Critical Controls Area</h3>
              <p className="text-[13px] text-red-700 leading-relaxed">
                These controls are genuinely enforced on every request across the platform. Super Admin access is
                never blocked by either control, so you can always undo an action here. Every change is audit-logged.
              </p>
            </div>
          </div>
        </div>

        {actionError && (
          <div className="bg-red-50 border border-red-200 rounded p-3 text-[13px] text-red-700">{actionError}</div>
        )}

        {isLoading ? (
          <div className="bg-white border border-[#e8eaed] rounded p-8 text-center text-[13px] text-[#6b7280]">
            Loading real system status…
          </div>
        ) : !status ? (
          <div className="bg-white border border-[#e8eaed] rounded p-8 text-center text-[13px] text-red-600">
            Couldn't load system status. Try refreshing the page.
          </div>
        ) : (
          <>
            {/* Emergency Actions Grid */}
            <div className="grid grid-cols-2 gap-5">
              {/* Kill Switch */}
              <div className="bg-white border-2 border-red-200 rounded p-5">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-red-50 rounded flex items-center justify-center">
                      <Power className="w-5 h-5 text-red-600" />
                    </div>
                    <div>
                      <h2 className="text-[#1f2937] mb-0.5 font-medium">System Kill Switch</h2>
                      <p className="text-[12px] text-[#6b7280]">Locks out every non-Super-Admin user, platform-wide</p>
                    </div>
                  </div>
                  <div className={`px-2 py-0.5 rounded text-[11px] font-medium ${status.isKilled ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>
                    {status.isKilled ? "ACTIVATED" : "STANDBY"}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="text-[13px] text-[#1f2937] bg-[#fafbfc] p-3 rounded border border-[#e8eaed]">
                    <p className="mb-1.5 font-medium">This actually does:</p>
                    <ul className="space-y-0.5 text-[12px] text-[#6b7280]">
                      <li>• Rejects every request (read and write) from students, faculty, and admins</li>
                      <li>• Super Admin access always remains available, so this can always be undone</li>
                      <li>• Logs the action to the real audit trail</li>
                    </ul>
                  </div>

                  <button
                    onClick={handleToggleKillSwitch}
                    disabled={isActing}
                    className={`w-full py-2.5 rounded transition-colors font-medium text-[13px] disabled:opacity-50 ${
                      status.isKilled ? "bg-emerald-600 hover:bg-emerald-700 text-white" : "bg-red-600 hover:bg-red-700 text-white"
                    }`}
                  >
                    {isActing ? "Working…" : status.isKilled ? "DEACTIVATE KILL SWITCH" : "ACTIVATE KILL SWITCH"}
                  </button>
                </div>
              </div>

              {/* System Freeze */}
              <div className="bg-white border-2 border-amber-200 rounded p-5">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-amber-50 rounded flex items-center justify-center">
                      <Pause className="w-5 h-5 text-amber-600" />
                    </div>
                    <div>
                      <h2 className="text-[#1f2937] mb-0.5 font-medium">System Freeze</h2>
                      <p className="text-[12px] text-[#6b7280]">Blocks writes platform-wide, reads stay available</p>
                    </div>
                  </div>
                  <div className={`px-2 py-0.5 rounded text-[11px] font-medium ${status.isFrozen ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>
                    {status.isFrozen ? "FROZEN" : "ACTIVE"}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="text-[13px] text-[#1f2937] bg-[#fafbfc] p-3 rounded border border-[#e8eaed]">
                    <p className="mb-1.5 font-medium">This actually does:</p>
                    <ul className="space-y-0.5 text-[12px] text-[#6b7280]">
                      <li>• Rejects create/update/delete requests from non-Super-Admin users</li>
                      <li>• Everyone can still view their existing data</li>
                      <li>• Super Admin can still make changes, including unfreezing</li>
                    </ul>
                  </div>

                  <button
                    onClick={handleToggleFreeze}
                    disabled={isActing}
                    className={`w-full py-2.5 rounded transition-colors font-medium text-[13px] disabled:opacity-50 ${
                      status.isFrozen ? "bg-emerald-600 hover:bg-emerald-700 text-white" : "bg-amber-600 hover:bg-amber-700 text-white"
                    }`}
                  >
                    {isActing ? "Working…" : status.isFrozen ? "UNFREEZE SYSTEM" : "FREEZE SYSTEM"}
                  </button>
                </div>
              </div>
            </div>

            {/* System Status — real */}
            <div className="bg-white border border-[#e8eaed] rounded p-5">
              <div className="flex items-center gap-2.5 mb-5">
                <Activity className="w-4 h-4 text-[#1e40af]" />
                <h2 className="text-[#1f2937]">Current System Status</h2>
              </div>

              <div className="grid grid-cols-3 gap-8">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] text-[#6b7280]">Database</span>
                  <div className="flex items-center gap-1.5">
                    <div className={`w-1.5 h-1.5 rounded-full ${status.database === "connected" ? "bg-emerald-600" : "bg-red-600"}`} />
                    <span className="text-[12px] text-[#1f2937] capitalize">{status.database}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[13px] text-[#6b7280]">Write Access</span>
                  <div className="flex items-center gap-1.5">
                    <div className={`w-1.5 h-1.5 rounded-full ${!status.isFrozen && !status.isKilled ? "bg-emerald-600" : "bg-amber-600"}`} />
                    <span className="text-[12px] text-[#1f2937]">{status.isFrozen || status.isKilled ? "Blocked" : "Open"}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[13px] text-[#6b7280]">Platform Access</span>
                  <div className="flex items-center gap-1.5">
                    <div className={`w-1.5 h-1.5 rounded-full ${!status.isKilled ? "bg-emerald-600" : "bg-red-600"}`} />
                    <span className="text-[12px] text-[#1f2937]">{status.isKilled ? "Locked" : "Open"}</span>
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-[#9ca3af] mt-4">
                <Database className="w-3 h-3 inline mr-1" />
                Real service health checks (CDN, email, background jobs, etc.) aren't built for this platform yet —
                only what's shown above is genuinely monitored.
              </p>
            </div>

            {/* Not yet built — honestly disabled rather than faked */}
            <div className="bg-white border border-[#e8eaed] rounded p-5">
              <h2 className="text-[#1f2937] mb-3">Not Yet Available</h2>
              <p className="text-[13px] text-[#6b7280] mb-3">
                Force restart and backup/disaster recovery aren't built — there's no real backup system or
                process-management integration in this platform yet. Showing fake controls for either would risk
                someone believing a real backup exists when it doesn't.
              </p>
              <div className="grid grid-cols-2 gap-4">
                <button disabled className="py-2.5 bg-[#f3f4f6] text-[#9ca3af] rounded font-medium text-[13px] cursor-not-allowed">
                  Force System Restart
                </button>
                <button disabled className="py-2.5 bg-[#f3f4f6] text-[#9ca3af] rounded font-medium text-[13px] cursor-not-allowed">
                  Restore From Backup
                </button>
              </div>
            </div>

            {/* Recent Emergency Actions — real, from the actual audit log */}
            <div className="bg-white border border-[#e8eaed] rounded p-5">
              <div className="flex items-center gap-2.5 mb-4">
                <Shield className="w-4 h-4 text-[#6b7280]" />
                <h2 className="text-[#1f2937]">Recent Emergency Actions</h2>
              </div>

              <div className="space-y-2.5">
                {recentActions.length === 0 ? (
                  <div className="text-[13px] text-[#6b7280] text-center py-8">
                    No emergency actions recorded yet
                  </div>
                ) : (
                  recentActions.map((entry) => (
                    <div key={entry.id} className="flex items-start justify-between border-b border-[#f0f1f3] pb-2.5 last:border-0">
                      <div>
                        <p className="text-[13px] text-[#1f2937]">{entry.details}</p>
                        <p className="text-[11px] text-[#9ca3af]">{entry.user} · {new Date(entry.timestamp).toLocaleString()}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
