import { studentApi as api } from "./apiClient";

export interface LeaderboardSummary {
  users: number;
  categories: string[];
}

/** One leaderboard row. Classmates are anonymous: studentId/studentName are null unless isMe. */
export interface LeaderboardEntry {
  studentId: string | null;
  studentName: string | null;
  rank: number;
  score: number;
  percentile: number;
  rankChange: number;
  isMe: boolean;
}

export interface LeaderboardData {
  entries: LeaderboardEntry[];
  me: LeaderboardEntry | null;
  myRank: number | null;
  myPercentile: number | null;
  totalUsers: number;
  categories: string[];
  period: string;
}

interface ApiResponse<T> { success: boolean; data: T; }

export async function getLeaderboardSummary(): Promise<LeaderboardSummary> {
  const res = await api.get<ApiResponse<LeaderboardData>>("/leaderboard?category=overall&period=allTime");
  return { users: res.data.totalUsers, categories: res.data.categories };
}

export async function getLeaderboard(category = "overall", period = "allTime"): Promise<LeaderboardData> {
  const res = await api.get<ApiResponse<LeaderboardData>>(
    `/leaderboard?category=${encodeURIComponent(category)}&period=${encodeURIComponent(period)}`
  );
  return res.data;
}

export async function getMyRank() {
  const res = await api.get<ApiResponse<{ ranks: (LeaderboardEntry & { category: string; totalParticipants: number })[] }>>("/leaderboard/me");
  return res.data.ranks;
}
