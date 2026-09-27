import { useQuery } from "@tanstack/react-query";
import { fetchDashboardData } from "@/features/student/dashboard/dashboardService";
import { LIVE_REFRESH_MS } from "@/services/queryClient";

interface UseDashboardDataArgs {
  showRank: boolean;
  focusMode: boolean;
}

// One /dashboard request feeds both the messages and the workspace cards
// (same query key), refreshed every minute while the page is open so new
// marks, attendance and tasks show up without a reload.
export function useDashboardData({ focusMode }: UseDashboardDataArgs) {
  const messages = useQuery({
    queryKey: ["dashboard"],
    queryFn: fetchDashboardData,
    refetchInterval: LIVE_REFRESH_MS,
    select: (data) => data.messages,
  });

  const workspaces = useQuery({
    queryKey: ["dashboard"],
    queryFn: fetchDashboardData,
    refetchInterval: LIVE_REFRESH_MS,
    // Focus mode is the student's own switch — applied here so toggling it
    // doesn't need a round trip.
    select: (data) => data.workspaces.map((ws) => ({ ...ws, locked: ws.id === "towsoth-global" ? focusMode : ws.locked })),
  });

  return { messages, workspaces };
}
