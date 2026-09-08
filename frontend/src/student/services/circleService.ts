import { studentApi as api } from './apiClient';

interface ApiResponse<T> { success: boolean; data: T; }

export interface RealStudyCircle {
  id: string;
  name: string;
  exam: string;
  subject: string;
  phase: string;
  memberCount: number;
  activeMembersThisWeek: number;
  currentFocus: string[];
  lastActivityAt: string;
  isJoined: boolean;
}

export async function getCircles(): Promise<{ circles: RealStudyCircle[]; myCircleId: string | null }> {
  const res = await api.get<ApiResponse<{ circles: RealStudyCircle[]; myCircleId: string | null }>>('/circles');
  return res.data;
}

export async function createCircle(name: string, exam: string, subject: string, phase: string): Promise<RealStudyCircle> {
  const res = await api.post<ApiResponse<{ circle: RealStudyCircle }>>('/circles', { name, exam, subject, phase });
  return res.data.circle;
}

export async function joinCircle(id: string): Promise<void> {
  await api.post(`/circles/${id}/join`, {});
}

export async function leaveCircle(id: string): Promise<void> {
  await api.post(`/circles/${id}/leave`, {});
}
