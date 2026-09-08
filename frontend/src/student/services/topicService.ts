import { studentApi as api } from "./apiClient";
import type { SubjectTopic } from "../features/subjects/components/topicCatalog";

interface ApiResponse<T> { success: boolean; data: T; }

// GET /api/student/topics/:subjectName — real, per-student topic list with
// real progress (backed by Topic + StudentTopicProgress). Replaces the old
// static topicCatalog import, which returned the exact same fake topics
// ("Electromagnetic Induction", etc.) for every subject regardless of name.
export async function getTopicsForSubject(subjectName: string): Promise<SubjectTopic[]> {
  const res = await api.get<ApiResponse<{ topics: SubjectTopic[] }>>(
    `/topics/${encodeURIComponent(subjectName)}`
  );
  return res.data.topics;
}

// PUT /api/student/topics/:topicId/subtopics/:subtopicId
export async function toggleSubtopicProgress(
  topicId: string,
  subtopicId: string,
  completed: boolean
): Promise<{ id: string; title: string; progress: number; status: string; subtopics: SubjectTopic["subtopics"] }> {
  const res = await api.put<ApiResponse<{ topic: any }>>(
    `/topics/${topicId}/subtopics/${subtopicId}`,
    { completed }
  );
  return res.data.topic;
}
