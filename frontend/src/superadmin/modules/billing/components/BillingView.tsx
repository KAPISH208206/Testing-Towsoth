import { CreditCard, Building2 } from "lucide-react";
import { PanelHeader } from "../../../components/shared/PanelHeader";

interface BillingViewProps {
  totalInstitutions: number;
  planDistribution: { plan: string; count: number }[];
}

const PLAN_LABELS: Record<string, string> = {
  starter: "Starter",
  pro: "Pro",
  enterprise: "Enterprise",
};

export function BillingView({ totalInstitutions, planDistribution }: BillingViewProps) {
  return (
    <div className="flex-1 overflow-y-auto bg-[#f5f6f8]">
      <PanelHeader
        title="Billing & Monetization"
        description="Real plan distribution across institutions on this platform"
      />

      <div className="p-6">
        <div className="bg-white border-2 border-[#3b82f6] p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-1">Total Institutions</p>
              <p className="text-[48px] text-[#111827] leading-none">{totalInstitutions}</p>
            </div>
            <Building2 className="w-16 h-16 text-[#3b82f6]" />
          </div>
        </div>

        <div className="bg-white border border-[#e8eaed] p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <CreditCard className="w-5 h-5 text-[#374151]" />
            <h2 className="text-[15px] text-[#111827]">Plan Distribution</h2>
          </div>
          {planDistribution.length === 0 ? (
            <p className="text-[13px] text-[#9ca3af]">No institutions yet.</p>
          ) : (
            <div className="space-y-3">
              {planDistribution.map((item) => {
                const pct = totalInstitutions > 0 ? (item.count / totalInstitutions) * 100 : 0;
                return (
                  <div key={item.plan} className="flex items-center gap-4">
                    <span className="text-[13px] text-[#374151] w-28 flex-shrink-0">
                      {PLAN_LABELS[item.plan] || item.plan}
                    </span>
                    <div className="flex-1 h-2 bg-[#e5e7eb]">
                      <div className="h-full bg-[#3b82f6]" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-[13px] text-[#111827] w-20 text-right flex-shrink-0">
                      {item.count} ({pct.toFixed(0)}%)
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-[#fef3c7] border border-[#fcd34d] p-4">
          <p className="text-[13px] text-[#92400e]">
            Revenue, invoices, and payment processing aren't built yet — this platform has no payment gateway
            integration or invoicing system. Only real, currently-tracked data (plan assignment per institution)
            is shown above.
          </p>
        </div>
      </div>
    </div>
  );
}
