import { Users, Building2, Activity, Brain } from "lucide-react";
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { useMemo } from "react";
import { useApp } from "../contexts/AppContext";

const PLAN_COLORS: Record<string, string> = {
  enterprise: "#1e40af",
  pro: "#3b82f6",
  starter: "#93c5fd",
};

export function Analytics() {
  const { institutions, users } = useApp();

  // Real snapshot metrics — no fabricated 6-month trend or weekly
  // DAU/MAU chart, because no historical time-series exists anywhere in
  // this backend for institutions, users, or AI usage (the same
  // limitation hit repeatedly across this project's Student/Faculty/
  // Admin analytics work). What's shown below is real, current-moment
  // data instead of an invented trend line.
  const stats = useMemo(() => {
    const activeHigh = users.filter((u) => u.activityLevel === "high").length;
    const activeMedium = users.filter((u) => u.activityLevel === "medium").length;
    const activeLow = users.filter((u) => u.activityLevel === "low").length;
    return {
      totalUsers: users.length,
      totalInstitutions: institutions.length,
      activeHigh,
      activeMedium,
      activeLow,
    };
  }, [users, institutions]);

  // Real plan distribution — same computation as Billing (Phase 33),
  // intentionally reused rather than a second, different fake number
  // for the same real concept.
  const planDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    for (const inst of institutions) counts.set(inst.plan, (counts.get(inst.plan) || 0) + 1);
    return Array.from(counts.entries()).map(([plan, value]) => ({
      name: plan.charAt(0).toUpperCase() + plan.slice(1),
      value,
      color: PLAN_COLORS[plan] || "#9ca3af",
    }));
  }, [institutions]);

  // Real feature adoption — the only two features actually gated
  // anywhere in this backend (requireFeature("attendance") /
  // requireFeature("ai-scoring"), see Phase 12/34), measured against
  // real Institution.featuresEnabled data. Not padded with invented
  // features like "Research Tracking" that aren't gated by anything.
  const featureAdoption = useMemo(() => {
    if (institutions.length === 0) return [];
    const withAttendance = institutions.filter((i) => i.featuresEnabled?.includes("attendance")).length;
    const withAIScoring = institutions.filter((i) => i.featuresEnabled?.includes("ai-scoring")).length;
    return [
      { feature: "Attendance Tracking", adoption: Math.round((withAttendance / institutions.length) * 100) },
      { feature: "AI Scoring", adoption: Math.round((withAIScoring / institutions.length) * 100) },
    ];
  }, [institutions]);

  return (
    <div className="flex-1 overflow-y-auto bg-[#f5f6f8]">
      <div className="p-6 border-b border-[#e8eaed] bg-white">
        <div className="max-w-[1600px] mx-auto">
          <div className="mb-5">
            <h1 className="text-[#1f2937] mb-1">Analytics & Intelligence</h1>
            <p className="text-[13px] text-[#6b7280]">Real platform metrics — current snapshot, not a fabricated trend</p>
          </div>

          {/* Key Metrics — real */}
          <div className="grid grid-cols-4 gap-4">
            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="flex items-center gap-2 mb-2">
                <Users className="w-4 h-4 text-[#1e40af]" />
                <span className="text-[12px] text-[#6b7280]">Total Users</span>
              </div>
              <div className="text-[24px] text-[#1f2937] font-semibold tracking-tight">{stats.totalUsers.toLocaleString()}</div>
            </div>

            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="flex items-center gap-2 mb-2">
                <Building2 className="w-4 h-4 text-[#1e40af]" />
                <span className="text-[12px] text-[#6b7280]">Total Institutions</span>
              </div>
              <div className="text-[24px] text-[#1f2937] font-semibold tracking-tight">{stats.totalInstitutions.toLocaleString()}</div>
            </div>

            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="flex items-center gap-2 mb-2">
                <Activity className="w-4 h-4 text-emerald-600" />
                <span className="text-[12px] text-[#6b7280]">Recently Active (login &lt; 3d)</span>
              </div>
              <div className="text-[24px] text-[#1f2937] font-semibold tracking-tight">{stats.activeHigh.toLocaleString()}</div>
            </div>

            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="flex items-center gap-2 mb-2">
                <Brain className="w-4 h-4 text-[#1e40af]" />
                <span className="text-[12px] text-[#6b7280]">Inactive (login &gt; 14d)</span>
              </div>
              <div className="text-[24px] text-[#1f2937] font-semibold tracking-tight">{stats.activeLow.toLocaleString()}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="p-6">
        <div className="max-w-[1600px] mx-auto grid grid-cols-2 gap-5">
          {/* Plan Distribution — real, same computation as Billing */}
          <div className="bg-white border border-[#e8eaed] rounded p-5">
            <h2 className="text-[#1f2937] mb-4">Plan Distribution</h2>
            {planDistribution.length === 0 ? (
              <p className="text-[13px] text-[#9ca3af] text-center py-12">No institutions yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={planDistribution} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                    {planDistribution.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Feature Adoption — real, only the two actually-gated features */}
          <div className="bg-white border border-[#e8eaed] rounded p-5">
            <h2 className="text-[#1f2937] mb-1">Feature Adoption</h2>
            <p className="text-[12px] text-[#6b7280] mb-4">
              The only two features actually gated by this platform's real feature-flag system
            </p>
            {featureAdoption.length === 0 ? (
              <p className="text-[13px] text-[#9ca3af] text-center py-12">No institutions yet.</p>
            ) : (
              <div className="space-y-4">
                {featureAdoption.map((item) => (
                  <div key={item.feature}>
                    <div className="flex justify-between text-[13px] mb-1.5">
                      <span className="text-[#1f2937]">{item.feature}</span>
                      <span className="text-[#6b7280]">{item.adoption}% of institutions</span>
                    </div>
                    <div className="w-full h-2 bg-[#f5f6f8] rounded-full overflow-hidden">
                      <div className="h-full bg-[#1e40af]" style={{ width: `${item.adoption}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="max-w-[1600px] mx-auto mt-5 bg-[#fef3c7] border border-[#fcd34d] rounded p-4">
          <p className="text-[13px] text-[#92400e]">
            Growth-over-time charts, weekly active-user trends, and AI cost/ROI figures aren't shown here — no
            historical snapshots of institution count, user count, or AI spend are stored anywhere in this
            platform yet, so a trend line would have to be invented rather than measured.
          </p>
        </div>
      </div>
    </div>
  );
}
