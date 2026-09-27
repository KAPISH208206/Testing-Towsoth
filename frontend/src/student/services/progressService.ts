import { useQuery } from "@tanstack/react-query";
import { studentApi as api } from "./apiClient";

export interface ProgressDay {
  date: string;
  minutes: number;
  tasksCompleted: number;
  points: number;
}

export interface ProgressOverview {
  studyTime: {
    todayMinutes: number;
    weekAverageMinutes: number;
    activeDaysLast7: number;
    streakDays: number;
    days: ProgressDay[];
  };
  syllabus: {
    totalTopics: number;
    completed: number;
    inProgress: number;
    notStarted: number;
    completionPct: number;
    bySubject: { subject: string; total: number; completed: number; inProgress: number; pct: number }[];
  };
  weakTopics: {
    open: number;
    critical: number;
    resolvedLast30d: number;
    items: { topic: string; subject: string; accuracy: number; severity: string; timesFlagged: number }[];
  };
  tests: {
    count: number;
    averageScore: number | null;
    recentAverage: number | null;
    change: number | null;
    recent: { name: string; subject: string; score: number; date: string }[];
  };
  subjects: { name: string; mastery: number; trend: string }[];
  assessments: { graded: number; averagePercentage: number | null };
  attendancePercentage: number | null;
  rank: { rank: number; total: number; percentile: number } | null;
  /** False when the institution doesn't show rankings (rank is then always null). */
  rankingsEnabled: boolean;
  targetRank: string | null;
  today: string;
}

interface ApiResponse<T> { success: boolean; data: T; }

export async function getProgressOverview(): Promise<ProgressOverview> {
  const res = await api.get<ApiResponse<ProgressOverview>>("/progress");
  return res.data;
}

/** Shared, cached progress snapshot (sidebar, Plan My Journey tabs). */
export function useProgressOverview() {
  return useQuery({
    queryKey: ["student", "progress"],
    queryFn: getProgressOverview,
    staleTime: 60_000,
    refetchInterval: 2 * 60_000,
  });
}

export function formatMinutes(minutes: number): string {
  if (!minutes) return "0m";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}
