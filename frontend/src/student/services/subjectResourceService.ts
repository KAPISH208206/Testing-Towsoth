import { studentApi as api } from "./apiClient";

// ── All types kept exactly as before so UI components don't break ──

export interface AIGuidanceRecommendation {
  id: string;
  priority: "high" | "medium" | "low";
  title: string;
  description: string;
  action: string;
  estimatedTime: string;
  iconName: "AlertCircle" | "BookOpen" | "FileQuestion";
  color: string;
}

export interface DividedLearnVideo {
  id: string; title: string; instructor: string; duration: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  views: number; rating: number; thumbnail: string; description: string; lastUpdated: string;
}

export interface DividedLearnNote {
  id: string; title: string; type: string; pages: number;
  difficulty: "beginner" | "intermediate" | "advanced";
  downloads: number; rating: number;
  iconName: "FileText" | "BookOpen" | "Lightbulb" | "FileQuestion";
  description: string; lastUpdated: string;
}

export interface EnterpriseVideo {
  id: string; title: string; instructor: string; duration: string; views: number; completed: boolean;
}

export interface EnterpriseMaterial {
  id: string; title: string; type: string; pages: number;
}

export interface TopicVideoResource {
  id: string; title: string; instructor: string; duration: string;
  views: number; rating: number; description: string;
}

export interface TopicNoteResource {
  id: string; title: string; type: string; pages: number;
  downloads: number; rating: number; description: string;
}

export interface FormulaItem {
  id: number; name: string; formula: string; explanation: string;
  variables: Array<{ symbol: string; meaning: string }>; applications: string[];
}

export interface ConceptItem {
  id: number; title: string; content: string; keyPoints: string[];
}

export interface DiagramItem { id: number; title: string; description: string; }

export interface MistakeItem {
  id: number; category: string; mistake: string; why: string; fix: string; severity: string;
}

export interface StrategyItem { id: number; title: string; items: string[]; }

export interface DiscussionThread {
  id: number; user: string; time: string; message: string; likes: number; replies: number;
}

export interface TranscriptItem { time: string; text: string; }

export interface NotesSection {
  id: number; title: string; content: string;
  keyPoints?: string[];
  formulas?: Array<{ name: string; formula: string }>;
  steps?: string[];
  misconceptions?: string[];
}

export interface NotesResourcesCollections {
  videos: Array<{ id: number; title: string; instructor: string; duration: string; views: number }>;
  pdfs: Array<{ id: number; title: string; pages: number; size: string }>;
  practice: Array<{ id: number; title: string; questions: number; difficulty: string }>;
  links: Array<{ id: number; title: string; type: string }>;
}

export interface RevisionSession {
  id: string; topic: string; subject: string; scheduledDate: string; duration: string;
  priority: string; revisionNumber: number; lastRevised: string; nextRevision: string;
  confidence: number; status: string;
}

export interface RevisionTopic {
  id: string; title: string; subtopics: number; lastStudied: string;
  mastery: number; needsRevision: boolean; difficulty: string;
}

export interface RevisionCalendarEvent { date: string; sessions: number; topics: string[]; }

export interface LearningPathModule {
  id: number; title: string; status: string; progress: number;
  lessons: number; duration: string; currentLesson?: string;
  currentLessonDuration?: string; remainingTime?: string; prerequisite?: string;
}

export interface LearningPathInsight { message: string; type: string; }

export interface AnalyticsHeatmapTopic { name: string; strength: string; accuracy: number; }

export interface AnalyticsSnapshot {
  accuracy: string; avgTimePerQuestion: string; avgTimeTarget: string;
  scoreTrendIndicator: string; scoreTrendLabel: string;
  rankImpact: string; rankImpactLabel: string;
}

export interface TestAnalyticsVideo {
  title: string; instructor: string; duration: string; level: string; views: string; rating: string;
}

export interface TestAnalyticsNote {
  title: string; pages: number; size: string; downloads: string; rating: string;
}

interface ApiResponse<T> { success: boolean; data: T; }

// ── All functions now call real API ──────────────────────────

