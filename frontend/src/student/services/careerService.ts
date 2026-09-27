import { studentApi as api } from "./apiClient";
import type { CatalogId } from "../data/careerCatalogs";

interface ApiResponse<T> { success: boolean; data: T; }

/** A subject result a fit was based on. */
export interface FitEvidence {
  subject: string;
  score: number;
  /** Faculty grades, the student's own practice tests, or their overall result. */
  source: "grades" | "practice" | "overall";
}

/**
 * The student's own signals next to one path's subject match. Each value is
 * a percentage, or null where there's no data yet (never a stand-in).
 */
export interface CareerSkillMatch {
  relevantSubjects: number | null;
  overallResults: number | null;
  testScores: number | null;
  attendance: number | null;
  taskCompletion: number | null;
}

export interface CareerFit {
  careerId: string;
  matchPercentage: number;
  /** Share of the path's evidence the student has results for (%). */
  coverage: number;
  basedOn: FitEvidence[];
  skillMatch: CareerSkillMatch;
}

export interface CareerScoreAnalysis {
  overallPerformance: number | null;
  testAverage: number | null;
  subjectStrengths: FitEvidence[];
  improvingSubjectsPct: number | null;
}

export interface CareerDisciplineSignals {
  taskCompletionRate: number | null;
  testParticipation: number | null;
  attendance: number | null;
}

export interface CareerFitResponse {
  catalog: CatalogId;
  /** Only paths with enough real evidence — the rest have no fit yet. */
  fits: CareerFit[];
  hasData: boolean;
  scoreAnalysis?: CareerScoreAnalysis;
  disciplineSignals?: CareerDisciplineSignals;
}

// How well each path in the institution's catalogue fits the student,
// computed server-side from their real results.
export async function getCareerFit(): Promise<CareerFitResponse> {
  const res = await api.get<ApiResponse<CareerFitResponse>>("/career/fit");
  return res.data;
}

// One AI-written sentence for one path, generated only on request (paid,
// rate-limited).
export async function getCareerInsight(careerId: string): Promise<string> {
  const res = await api.post<ApiResponse<{ insight: string }>>("/career/insight", { careerId });
  return res.data.insight;
}

/** Readable name for a skill-match key ("taskCompletion" → "Task completion"). */
export const SKILL_LABELS: Record<keyof CareerSkillMatch, string> = {
  relevantSubjects: "Relevant subjects",
  overallResults: "Overall results",
  testScores: "Test scores",
  attendance: "Attendance",
  taskCompletion: "Task completion",
};
