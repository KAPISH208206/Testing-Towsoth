import { studentApi as api } from "./apiClient";

export interface UpcomingTestItem {
  id: string;
  name: string;
  title: string;
  date: string;
  dueDate: string;
  time: string;
  dueTime: string;
  duration: string;
  priority: "critical" | "high" | "medium";
  type: string;
}

export interface TopicBreakdownItem {
  topic: string;
  correct: number;
  total: number;
  accuracy: number;
  trend: "stable" | "dropping" | "rising";
}

export interface FixPlanStep {
  step: number;
  action: string;
  impact: "High" | "Medium" | "Low";
}

export interface CompletedTestItem {
  id: string;
  _id: string;
  name: string;
  testName: string;
  score: number;
  maxScore: number;
  rank: number;
  percentile: number;
  date: string;
  takenAt: string;
  accuracy: number;
  speed: number;
  marksLostReason: string;
  topicBreakdown: TopicBreakdownItem[];
  weakConcepts: string[];
  aiFixPlan: FixPlanStep[];
  fixPlanGenerated: boolean;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
}

export async function getRecentTestResults() {
  const res = await api.get<ApiResponse<{ results: CompletedTestItem[] }>>("/tests/recent");
  return res.data.results;
}

export async function getUpcomingTests() {
  const res = await api.get<ApiResponse<{ tests: UpcomingTestItem[] }>>("/tests/upcoming");
  // Normalise field names so existing UI (uses .name, .date, .time) still works
  return res.data.tests.map((t) => ({
    ...t,
    name: t.title || t.name,
    date: t.dueDate || t.date,
    time: t.dueTime || t.time || "",
  }));
}

export async function getCompletedTests() {
  const res = await api.get<ApiResponse<{ tests: CompletedTestItem[] }>>("/tests/completed");
  return res.data.tests.map((t) => ({
    ...t,
    id: t._id || t.id,
    name: t.testName || t.name,
    date: t.takenAt ? new Date(t.takenAt).toLocaleDateString() : t.date,
    aiFixPlan: t.aiFixPlan || [],
    topicBreakdown: t.topicBreakdown || [],
    weakConcepts: t.weakConcepts || [],
  }));
}

export async function submitTestResult(payload: {
  testName: string;
  subjectName: string;
  score: number;
  testType?: string;
  maxScore?: number;
  percentile?: number;
  rank?: number;
  accuracy?: number;
  speed?: number;
  marksLostReason?: string;
  topicBreakdown?: TopicBreakdownItem[];
  weakConcepts?: string[];
}) {
  const res = await api.post<ApiResponse<{ testResult: CompletedTestItem; fixPlan: object | null }>>(
    "/tests/submit",
    payload
  );
  return res.data;
}

export async function getFixPlanForTest(testId: string) {
  const res = await api.get<ApiResponse<{ fixPlan: { steps: FixPlanStep[]; weakConcepts: string[] } }>>(
    `/tests/${testId}/fix-plan`
  );
  return res.data.fixPlan;
}

// kept for compatibility — returns empty structure, real data flows from above
export function buildMockTestResults() {
  return null;
}
