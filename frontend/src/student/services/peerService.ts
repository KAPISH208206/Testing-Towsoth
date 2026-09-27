import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { studentApi as api } from "./apiClient";

export interface PeerInsights {
  cohort: {
    batchName: string | null;
    streamName: string | null;
    memberCount: number;
    activeThisWeek: number;
    avgTestScore: number | null;
    avgAttendance: number | null;
    studentsWithTestsLast30d: number;
  };
  me: { avgTestScore: number | null; attendance: number | null };
  commonWeakTopics: { topic: string; subjectName: string; studentCount: number; avgAccuracy: number | null }[];
  myWeakTopics: {
    id: string; topic: string; subjectName: string; accuracy: number; frequency: number;
    severity: "critical" | "moderate" | "mild"; lastSeenAt: string; peersWithSameGap: number;
  }[];
}

interface ApiResponse<T> { success: boolean; data: T; }
interface ApiTask { _id: string; title: string; status: string }

export function usePeerInsights() {
  return useQuery({
    queryKey: ["peer-insights"],
    queryFn: async () => (await api.get<ApiResponse<PeerInsights>>("/peer-insights")).data,
    staleTime: 60_000,
  });
}

/** Today's planner task titles — used to show which challenges are already in the plan. */
export function useTodayTaskTitles() {
  return useQuery({
    queryKey: ["tasks", "today", "titles"],
    queryFn: async () => (await api.get<ApiResponse<{ tasks: ApiTask[] }>>("/tasks/today")).data.tasks.map((t) => t.title),
    staleTime: 30_000,
  });
}

/** Adds a real practice task for today (the planner's Daily Tasks). */
export function useAddPracticeTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { topic: string; subject: string }) =>
      api.post("/tasks", {
        title: `Practice: ${input.topic}`,
        subject: input.subject,
        type: "practice",
        priority: "high",
        estimatedTime: 30,
        dueDate: new Date().toISOString().split("T")[0],
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

/** Adds real spaced-revision items (Plan My Journey → revision queue). */
export function useAddRevision() {
  return useMutation({
    mutationFn: (input: { subject: string; topics: string[] }) =>
      api.post("/planner/revisions/create", { subjectName: input.subject, topics: input.topics, priority: "high" }),
  });
}
