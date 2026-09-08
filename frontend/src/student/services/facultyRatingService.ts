import { studentApi } from './apiClient';

interface ApiResponse<T> { success: boolean; data: T; }

export async function submitFacultyRating(
  facultyId: string,
  subjectId: string,
  ratings: { teachingEffectiveness: number; knowledgeLevel: number; communication: number; supportiveness: number },
  comments?: string
): Promise<number> {
  const res = await studentApi.post<ApiResponse<{ overallRating: number }>>('/subjects/faculty-ratings', {
    facultyId,
    subjectId,
    ...ratings,
    comments,
  });
  return res.data.overallRating;
}
