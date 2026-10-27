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

/** A stored test result, normalised for the Recent Results views. */
export interface RecentTestResult {
  id: string;
  name: string;
  subject: string;
  type: "recursive" | "mock" | "chapter";
  date: string;
  takenAt: string;
  score: number;
  accuracy: number | null;
  percentile: number | null;
  attemptNumber: number;
  trend: "up" | "down" | null;
  improvement: string | null;
  topicBreakdown: TopicBreakdownItem[];
  weakConcepts: string[];
  fixPlanGenerated: boolean;
}

interface RecentResultApiItem {
  _id: string; testName: string; subjectName: string; testType?: RecentTestResult["type"]; takenAt: string;
  score: number; accuracy?: number | null; percentile?: number | null; attemptNumber?: number;
  trend: "up" | "down" | null; improvement: string | null;
  topicBreakdown?: TopicBreakdownItem[]; weakConcepts?: string[]; fixPlanGenerated?: boolean;
}

export interface QuestionBankQuestion {
  id: string;
  number: number;
  text: string;
  options: string[];
  correctAnswer: number;
  topic: string;
  difficulty: "Easy" | "Medium" | "Hard";
  explanation: string;
}

export async function getQuestionsForTest(subjectName: string, topicName?: string): Promise<QuestionBankQuestion[]> {
  const params = new URLSearchParams({ subjectName });
  if (topicName) params.set('topicName', topicName);

  const res = await api.get<ApiResponse<{ questions: QuestionBankQuestion[] }>>(`/tests/questions?${params.toString()}`);
  return res.data.questions || [];
}

export async function getRecentTestResults(limit = 20): Promise<RecentTestResult[]> {
  const res = await api.get<ApiResponse<{ results: RecentResultApiItem[] }>>(`/tests/recent?limit=${limit}`);
  return res.data.results.map((r) => ({
    id: r._id,
    name: r.testName,
    subject: r.subjectName,
    type: r.testType || "mock",
    date: new Date(r.takenAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }),
    takenAt: r.takenAt,
    score: r.score,
    accuracy: r.accuracy ?? null,
    percentile: r.percentile ?? null,
    attemptNumber: r.attemptNumber || 1,
    trend: r.trend,
    improvement: r.improvement,
    topicBreakdown: r.topicBreakdown || [],
    weakConcepts: r.weakConcepts || [],
    fixPlanGenerated: !!r.fixPlanGenerated,
  }));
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
  score?: number;
  testType?: string;
  maxScore?: number;
  percentile?: number;
  rank?: number;
  accuracy?: number;
  speed?: number;
  marksLostReason?: string;
  topicBreakdown?: TopicBreakdownItem[];
  weakConcepts?: string[];
  questions?: QuestionBankQuestion[];
  answers?: Array<{ questionId: string; selectedAnswer: number | null; isBookmarked?: boolean; timeSpent?: number }>;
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


/** A fix plan generated server-side from one of the student's own test results. */
export interface FixPlanSummary {
  id: string;
  subjectName: string;
  weakConcepts: string[];
  steps: FixPlanStep[];
  isCompleted: boolean;
  completedAt: string | null;
  createdAt: string;
  testName: string | null;
  testScore: number | null;
}

export async function listFixPlans(): Promise<FixPlanSummary[]> {
  const res = await api.get<ApiResponse<{ plans: FixPlanSummary[] }>>("/tests/fix-plans");
  return res.data.plans;
}

export async function completeFixPlan(id: string) {
  const res = await api.patch<ApiResponse<{ id: string; completedAt: string }>>(`/tests/fix-plans/${encodeURIComponent(id)}/complete`);
  return res.data;
}

/** Faculty-graded assessments and attendance for the signed-in student. */
/** A result figure on the institution's scale: GPA/CGPA, or a percentage. */
export interface GradeAverage {
  value: number | null;
  percentage: number | null;
  credits: number;
  earnedCredits: number;
  /** Letter grade for the average (percentage scale only). */
  grade: string | null;
}

export interface ClassResults {
  assessments: {
    id: string; name: string; type: string; date: string; subjectId: string; subjectName: string; subjectCode: string;
    totalMarks: number; weightage: number; marksObtained: number | null; percentage: number | null;
    grade: string | null; feedback: string; gradedOn: string | null;
  }[];
  attendance: {
    subjectId: string; subjectName: string; total: number; present: number; late: number;
    absent: number; excused: number; percentage: number | null; lastMarked: string | null;
    meetsMinimum: boolean | null; canMiss: number | null; mustAttend: number | null;
  }[];
  /** Every enrolled subject's result, worked out with the institution's policy. */
  subjects: {
    subjectId: string; name: string; code: string; type: string;
    semester: number | null; credits: number; percentage: number | null;
    grade: string | null; gradeLabel: string | null; points: number | null; passed: boolean | null;
    gradedCount: number; assessmentCount: number; attendancePercentage: number | null;
  }[];
  /** Per term (semester) — empty when the institution doesn't use terms. */
  terms: (GradeAverage & { semester: number; subjectCount: number; gradedSubjects: number })[];
  overall: GradeAverage;
  attendanceOverall: { percentage: number | null; meetsMinimum: boolean | null; canMiss: number | null; mustAttend: number | null };
  policy: import('../../services/institutionProfile').AcademicPolicy;
  summary: { averagePercentage: number | null; attendancePercentage: number | null; gradedCount: number; pendingCount: number };
}

export async function getClassResults(): Promise<ClassResults> {
  const res = await api.get<ApiResponse<ClassResults>>("/results");
  return res.data;
}
