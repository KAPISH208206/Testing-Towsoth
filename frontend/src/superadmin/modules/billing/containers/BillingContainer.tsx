import { BillingView } from "../components/BillingView";
import { useBilling } from "../hooks/useBilling";

export function BillingContainer() {
  const viewModel = useBilling();
  return <BillingView {...viewModel} />;
}