export async function getAIGuidanceRecommendations(_weakTopicsCount: number): Promise<AIGuidanceRecommendation[]> {
  const res = await api.get<ApiResponse<{ recommendations: AIGuidanceRecommendation[] }>>(
    "/subjects/ai-recommendations"
  );
  return res.data.recommendations;
}

export async function getDividedLearnContent(): Promise<{ videoLectures: DividedLearnVideo[]; notesResources: DividedLearnNote[] }> {
  const res = await api.get<ApiResponse<{ videoLectures: DividedLearnVideo[]; notesResources: DividedLearnNote[] }>>(
    "/subjects/divided-learn"
  );
  return res.data;
}

export async function getEnterpriseTopicContent(topic: string): Promise<{ videoLectures: EnterpriseVideo[]; studyMaterials: EnterpriseMaterial[] }> {
  const res = await api.get<ApiResponse<{ videoLectures: EnterpriseVideo[]; studyMaterials: EnterpriseMaterial[] }>>(
    `/subjects/topic/${encodeURIComponent(topic)}`
  );
  return res.data;
}

export async function getTopicResources(topicTitle: string): Promise<{ videoResources: TopicVideoResource[]; noteResources: TopicNoteResource[] }> {
  const res = await api.get<ApiResponse<{ videoResources: TopicVideoResource[]; noteResources: TopicNoteResource[] }>>(
    `/subjects/topic-resources/${encodeURIComponent(topicTitle)}`
  );
  return res.data;
}

export async function getResourceViewerContent(): Promise<{
  formulaData: FormulaItem[]; conceptData: ConceptItem[]; diagramData: DiagramItem[];
  mistakeData: MistakeItem[]; strategyData: StrategyItem[]; quickFacts: string[]; keyEquations: string[];
}> {
  const res = await api.get<ApiResponse<ReturnType<typeof getResourceViewerContent>>>(
    "/subjects/resource-viewer"
  );
  return res.data as Awaited<ReturnType<typeof getResourceViewerContent>>;
}

export async function getVideoPlayerSupportData(): Promise<{ discussionThreads: DiscussionThread[]; transcript: TranscriptItem[] }> {
  const res = await api.get<ApiResponse<{ discussionThreads: DiscussionThread[]; transcript: TranscriptItem[] }>>(
    "/subjects/video-player/support"
  );
  return res.data;
}

export async function getNotesResourcesPageContent(): Promise<{
  notesSections: NotesSection[]; resources: NotesResourcesCollections; relatedTopics: string[];
}> {
  const res = await api.get<ApiResponse<{
    notesSections: NotesSection[]; resources: NotesResourcesCollections; relatedTopics: string[];
  }>>("/subjects/notes-resources/content");
  return res.data;
}

export async function getRevisionPlannerContent(): Promise<{
  revisionSchedule: RevisionSession[]; topicsToRevise: RevisionTopic[]; calendarEvents: RevisionCalendarEvent[];
}> {
  const res = await api.get<ApiResponse<{
    revisionSchedule: RevisionSession[]; topicsToRevise: RevisionTopic[]; calendarEvents: RevisionCalendarEvent[];
  }>>("/subjects/revision-planner/content");
  return res.data;
}

export async function getLearningPathContent(): Promise<{ modules: LearningPathModule[]; aiInsight: LearningPathInsight }> {
  const res = await api.get<ApiResponse<{ modules: LearningPathModule[]; aiInsight: LearningPathInsight }>>(
    "/subjects/learning-path"
  );
  return res.data;
}

export async function getAnalyticsViewContent(): Promise<{ snapshot: AnalyticsSnapshot; topics: AnalyticsHeatmapTopic[] }> {
  const res = await api.get<ApiResponse<{ snapshot: AnalyticsSnapshot; topics: AnalyticsHeatmapTopic[] }>>(
    "/subjects/analytics-view"
  );
  return res.data;
}

export async function getTestAnalyticsResourcesForTopic(topic: string, _isWeak: boolean): Promise<{ videos: TestAnalyticsVideo[]; notes: TestAnalyticsNote[] }> {
  const res = await api.get<ApiResponse<{ videos: TestAnalyticsVideo[]; notes: TestAnalyticsNote[] }>>(
    `/subjects/test-analytics/resources/${encodeURIComponent(topic)}`
  );
  return res.data;
}
