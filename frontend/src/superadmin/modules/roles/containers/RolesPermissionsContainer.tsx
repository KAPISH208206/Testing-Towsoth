import { RolesPermissionsView } from "../components/RolesPermissionsView";
import { useRolesPermissions } from "../hooks/useRolesPermissions";

export function RolesPermissionsContainer() {
  const viewModel = useRolesPermissions();
  return <RolesPermissionsView {...viewModel} />;
}
