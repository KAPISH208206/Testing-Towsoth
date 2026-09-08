import { studentApi as api } from './apiClient';

interface ApiResponse<T> { success: boolean; data: T; }

export interface RealStrategyPost {
  id: string;
  title: string;
  author: string;
  improvement: string;
  readTime: string;
  topics: string[];
  verified: boolean;
  isMine: boolean;
  subjectName: string | null;
}

export interface RealStrategyPostDetail extends RealStrategyPost {
  body: string;
}

export async function getStrategyPosts(): Promise<RealStrategyPost[]> {
  const res = await api.get<ApiResponse<{ posts: RealStrategyPost[] }>>('/strategy-posts');
  return res.data.posts;
}

export async function getStrategyPostDetail(id: string): Promise<RealStrategyPostDetail> {
  const res = await api.get<ApiResponse<{ post: RealStrategyPostDetail }>>(`/strategy-posts/${id}`);
  return res.data.post;
}

export async function createStrategyPost(
  title: string,
  body: string,
  improvement: string,
  topics: string[],
  subjectName: string
): Promise<RealStrategyPost> {
  const res = await api.post<ApiResponse<{ post: RealStrategyPost }>>('/strategy-posts', {
    title,
    body,
    improvement,
    topics,
    subjectName,
  });
  return res.data.post;
}

export async function deleteStrategyPost(id: string): Promise<void> {
  await api.delete(`/strategy-posts/${id}`);
}
