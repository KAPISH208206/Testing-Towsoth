import { studentApi as api } from './apiClient';

interface ApiResponse<T> { success: boolean; data: T; }

export interface RealDoubt {
  id: string;
  studentId: string;
  studentName: string;
  subjectName: string;
  question: string;
  status: 'pending' | 'answered';
  answerCount: number;
  similarDoubts: number;
  createdAt: string;
}

export interface DoubtAnswerItem {
  id: string;
  authorName: string;
  authorRole: 'student' | 'faculty';
  answerText: string;
  createdAt: string;
}

export async function getDoubts(): Promise<RealDoubt[]> {
  const res = await api.get<ApiResponse<{ doubts: RealDoubt[] }>>('/doubts');
  return res.data.doubts;
}

export async function createDoubt(subjectName: string, question: string): Promise<RealDoubt> {
  const res = await api.post<ApiResponse<{ doubt: RealDoubt }>>('/doubts', { subjectName, question });
  return res.data.doubt;
}

export async function getDoubtDetail(id: string): Promise<{ doubt: RealDoubt; answers: DoubtAnswerItem[] }> {
  const res = await api.get<ApiResponse<{ doubt: RealDoubt; answers: DoubtAnswerItem[] }>>(`/doubts/${id}`);
  return res.data;
}

export async function answerDoubt(id: string, answerText: string): Promise<DoubtAnswerItem> {
  const res = await api.post<ApiResponse<{ answer: DoubtAnswerItem }>>(`/doubts/${id}/answers`, { answerText });
  return res.data.answer;
}
