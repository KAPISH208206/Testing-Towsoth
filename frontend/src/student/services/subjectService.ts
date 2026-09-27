import { studentApi as api } from "./apiClient";

export interface LearningHubItem {
  id: string;
  title: string;
  subject?: string;
  type?: string;
  duration?: string;
  progress?: number;
  thumbnail?: string;
  lastTopic?: string;
  timeLeft?: string;
  difficulty?: string;
  reason?: string;
  urgency?: "High" | "Medium" | "Low";
  accuracy?: number | null;
  lastStudied?: string;
  questions?: number;
  size?: string;
  url?: string | null;
}

/** Rule-based next step computed by the server from the student's own data. */
export interface LearningHubSuggestion {
  title: string;
  subtitle: string;
  reason: string;
  action: string;
  target: "revision-plan" | "tests-guidelines" | "my-subjects";
}

export interface LearningHubData {
  suggestion: LearningHubSuggestion;
  continueLearning: LearningHubItem[];
  recommendedForYou: LearningHubItem[];
  revisionBoost: LearningHubItem[];
  practiceNow: LearningHubItem[];
  quickResources: LearningHubItem[];
}

interface ApiResponse<T> { success: boolean; data: T; }

export async function getLearningHubData(): Promise<LearningHubData> {
  const res = await api.get<ApiResponse<LearningHubData>>("/subjects/learning-hub");
  return res.data;
}

export interface RealSubject {
  _id: string;
  name: string;
  mastery: number;
  trend: "rising" | "stable" | "dropping";
  currentFocus: string;
  chapter: string;
  nextAction: string;
  weakClusters: string[];
  learningLoop: {
    watched: { current: number; total: number };
    practiced: { current: number; total: number };
    revised: { current: number; total: number };
    tested: { current: number; total: number };
  };
  retention: number;
  lastStudied: string | null;
}

const CARD_PATTERNS = ["teal-grid", "yellow-triangle", "beige-circle", "gray-ring", "cyan-plaid", "pink-gradient"] as const;

// Deterministic pattern assignment based on subject name — same subject
// always gets the same visual pattern across reloads, without needing to
// store a pattern choice anywhere.
function patternForSubject(name: string): (typeof CARD_PATTERNS)[number] {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return CARD_PATTERNS[hash % CARD_PATTERNS.length];
}

export async function getRealSubjects(): Promise<RealSubject[]> {
  const res = await api.get<ApiResponse<{ subjects: RealSubject[] }>>("/subjects");
  return res.data.subjects;
}

// Maps a real Subject document into the shape MySubjectsWorkspace's
// course-card UI expects. title === subject.name exactly (not a fabricated
// course code).
export async function getMySubjectsCourses(): Promise<{ id: string; title: string; mastery: number; pattern: (typeof CARD_PATTERNS)[number] }[]> {
  const subjects = await getRealSubjects();
  return subjects.map((s) => ({
    id: s._id,
    title: s.name,
    mastery: s.mastery,
    pattern: patternForSubject(s.name),
  }));
}

// "2 hours ago" / "Yesterday" / "5 days ago" / "Just now" — same relative
// phrasing the old fake data used, now computed from a real timestamp.
function formatLastStudied(iso: string | null): string {
  if (!iso) return "Not started yet";
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  const weeks = Math.floor(days / 7);
  return `${weeks} week${weeks === 1 ? "" : "s"} ago`;
}

export interface SubjectsPageSubjectData {
  id: string;
  name: string;
  mastery: number;
  trend: "rising" | "stable" | "dropping";
  currentFocus: string;
  chapter: string;
  nextAction: string;
  weakClusters: string[];
  learningLoop: RealSubject["learningLoop"];
  retention: number;
  lastStudied: string;
}

// Real replacement for the old hardcoded 4-subject mock — one entry per
// actual Subject document (seeded from the student's real enrolled
// subjects server-side the first time this is ever called; see
// backend/controllers/subjectController.js).
export async function getSubjectsPageSubjects(): Promise<SubjectsPageSubjectData[]> {
  const subjects = await getRealSubjects();
  return subjects.map((s) => ({
    id: s._id,
    name: s.name,
    mastery: s.mastery,
    trend: s.trend,
    currentFocus: s.currentFocus || "Not started yet",
    chapter: s.chapter || "—",
    nextAction: s.nextAction || "Start with the fundamentals",
    weakClusters: s.weakClusters,
    learningLoop: s.learningLoop,
    retention: s.retention,
    lastStudied: formatLastStudied(s.lastStudied),
  }));
}

export interface OptimizedStudyItemData {
  subject: string;
  topic: string;
  priority: "Critical" | "High" | "Medium";
  color: "red" | "orange" | "blue";
}

// The old version was a hand-authored, fixed 3-item list naming specific
// subjects/topics regardless of who was looking at it. This derives a
// real priority order from real mastery — lowest mastery first — rather
// than fabricating specific topic names we have no real signal for.
export async function getOptimizedStudyOrderReal(): Promise<OptimizedStudyItemData[]> {
  const subjects = await getRealSubjects();
  return [...subjects]
    .sort((a, b) => a.mastery - b.mastery)
    .slice(0, 3)
    .map((s, i) => ({
      subject: s.name,
      topic: s.weakClusters[0] || s.currentFocus || s.nextAction || "Review fundamentals",
      priority: i === 0 ? "Critical" : i === 1 ? "High" : "Medium",
      color: i === 0 ? "red" : i === 1 ? "orange" : "blue",
    }));
}

export interface MyStudentSummary {
  recentAccuracy: number;
  studyStreak: number;
  weakTopicsCount: number;
  upcomingTests: number;
  completedToday: number;
}

// Real replacement for the old hardcoded "student data" strip (streak,
// recent accuracy, weak-topics count, upcoming tests, completed today) —
// every field computed server-side from real TestResult/WeakTopic/Task/
// StudentTopicProgress data, not fabricated.
export async function getMyStudentSummary(): Promise<MyStudentSummary> {
  const res = await api.get<ApiResponse<MyStudentSummary>>("/subjects/summary");
  return res.data;
}
