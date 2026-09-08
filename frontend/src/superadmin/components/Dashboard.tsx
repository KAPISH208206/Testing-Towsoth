import { useEffect, useState } from "react";
import { Activity, Building2, Users, GraduationCap, TrendingUp, AlertCircle } from "lucide-react";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { superAdminApi } from "../services/apiClient";

interface DashboardStats {
  totalInstitutions: number;
  activeInstitutions: number;
  suspendedInstitutions: number;
  totalUsers: number;
  breakdown: { students: number; faculty: number; admins: number };
  recentActivity: Array<{
    _id: string;
    actorName: string;
    actorRole: string;
    action: string;
    resource: string;
    status: "success" | "warning" | "error";
    createdAt: string;
  }>;
  institutionGrowth: { month: string; count: number }[];
  featureAdoption: { feature: string; usage: number }[];
}

interface ApiResponse<T> { success: boolean; data: T; }

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    superAdminApi
      .get<ApiResponse<DashboardStats>>("/dashboard")
      .then((res) => setStats(res.data))
      .catch((err) => setLoadError(err instanceof Error ? err.message : "Failed to load dashboard stats."))
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#f5f6f8]">
        <p className="text-[13px] text-[#6b7280]">Loading dashboard…</p>
      </div>
    );
  }

  if (loadError || !stats) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#f5f6f8]">
        <p className="text-[13px] text-red-700">{loadError || "Dashboard data unavailable."}</p>
      </div>
    );
  }

  const kpiData = [
    { label: "Active Institutions", value: stats.activeInstitutions.toLocaleString(), icon: Building2 },
    { label: "Total Users", value: stats.totalUsers.toLocaleString(), icon: Users },
    { label: "Total Faculty", value: stats.breakdown.faculty.toLocaleString(), icon: GraduationCap },
    { label: "Suspended Institutions", value: stats.suspendedInstitutions.toLocaleString(), icon: AlertCircle },
  ];

  const userBreakdownRows = [
    { label: "Students", count: stats.breakdown.students },
    { label: "Faculty", count: stats.breakdown.faculty },
    { label: "Admins", count: stats.breakdown.admins },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-[#f5f6f8] p-6">
      <div className="max-w-[1600px] mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[#1f2937] mb-1">System Overview</h1>
            <p className="text-[13px] text-[#6b7280]">Real-time platform data — institutions, users, and activity</p>
          </div>
          <div className="text-[12px] text-[#9ca3af]">
            Last updated: {new Date().toLocaleTimeString()}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-4 gap-4">
          {kpiData.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div key={kpi.label} className="bg-white border border-[#e8eaed] rounded p-4">
                <div className="w-9 h-9 bg-[#f5f6f8] rounded flex items-center justify-center mb-3">
                  <Icon className="w-4 h-4 text-[#1e40af]" />
                </div>
                <div className="text-[24px] text-[#1f2937] mb-1 font-semibold tracking-tight">{kpi.value}</div>
                <div className="text-[12px] text-[#6b7280]">{kpi.label}</div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-5">
          {/* Institution Growth Chart — real, from actual Institution.createdAt dates */}
          <div className="col-span-2 bg-white border border-[#e8eaed] rounded p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-[#1f2937] mb-1">Institution Growth</h2>
                <p className="text-[12px] text-[#6b7280]">Last 6 months</p>
              </div>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={stats.institutionGrowth}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
                <XAxis dataKey="month" stroke="#9ca3af" fontSize={11} />
                <YAxis stroke="#9ca3af" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#ffffff", border: "1px solid #e8eaed", borderRadius: "6px", fontSize: "12px" }}
                  labelStyle={{ color: "#1f2937" }}
                />
                <Area type="monotone" dataKey="count" stroke="#1e40af" fill="#1e40af" fillOpacity={0.08} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Recent Activity — real AuditLog entries, same data source as the Activity Log section */}
          <div className="bg-white border border-[#e8eaed] rounded p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[#1f2937]">Recent Activity</h2>
              <AlertCircle className="w-4 h-4 text-[#6b7280]" />
            </div>
            <div className="space-y-3">
              {stats.recentActivity.length === 0 ? (
                <p className="text-[12px] text-[#9ca3af]">No recent activity.</p>
              ) : (
                stats.recentActivity.map((entry) => (
                  <div key={entry._id} className="border-l-2 border-[#e8eaed] pl-3 py-1.5">
                    <div className={`flex items-start gap-2 ${
                      entry.status === "error" ? "text-red-700" :
                      entry.status === "warning" ? "text-amber-700" :
                      "text-[#1e40af]"
                    }`}>
                      <div className={`w-1.5 h-1.5 rounded-full mt-1.5 ${
                        entry.status === "error" ? "bg-red-600" :
                        entry.status === "warning" ? "bg-amber-600" :
                        "bg-[#1e40af]"
                      }`} />
                      <div className="flex-1">
                        <p className="text-[12px] text-[#1f2937] leading-snug">
                          {entry.actorName} — {entry.action}
                        </p>
                        <span className="text-[11px] text-[#9ca3af] mt-0.5 block">{formatRelativeTime(entry.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-5">
          {/* Feature Adoption — real: % of institutions with each feature actually enabled */}
          <div className="col-span-2 bg-white border border-[#e8eaed] rounded p-5">
            <h2 className="text-[#1f2937] mb-4">Feature Adoption</h2>
            <p className="text-[12px] text-[#6b7280] mb-3">Share of institutions with each feature enabled</p>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={stats.featureAdoption} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
                <XAxis type="number" stroke="#9ca3af" fontSize={11} domain={[0, 100]} />
                <YAxis dataKey="feature" type="category" stroke="#9ca3af" fontSize={11} width={130} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#ffffff", border: "1px solid #e8eaed", borderRadius: "6px", fontSize: "12px" }}
                  labelStyle={{ color: "#1f2937" }}
                  formatter={(value: number) => [`${value}%`, "Adoption"]}
                />
                <Bar dataKey="usage" fill="#1e40af" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* User Breakdown — real, from the same counts backing the KPI cards */}
          <div className="bg-white border border-[#e8eaed] rounded p-5">
            <h2 className="text-[#1f2937] mb-4">User Breakdown</h2>
            <div className="space-y-4">
              {userBreakdownRows.map((row) => {
                const pct = stats.totalUsers ? Math.round((row.count / stats.totalUsers) * 100) : 0;
                return (
                  <div key={row.label}>
                    <div className="flex justify-between mb-1.5">
                      <span className="text-[12px] text-[#6b7280]">{row.label}</span>
                      <span className="text-[12px] text-[#1f2937] font-medium">{row.count.toLocaleString()} ({pct}%)</span>
                    </div>
                    <div className="w-full h-1.5 bg-[#f5f6f8] rounded-full overflow-hidden">
                      <div className="h-full bg-[#1e40af]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
              <div className="pt-3 border-t border-[#e8eaed]">
                <div className="text-[12px] text-[#6b7280] mb-0.5">Total Institutions</div>
                <div className="text-[12px] text-[#1f2937]">{stats.totalInstitutions.toLocaleString()} total</div>
                <div className="text-[11px] text-[#9ca3af] mt-0.5">
                  {stats.activeInstitutions} active, {stats.suspendedInstitutions} suspended
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
