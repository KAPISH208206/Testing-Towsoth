import { studentApi as api } from "@/services/apiClient";
import { DashboardMessage, DashboardWorkspace, DashboardWorkspaceOptions } from "./types";

interface ApiResponse<T> { success: boolean; data: T; }
interface DashboardApiData {
  messages: DashboardMessage[];
  workspaces: DashboardWorkspace[];
}

// Fetch live dashboard data from backend
export async function fetchDashboardData(): Promise<DashboardApiData> {
  const res = await api.get<ApiResponse<DashboardApiData>>("/dashboard");
  return res.data;
}

// Used by the dashboard page component
export async function getDashboardMessages(): Promise<DashboardMessage[]> {
  const { messages } = await fetchDashboardData();
  return messages;
}

// Used by the dashboard page component
export async function getDashboardWorkspaces(
  options: DashboardWorkspaceOptions
): Promise<DashboardWorkspace[]> {
  const { workspaces } = await fetchDashboardData();
  // Apply focus mode lock client-side (it's a UI preference stored on student profile)
  return workspaces.map((ws) => ({
    ...ws,
    locked: ws.id === "towsoth-global" ? options.focusMode : ws.locked,
  }));
}

// No-ops kept so any import of these doesn't break
export function configureDashboardDataSource() {}
export function resetDashboardDataSource() {}
