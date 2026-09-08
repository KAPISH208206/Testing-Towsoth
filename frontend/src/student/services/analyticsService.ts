import { studentApi as api } from "./apiClient";

export type { WeeklyProgressItem, SubjectMasteryItem, ActivityDistributionItem, DailyActivityItem, ConceptProgressItem }
  from "@/features/student/analytics/types";

interface AnalyticsData {
  weeklyProgress: { week: string; score: number; hours: number }[];
  subjectMastery: { subject: string; mastery: number; trend: string; delta: string }[];
  activityDistribution: { name: string; value: number; hours: number; color: string }[];
  dailyActivity: { day: string; hours: number; accuracy: number }[];
  conceptProgress: { topic: string; progress: number; status: "strong" | "good" | "weak" }[];
}

interface ApiResponse<T> { success: boolean; data: T; }

// Single fetch, results reused across all chart functions in same render cycle
let _promise: Promise<AnalyticsData> | null = null;
const fetchAll = () => {
  if (!_promise) {
    _promise = api
      .get<ApiResponse<AnalyticsData>>("/analytics")
      .then((r) => r.data)
      .finally(() => { setTimeout(() => { _promise = null; }, 60_000); }); // cache 1 min
  }
  return _promise;
};

export const getWeeklyProgressData    = () => fetchAll().then((d) => d.weeklyProgress);
export const getSubjectData           = () => fetchAll().then((d) => d.subjectMastery);
export const getActivityDistributionData = () => fetchAll().then((d) => d.activityDistribution);
export const getDailyActivityData     = () => fetchAll().then((d) => d.dailyActivity);
export const getConceptProgressData   = () => fetchAll().then((d) => d.conceptProgress);
