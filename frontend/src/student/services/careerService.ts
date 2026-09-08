import { studentApi as api } from "./apiClient";

interface ApiResponse<T> { success: boolean; data: T; }

export interface CareerSkillMatch {
  mathReasoning: number;
  analyticalDepth: number;
  memoryRetention: number;
  consistency: number;
  focusStamina: number;
  applicationSpeed: number;
}

export interface CareerFit {
  careerId: string;
  matchPercentage: number;
  skillMatch: CareerSkillMatch;
}

export interface CareerScoreAnalysis {
  overallPerformance: number;
  physicsStrength: number;
  chemistryStrength: number;
  mathsStrength: number;
  improvingSubjectsPct: number;
}

export interface CareerDisciplineSignals {
  taskCompletionRate: number;
  testParticipation: number;
}

// Real replacement for FutureIntelligencePage's hardcoded per-career
// match percentages/skill breakdowns — computed server-side from the
// student's actual subject mastery and recent test scores.
export async function getCareerFit(): Promise<{
  fits: CareerFit[];
  hasData: boolean;
  scoreAnalysis?: CareerScoreAnalysis;
  disciplineSignals?: CareerDisciplineSignals;
}> {
  const res = await api.get<
    ApiResponse<{
      fits: CareerFit[];
      hasData: boolean;
      scoreAnalysis?: CareerScoreAnalysis;
      disciplineSignals?: CareerDisciplineSignals;
    }>
  >("/career/fit");
  return res.data;
}

// Real, on-demand AI-generated insight for one career path — replaces
// the hardcoded "aiInsight" sentence that was identical for every
// student. Uses the same Anthropic integration already powering
// Faculty's AI Assistant.
export async function getCareerInsight(careerId: string, careerTitle: string): Promise<string> {
  const res = await api.post<ApiResponse<{ insight: string }>>("/career/insight", { careerId, careerTitle });
  return res.data.insight;
}
