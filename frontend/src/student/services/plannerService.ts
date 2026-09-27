import { studentApi as api } from "./apiClient";

export interface DailyPoints {
  date: string;
  totalPoints: number;
  breakdown: { study: number; assignment: number; test: number; personal: number };
  studyHours: number;
  /** Only on /planner/points/today: tasks completed today. */
  tasksCompleted?: number;
}

interface ApiResponse<T> { success: boolean; data: T; }

export async function getTodayPoints(): Promise<DailyPoints | null> {
  const res = await api.get<ApiResponse<DailyPoints>>("/planner/points/today");
  return res.data;
}

export async function getWeeklyPoints(): Promise<{ total: number; average: number; days: DailyPoints[] }> {
  const res = await api.get<ApiResponse<{ records: DailyPoints[]; totalWeekly: number }>>(
    "/planner/points/weekly"
  );
  const { records, totalWeekly } = res.data;
  return {
    total: totalWeekly,
    average: records.length > 0 ? Math.round(totalWeekly / records.length) : 0,
    days: records,
  };
}

/** Logs study hours for today (points are awarded server-side on task completion). */
export async function logStudyHours(studyHours: number): Promise<void> {
  await api.post("/planner/points", { studyHours });
}

export async function getRevisionItems() {
  const res = await api.get<ApiResponse<{ items: object[] }>>("/planner/revisions");
  return res.data.items;
}

export async function completeRevisionItem(id: string) {
  const res = await api.patch<ApiResponse<{ item: object }>>(`/planner/revisions/${id}/complete`);
  return res.data.item;
}

// ── Revision Planner Config ───────────────────────────────
// Used by RevisionPlanPage to populate subject/topic/timeslot dropdowns
export interface RevisionPlannerConfig {
  subjects: string[];
  topicsBySubject: Record<string, string[]>;
  timeSlots: string[];
}

export async function getRevisionPlannerConfig(): Promise<RevisionPlannerConfig> {
  try {
    const res = await api.get<{ success: boolean; data: { subjects: Subject[]; timetable: object[] } }>(
      "/subjects"
    );
    const subjects = res.data.subjects as Array<{ name: string; weakClusters: string[] }>;

    const subjectNames = subjects.map((s) => s.name);
    const topicsBySubject: Record<string, string[]> = {};
    subjects.forEach((s) => {
      topicsBySubject[s.name] = s.weakClusters?.length
        ? s.weakClusters
        : ["Chapter 1", "Chapter 2", "Chapter 3"];
    });

    return {
      subjects: subjectNames,
      topicsBySubject,
      timeSlots: ["6:00 AM", "8:00 AM", "10:00 AM", "12:00 PM", "2:00 PM", "4:00 PM", "6:00 PM", "8:00 PM"],
    };
  } catch {
    return { subjects: [], topicsBySubject: {}, timeSlots: [] };
  }
}

// type alias used above
interface Subject { name: string; weakClusters: string[]; }
