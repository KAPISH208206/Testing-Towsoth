import { PlansFeaturesView } from "../components/PlansFeaturesView";
import { usePlansFeatures } from "../hooks/usePlansFeatures";

export function PlansFeaturesContainer() {
  const viewModel = usePlansFeatures();
  return <PlansFeaturesView {...viewModel} />;
}
