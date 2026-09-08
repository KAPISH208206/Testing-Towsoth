import { studentApi as api } from "./apiClient";

export interface PlannerTimeSlot {
  id: string;
  day: string;
  time: string;
  subject: string;
  topic: string;
  duration: number;
  type: string;
}

interface ApiResponse<T> { success: boolean; data: T; }

export async function getPlannerTimetable(): Promise<PlannerTimeSlot[]> {
  const res = await api.get<ApiResponse<{ timetable: PlannerTimeSlot[] }>>("/planner/timetable");
  return res.data.timetable;
}

export async function getPlannerBestTimeSlots(): Promise<string[]> {
  const res = await api.get<ApiResponse<{ slots: string[] }>>("/planner/best-time-slots");
  return res.data.slots;
}

export async function getPlannerClassHours(): Promise<string[]> {
  const res = await api.get<ApiResponse<{ classHours: string[] }>>("/planner/class-hours");
  return res.data.classHours;
}
