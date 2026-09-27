import { useQuery } from "@tanstack/react-query";
import { getAnalytics } from "@/services/analyticsService";

/** All analytics series from a single cached request. */
export function useAnalyticsData() {
  return useQuery({ queryKey: ["analytics"], queryFn: getAnalytics, staleTime: 60_000 });
}
