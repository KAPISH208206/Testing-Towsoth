import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { studentApi as api } from "./apiClient";

export interface StudentGoals {
  scale: { id: string; short: string; maxPoints: number; usesPoints: boolean };
  /** Target on the institution's grading scale (CGPA, GPA or %), or null. */
  targetGrade: number | null;
  /** True when a target was set on a grading scale the institution no longer uses. */
  targetOutdated: boolean;
  current: number | null;
  gap: number | null;
  gradedCredits: number;
  rankingsEnabled: boolean;
  targetRank: number | null;
  currentRank: { rank: number; total: number } | null;
}

interface ApiResponse<T> { success: boolean; data: T; }

export async function getGoals(): Promise<StudentGoals> {
  const res = await api.get<ApiResponse<{ goals: StudentGoals }>>("/goals");
  return res.data.goals;
}

export async function updateGoals(body: { targetGrade?: number | null; targetRank?: number | null }): Promise<StudentGoals> {
  const res = await api.put<ApiResponse<{ goals: StudentGoals }>>("/goals", body);
  return res.data.goals;
}

export function useGoals() {
  return useQuery({ queryKey: ["student", "goals"], queryFn: getGoals, staleTime: 30_000 });
}

export function useUpdateGoals() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateGoals,
    onSuccess: (goals) => {
      queryClient.setQueryData(["student", "goals"], goals);
      // The dashboard shows the target too.
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
