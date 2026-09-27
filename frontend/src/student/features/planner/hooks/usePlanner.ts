import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getTodayPoints, getWeeklyPoints, logStudyHours } from "@/features/planner/services";
import type { DailyPoints } from "@/services/plannerService";

export const PLANNER_POINTS_KEY = ["planner", "points"] as const;

export function usePlannerSummary() {
  const queryClient = useQueryClient();
  // Refreshed when the tab regains focus, when tasks change (see
  // EnhancedDailyTaskSection), and at most once a minute otherwise.
  const todayPoints = useQuery<DailyPoints | null>({
    queryKey: [...PLANNER_POINTS_KEY, "today"],
    queryFn: () => getTodayPoints(),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
  const weeklyPoints = useQuery<{ total: number; average: number; days: DailyPoints[] }>({
    queryKey: [...PLANNER_POINTS_KEY, "weekly"],
    queryFn: () => getWeeklyPoints(),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const logHours = useMutation({
    mutationFn: (hours: number) => logStudyHours(hours),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PLANNER_POINTS_KEY }),
  });

  return { todayPoints, weeklyPoints, logHours };
}
