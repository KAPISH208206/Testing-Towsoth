import { useMemo } from "react";
import { useApp } from "../../../contexts/AppContext";

export function useBilling() {
  const { institutions } = useApp();

  // Real plan distribution — how many real institutions are actually on
  // each plan tier. This is genuinely computable from real data; MRR/
  // ARR/invoices/revenue are not included below because no payment or
  // billing system exists anywhere in this backend yet (no Stripe
  // integration, no Invoice model, nothing) — showing those would mean
  // fabricating specific dollar amounts with nothing real behind them.
  const planDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    for (const inst of institutions) {
      counts.set(inst.plan, (counts.get(inst.plan) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([plan, count]) => ({ plan, count }));
  }, [institutions]);

  return {
    totalInstitutions: institutions.length,
    planDistribution,
  };
}
