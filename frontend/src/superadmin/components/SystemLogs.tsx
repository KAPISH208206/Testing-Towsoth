import { Terminal, AlertCircle, Info, CheckCircle2, XCircle, Search, RefreshCw, Download, Calendar } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { superAdminApi } from "../services/apiClient";
import { toCsv } from "../../services/csv";
import { useEscapeKey } from "../hooks/useEscapeKey";

interface AuditLogEntry {
  id: string;
  timestamp: string;
  user: string;
  role: "student" | "faculty" | "admin" | "super_admin" | "system";
  action: string;
  resource: string;
  details: string;
  ipAddress: string;
  status: "success" | "warning" | "error";
}

interface ApiResponse<T> { success: boolean; message: string; data: T; }

const ROLE_TABS: { id: string; label: string }[] = [
  { id: "all", label: "All Activity" },
  { id: "student", label: "Student" },
  { id: "faculty", label: "Faculty" },
  { id: "admin", label: "Admin" },
  { id: "super_admin", label: "Super Admin" },
  { id: "system", label: "System" },
];

export function SystemLogs() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);
  useEscapeKey(selectedLog !== null, () => setSelectedLog(null));
  const [autoRefresh, setAutoRefresh] = useState(false);

  const fetchLogs = async () => {
    try {
      const params = new URLSearchParams({ limit: "300" });
      if (activeTab !== "all") params.set("role", activeTab);
      if (statusFilter !== "all") params.set("status", statusFilter);
      const res = await superAdminApi.get<ApiResponse<{ logs: AuditLogEntry[] }>>(`/audit-logs?${params.toString()}`);
      setLogs(res.data.logs);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load activity logs.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    setIsLoading(true);
    fetchLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, statusFilter]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(fetchLogs, 10000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRefresh, activeTab, statusFilter]);

  const filteredLogs = useMemo(() => {
    const normalized = searchTerm.toLowerCase();
    return logs.filter((log) =>
      !normalized ||
      log.action.toLowerCase().includes(normalized) ||
      log.resource.toLowerCase().includes(normalized) ||
      log.user.toLowerCase().includes(normalized) ||
      log.details.toLowerCase().includes(normalized)
    );
  }, [logs, searchTerm]);

  const stats = useMemo(() => ({
    total: logs.length,
    errors: logs.filter((l) => l.status === "error").length,
    warnings: logs.filter((l) => l.status === "warning").length,
    success: logs.filter((l) => l.status === "success").length,
  }), [logs]);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "error": return <XCircle className="w-3.5 h-3.5 text-red-600" />;
      case "warning": return <AlertCircle className="w-3.5 h-3.5 text-amber-600" />;
      default: return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "error": return "text-red-700 bg-red-100";
      case "warning": return "text-amber-700 bg-amber-100";
      default: return "text-emerald-700 bg-emerald-100";
    }
  };

  const handleExport = () => {
    const headers = ["Timestamp", "Role", "User", "Action", "Resource", "Status", "IP Address", "Details"];
    const rows = filteredLogs.map((l) => [l.timestamp, l.role, l.user, l.action, l.resource, l.status, l.ipAddress, l.details]);
    const csv = toCsv([headers, ...rows]);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `activity-log-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#f5f6f8]">
      {/* Header */}
      <div className="p-6 border-b border-[#e8eaed] bg-white">
        <div className="max-w-[1600px] mx-auto">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h1 className="text-[#1f2937] mb-1">Activity Log</h1>
              <p className="text-[13px] text-[#6b7280]">Real actions taken across the platform — every create, update, delete, login, and permission change, by whoever did it.</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setAutoRefresh(!autoRefresh)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded text-[12px] transition-colors ${
                  autoRefresh
                    ? "bg-emerald-600 text-white hover:bg-emerald-700"
                    : "bg-white border border-[#d8dce2] text-[#1f2937] hover:bg-[#f5f6f8]"
                }`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${autoRefresh ? "animate-spin" : ""}`} />
                Auto Refresh
              </button>
              <button
                onClick={handleExport}
                disabled={filteredLogs.length === 0}
                className="flex items-center gap-1.5 px-3 py-2 bg-[#1e40af] rounded text-[12px] text-white hover:bg-[#1e3a8a] transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5" />
                Export
              </button>
            </div>
          </div>

          {/* Stats — derived from the real fetched logs, not fabricated */}
          <div className="grid grid-cols-4 gap-4">
            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="flex items-center gap-2 mb-2">
                <Terminal className="w-4 h-4 text-[#1e40af]" />
                <span className="text-[12px] text-[#6b7280]">Total (this view)</span>
              </div>
              <div className="text-[24px] text-[#1f2937] font-semibold tracking-tight">{stats.total.toLocaleString()}</div>
            </div>
            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="flex items-center gap-2 mb-2">
                <XCircle className="w-4 h-4 text-red-600" />
                <span className="text-[12px] text-[#6b7280]">Errors</span>
              </div>
              <div className="text-[24px] text-red-700 font-semibold tracking-tight">{stats.errors}</div>
            </div>
            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                <span className="text-[12px] text-[#6b7280]">Warnings</span>
              </div>
              <div className="text-[24px] text-amber-700 font-semibold tracking-tight">{stats.warnings}</div>
            </div>
            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="flex items-center gap-2 mb-2">
                <Info className="w-4 h-4 text-emerald-600" />
                <span className="text-[12px] text-[#6b7280]">Success</span>
              </div>
              <div className="text-[24px] text-emerald-700 font-semibold tracking-tight">{stats.success}</div>
            </div>
          </div>

          {/* Role tabs */}
          <div className="flex gap-1 border-b border-[#e8eaed] mt-5 overflow-x-auto">
            {ROLE_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 text-[13px] whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? "text-[#1e40af] border-b-2 border-[#1e40af] font-medium"
                    : "text-[#6b7280] hover:text-[#1f2937]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filters & Logs */}
      <div className="p-6">
        <div className="max-w-[1600px] mx-auto space-y-4">
          <div className="flex gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9ca3af]" />
              <input
                type="text"
                placeholder="Search by action, resource, user, or details..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-white border border-[#d8dce2] rounded pl-9 pr-3 py-2 text-[13px] text-[#1f2937] placeholder:text-[#9ca3af] focus:outline-none focus:border-[#1e40af] focus:ring-1 focus:ring-[#1e40af]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-white border border-[#d8dce2] rounded px-3 py-2 text-[13px] text-[#1f2937]"
            >
              <option value="all">All Statuses</option>
              <option value="success">Success</option>
              <option value="warning">Warning</option>
              <option value="error">Error</option>
            </select>
            <button
              onClick={fetchLogs}
              className="flex items-center gap-1.5 px-3 py-2 bg-white border border-[#d8dce2] rounded text-[12px] text-[#1f2937] hover:bg-[#f5f6f8] transition-colors"
            >
              <Calendar className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>

          <div className="bg-white border border-[#e8eaed] rounded overflow-hidden">
            <div className="bg-[#1f2937] text-white px-4 py-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="w-3.5 h-3.5" />
                <span className="text-[12px] font-mono">Activity Log Viewer</span>
              </div>
              <span className="text-[11px] text-[#9ca3af] font-mono">{filteredLogs.length} entries</span>
            </div>

            <div className="max-h-[600px] overflow-y-auto">
              {isLoading && (
                <div className="px-4 py-8 text-center text-[13px] text-[#6b7280]">Loading activity…</div>
              )}
              {!isLoading && loadError && (
                <div className="px-4 py-8 text-center text-[13px] text-red-700">{loadError}</div>
              )}
              {!isLoading && !loadError && filteredLogs.length === 0 && (
                <div className="px-4 py-8 text-center text-[13px] text-[#6b7280]">No activity matches these filters.</div>
              )}
              {!isLoading && !loadError && filteredLogs.map((log) => (
                <div
                  key={log.id}
                  onClick={() => setSelectedLog(log)}
                  className="px-4 py-2.5 border-b border-[#e8eaed] hover:bg-[#fafbfc] cursor-pointer transition-colors font-mono text-[12px]"
                >
                  <div className="flex items-start gap-3">
                    <span className="text-[11px] text-[#6b7280] mt-0.5 shrink-0">
                      {new Date(log.timestamp).toLocaleString()}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      {getStatusIcon(log.status)}
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium uppercase ${getStatusColor(log.status)}`}>
                        {log.status}
                      </span>
                    </div>
                    <span className="px-1.5 py-0.5 bg-[#f5f6f8] rounded text-[10px] text-[#6b7280] uppercase shrink-0">
                      {log.role.replace("_", " ")}
                    </span>
                    <span className="text-[#1f2937] flex-1">{log.action} — {log.resource}</span>
                  </div>
                  <div className="ml-[220px] mt-1 text-[11px] text-[#6b7280]">
                    {log.user} {log.ipAddress !== "—" && `| IP: ${log.ipAddress}`}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Log Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 bg-black/20 flex items-center justify-center z-50" onClick={() => setSelectedLog(null)}>
          <div className="bg-white rounded border border-[#d8dce2] w-full max-w-3xl m-6" onClick={(e) => e.stopPropagation()}>
            <div className="bg-[#1f2937] text-white px-5 py-3 rounded-t flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4" />
                <span className="text-[13px] font-mono">Activity Detail</span>
              </div>
              <button onClick={() => setSelectedLog(null)} className="text-white hover:text-[#9ca3af] text-[20px] leading-none">
                ×
              </button>
            </div>

            <div className="p-5 space-y-4 font-mono text-[12px]">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-[11px] text-[#6b7280] mb-1">Timestamp</div>
                  <div className="text-[12px] text-[#1f2937]">{new Date(selectedLog.timestamp).toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#6b7280] mb-1">Status</div>
                  <div className="flex items-center gap-1.5">
                    {getStatusIcon(selectedLog.status)}
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium uppercase ${getStatusColor(selectedLog.status)}`}>
                      {selectedLog.status}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#6b7280] mb-1">Role</div>
                  <div className="text-[12px] text-[#1f2937] capitalize">{selectedLog.role.replace("_", " ")}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#6b7280] mb-1">Resource</div>
                  <div className="text-[12px] text-[#1f2937]">{selectedLog.resource}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#6b7280] mb-1">User</div>
                  <div className="text-[12px] text-[#1f2937]">{selectedLog.user}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#6b7280] mb-1">IP Address</div>
                  <div className="text-[12px] text-[#1f2937]">{selectedLog.ipAddress}</div>
                </div>
              </div>

              <div>
                <div className="text-[11px] text-[#6b7280] mb-1">Action</div>
                <div className="p-3 bg-[#fafbfc] rounded border border-[#e8eaed] text-[12px] text-[#1f2937]">
                  {selectedLog.action}
                </div>
              </div>

              {selectedLog.details && (
                <div>
                  <div className="text-[11px] text-[#6b7280] mb-1">Details</div>
                  <div className="p-3 bg-[#1f2937] text-emerald-400 rounded text-[11px] leading-relaxed">
                    {selectedLog.details}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-[#e8eaed]">
                <button
                  onClick={() => navigator.clipboard.writeText(JSON.stringify(selectedLog, null, 2))}
                  className="w-full px-3 py-2 bg-white border border-[#d8dce2] rounded text-[12px] text-[#1f2937] hover:bg-[#f5f6f8] transition-colors"
                >
                  Copy to Clipboard
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
