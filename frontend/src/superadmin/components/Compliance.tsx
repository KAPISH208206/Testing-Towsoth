import { Shield, FileText, Download, Search, CheckCircle2, Database, Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { superAdminApi } from "../services/apiClient";

interface ApiResponse<T> { success: boolean; data: T }
interface AuditLogEntry {
  id: string;
  timestamp: string;
  user: string;
  role: string;
  action: string;
  resource: string;
  details: string;
  ipAddress: string;
  status: "success" | "warning" | "error";
}

interface DataRetentionRule {
  id: number;
  category: string;
  retentionPeriod: string;
  appliesTo: string;
}

// Stated policy, not automated enforcement — no system anywhere in this
// backend actually auto-deletes records on a schedule. Shown as the
// real, intended policy rather than removed entirely, but honestly
// labeled below rather than implying it's actively enforced.
const retentionPolicy: DataRetentionRule[] = [
  { id: 1, category: "User Activity Logs", retentionPeriod: "7 years", appliesTo: "All institutions" },
  { id: 2, category: "Academic Records", retentionPeriod: "Indefinite", appliesTo: "All institutions" },
  { id: 3, category: "Session Data", retentionPeriod: "90 days", appliesTo: "All institutions" },
  { id: 4, category: "Audit Logs", retentionPeriod: "Indefinite", appliesTo: "Platform-wide" },
];

export function Compliance() {
  const [activeTab, setActiveTab] = useState("audit");
  const [searchTerm, setSearchTerm] = useState("");
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    superAdminApi
      .get<ApiResponse<{ logs: AuditLogEntry[] }>>("/audit-logs?limit=200")
      .then((res) => setLogs(res.data.logs))
      .finally(() => setIsLoading(false));
  }, []);

  const filteredLogs = logs.filter(
    (log) =>
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.user.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.resource.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleExportAuditLog = () => {
    if (filteredLogs.length === 0) return;
    const headers = ["Timestamp", "User", "Role", "Action", "Resource", "Details", "Status"];
    const rows = filteredLogs.map((l) => [l.timestamp, l.user, l.role, l.action, l.resource, l.details, l.status]);
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const tabs = [
    { id: "audit", label: "Audit Trail", icon: FileText },
    { id: "retention", label: "Data Retention", icon: Database },
    { id: "consent", label: "Consent Management", icon: CheckCircle2 },
    { id: "compliance", label: "Compliance Reports", icon: Shield },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-[#f5f6f8]">
      <div className="p-6 border-b border-[#e8eaed] bg-white">
        <div className="max-w-[1600px] mx-auto">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h1 className="text-[#1f2937] mb-1">Data & Compliance</h1>
              <p className="text-[13px] text-[#6b7280]">Real audit trail and stated data policies</p>
            </div>
            <button
              onClick={handleExportAuditLog}
              disabled={filteredLogs.length === 0}
              className="flex items-center gap-1.5 px-3 py-2 bg-white border border-[#d8dce2] rounded text-[12px] text-[#1f2937] hover:bg-[#f5f6f8] transition-colors disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Export Audit Log
            </button>
          </div>

          {/* Real stats — no fabricated "GDPR Compliant" / "Encryption Active" / "100% Data Residency" claims */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="flex items-center gap-2 mb-2">
                <FileText className="w-4 h-4 text-[#1e40af]" />
                <span className="text-[12px] text-[#6b7280]">Real Audit Log Entries (last 200)</span>
              </div>
              <div className="text-[20px] text-[#1f2937] font-semibold">{logs.length.toLocaleString()}</div>
            </div>
            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="flex items-center gap-2 mb-2">
                <Lock className="w-4 h-4 text-[#1e40af]" />
                <span className="text-[12px] text-[#6b7280]">Data Isolation</span>
              </div>
              <div className="text-[20px] text-emerald-700 font-semibold">Institution-scoped</div>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 border-b border-[#e8eaed] mt-5">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-2.5 text-[13px] border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? "border-[#1e40af] text-[#1e40af] font-medium"
                      : "border-transparent text-[#6b7280] hover:text-[#1f2937]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="p-6">
        <div className="max-w-[1600px] mx-auto">
          {activeTab === "audit" && (
            <div className="bg-white border border-[#e8eaed] rounded">
              <div className="p-4 border-b border-[#e8eaed]">
                <div className="relative max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#9ca3af]" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search real audit log…"
                    className="w-full pl-9 pr-3 py-2 border border-[#d8dce2] rounded text-[13px]"
                  />
                </div>
              </div>
              {isLoading ? (
                <p className="p-8 text-center text-[13px] text-[#6b7280]">Loading real audit log…</p>
              ) : filteredLogs.length === 0 ? (
                <p className="p-8 text-center text-[13px] text-[#9ca3af]">No matching audit entries.</p>
              ) : (
                <table className="w-full">
                  <thead className="bg-[#fafbfc] border-b border-[#e8eaed]">
                    <tr>
                      <th className="text-left text-[11px] text-[#6b7280] uppercase tracking-wider px-4 py-2.5">Timestamp</th>
                      <th className="text-left text-[11px] text-[#6b7280] uppercase tracking-wider px-4 py-2.5">User</th>
                      <th className="text-left text-[11px] text-[#6b7280] uppercase tracking-wider px-4 py-2.5">Action</th>
                      <th className="text-left text-[11px] text-[#6b7280] uppercase tracking-wider px-4 py-2.5">Resource</th>
                      <th className="text-left text-[11px] text-[#6b7280] uppercase tracking-wider px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLogs.map((log) => (
                      <tr key={log.id} className="border-b border-[#f0f1f3]">
                        <td className="px-4 py-2.5 text-[12px] text-[#6b7280]">{new Date(log.timestamp).toLocaleString()}</td>
                        <td className="px-4 py-2.5 text-[13px] text-[#1f2937]">{log.user}</td>
                        <td className="px-4 py-2.5 text-[13px] text-[#1f2937]">{log.action}</td>
                        <td className="px-4 py-2.5 text-[12px] text-[#6b7280]">{log.resource}</td>
                        <td className="px-4 py-2.5">
                          <span className={`text-[11px] px-2 py-0.5 rounded ${
                            log.status === "success" ? "bg-emerald-50 text-emerald-700" : log.status === "warning" ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-700"
                          }`}>
                            {log.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === "retention" && (
            <div className="bg-white border border-[#e8eaed] rounded p-5">
              <h2 className="text-[#1f2937] mb-1">Data Retention Policy</h2>
              <p className="text-[12px] text-[#6b7280] mb-4">
                The stated policy this platform intends to follow — not yet backed by automated enforcement (no
                scheduled deletion job exists anywhere in this backend).
              </p>
              <div className="space-y-2">
                {retentionPolicy.map((rule) => (
                  <div key={rule.id} className="flex items-center justify-between p-3 bg-[#fafbfc] rounded border border-[#e8eaed]">
                    <div>
                      <div className="text-[13px] text-[#1f2937] font-medium">{rule.category}</div>
                      <div className="text-[12px] text-[#6b7280]">{rule.appliesTo}</div>
                    </div>
                    <span className="text-[13px] text-[#1f2937]">{rule.retentionPeriod}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "consent" && (
            <div className="bg-white border border-[#e8eaed] rounded p-5">
              <h2 className="text-[#1f2937] mb-4">Consent Management</h2>
              <div className="text-center py-12 text-[#6b7280]">
                <CheckCircle2 className="w-10 h-10 mx-auto mb-3 text-[#d1d5db]" />
                <p>Consent tracking isn't built yet.</p>
                <p className="mt-1 text-[12px]">No system in this platform currently records or manages user consent preferences.</p>
              </div>
            </div>
          )}

          {activeTab === "compliance" && (
            <div className="bg-white border border-[#e8eaed] rounded p-5">
              <h2 className="text-[#1f2937] mb-4">Compliance Reports</h2>
              <div className="text-center py-12 text-[#6b7280]">
                <FileText className="w-10 h-10 mx-auto mb-3 text-[#d1d5db]" />
                <p>Report generation isn't built yet.</p>
                <p className="mt-1 text-[12px]">
                  Use "Export Audit Log" above for the real, underlying data — formatted compliance reports (GDPR,
                  security audit, DPA) aren't generated anywhere in this platform yet.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
