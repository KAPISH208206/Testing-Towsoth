import { useMemo, useState } from "react";
import { useApp } from "../../../contexts/AppContext";

// The only feature identifiers actually enforced anywhere in the real
// backend (via requireFeature() middleware, checked against each real
// institution's featuresEnabled list) — see facultyRoutes.js. Any other
// string in a plan's real features list is a real, saved value, but
// isn't currently gated by anything.
export const ENFORCED_FEATURE_IDS = ["attendance", "ai-scoring"];

export function usePlansFeatures() {
  const { plans, createPlan, updatePlan } = useApp();
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(plans[0]?.id ?? null);
  const [editMode, setEditMode] = useState(false);

  const selectedPlan = useMemo(
    () => plans.find((plan) => plan.id === selectedPlanId) ?? plans[0] ?? null,
    [plans, selectedPlanId]
  );

  return {
    plans,
    selectedPlan,
    editMode,
    setSelectedPlanId: (id: string) => setSelectedPlanId(id),
    setEditMode,
    createPlan,
    updatePlan,
  };
}
