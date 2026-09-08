import { studentApi as api } from "./apiClient";

export interface LeaderboardSummary {
  users: number;
  categories: string[];
}

export interface LeaderboardEntry {
  studentId: string;
  studentName: string;
  rank: number;
  score: number;
  percentile: number;
  rankChange: number;
}

interface ApiResponse<T> { success: boolean; data: T; }

export async function getLeaderboardSummary(): Promise<LeaderboardSummary> {
  const res = await api.get<ApiResponse<{ totalUsers: number; categories: string[] }>>(
    "/leaderboard?category=overall&period=allTime"
  );
  return { users: res.data.totalUsers, categories: res.data.categories };
}

export async function getLeaderboard(category = "overall", period = "allTime") {
  const res = await api.get<ApiResponse<{ entries: LeaderboardEntry[]; myRank: number | null; myPercentile: number | null; totalUsers: number; categories: string[] }>>(
    `/leaderboard?category=${category}&period=${period}`
  );
  return res.data;
}

export async function getMyRank() {
  const res = await api.get<ApiResponse<{ ranks: LeaderboardEntry[] }>>("/leaderboard/me");
  return res.data.ranks;
}
