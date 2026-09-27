import { studentApi as api } from "./apiClient";

export type { WeeklyProgressItem, SubjectMasteryItem, ActivityDistributionItem, DailyActivityItem, ConceptProgressItem }
  from "@/features/student/analytics/types";

export interface AnalyticsData {
  /** score is null for weeks with no test. */
  weeklyProgress: { week: string; score: number | null; hours: number }[];
  /** delta is the change between the last two tests in the subject ("—" if fewer than two). */
  subjectMastery: { subject: string; mastery: number; trend: string; delta: string }[];
  activityDistribution: { name: string; value: number; hours: number; color: string }[];
  /** accuracy is the average test score that day, null when no test was taken. */
  dailyActivity: { day: string; date: string; hours: number; accuracy: number | null }[];
  conceptProgress: { topic: string; subject: string; progress: number; status: "strong" | "good" | "weak" }[];
}

interface ApiResponse<T> { success: boolean; data: T; }

// One request per load; caching is React Query's job (keyed per session and
// cleared on logout) — never a module-level variable shared across logins.
export async function getAnalytics(): Promise<AnalyticsData> {
  const res = await api.get<ApiResponse<AnalyticsData>>("/analytics");
  return res.data;
}
