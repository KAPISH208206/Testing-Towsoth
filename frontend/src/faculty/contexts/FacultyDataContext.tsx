import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { facultyApi, sharedApi } from '../services/apiClient';

export interface FacultySubject {
  assignmentId: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  batchId: string;
  batchName: string;
  semester: number;
  academicYear: string;
}

export interface FacultyStudent {
  id: string;
  name: string;
  email: string;
  rollNo: string;
  batchId: string;
  batchName: string;
  status: 'Active' | 'Inactive';
}

export interface FacultyAssessment {
  id: string;
  name: string;
  subjectId: string;
  batchId: string;
  type: string;
  totalMarks: number;
  weightage?: number;
  date: string;
  status: 'Draft' | 'Published' | 'Completed';
  submittedCount: number;
  totalStudents: number;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

interface FacultyDataContextType {
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;

  subjects: FacultySubject[];
  students: FacultyStudent[];
  assessments: FacultyAssessment[];
  notifications: NotificationItem[];
  unreadNotificationCount: number;

  getStudentsByBatch: (batchId: string) => FacultyStudent[];

  submitMarks: (assessmentId: string, marks: { studentId: string; marksObtained: number; feedback?: string }[]) => Promise<void>;
  createAssessment: (input: { subjectId: string; batchId: string; name: string; type: string; totalMarks: number; weightage?: number; date: string }) => Promise<void>;
  getAttendance: (batchId: string, subjectId: string, date: string) => Promise<{ studentId: string; name: string; rollNo: string; status: string | null }[]>;
  markAttendance: (batchId: string, subjectId: string, date: string, records: { studentId: string; status: string }[]) => Promise<void>;

  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const FacultyDataContext = createContext<FacultyDataContextType | undefined>(undefined);

export function useFacultyData() {
  const ctx = useContext(FacultyDataContext);
  if (!ctx) throw new Error('useFacultyData must be used within FacultyDataProvider');
  return ctx;
}

export function FacultyDataProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<FacultySubject[]>([]);
  const [students, setStudents] = useState<FacultyStudent[]>([]);
  const [assessments, setAssessments] = useState<FacultyAssessment[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);

  const loadAll = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [subjectsRes, studentsRes, assessmentsRes, notificationsRes] = await Promise.all([
        facultyApi.get<{ data: { subjects: FacultySubject[] } }>('/me/subjects'),
        facultyApi.get<{ data: { students: FacultyStudent[] } }>('/me/students'),
        facultyApi.get<{ data: { assessments: FacultyAssessment[] } }>('/me/assessments'),
        sharedApi.get<{ data: { notifications: NotificationItem[]; unreadCount: number } }>('/notifications'),
      ]);
      setSubjects(subjectsRes.data.subjects);
      setStudents(studentsRes.data.students);
      setAssessments(assessmentsRes.data.assessments);
      setNotifications(notificationsRes.data.notifications);
      setUnreadNotificationCount(notificationsRes.data.unreadCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load faculty data.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const getStudentsByBatch = (batchId: string) => students.filter((s) => s.batchId === batchId);

  const submitMarks: FacultyDataContextType['submitMarks'] = async (assessmentId, marks) => {
    await facultyApi.post(`/assessments/${assessmentId}/marks`, { marks });
    await loadAll();
  };

  const createAssessment: FacultyDataContextType['createAssessment'] = async (input) => {
    await facultyApi.post('/assessments', input);
    await loadAll();
  };

  const getAttendance: FacultyDataContextType['getAttendance'] = async (batchId, subjectId, date) => {
    const res = await facultyApi.get<{ data: { students: { studentId: string; name: string; rollNo: string; status: string | null }[] } }>(
      `/me/attendance?batchId=${encodeURIComponent(batchId)}&subjectId=${encodeURIComponent(subjectId)}&date=${encodeURIComponent(date)}`
    );
    return res.data.students;
  };

  const markAttendance: FacultyDataContextType['markAttendance'] = async (batchId, subjectId, date, records) => {
    await facultyApi.post('/attendance', { batchId, subjectId, date, records });
  };

  const markNotificationRead: FacultyDataContextType['markNotificationRead'] = async (id) => {
    await sharedApi.put(`/notifications/${id}/read`, {});
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)));
    setUnreadNotificationCount((prev) => Math.max(0, prev - 1));
  };

  const markAllNotificationsRead: FacultyDataContextType['markAllNotificationsRead'] = async () => {
    await sharedApi.put('/notifications/read-all', {});
    setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() })));
    setUnreadNotificationCount(0);
  };

  const value: FacultyDataContextType = {
    isLoading,
    error,
    refetch: loadAll,
    subjects,
    students,
    assessments,
    notifications,
    unreadNotificationCount,
    getStudentsByBatch,
    submitMarks,
    createAssessment,
    getAttendance,
    markAttendance,
    markNotificationRead,
    markAllNotificationsRead,
  };

  return <FacultyDataContext.Provider value={value}>{children}</FacultyDataContext.Provider>;
}
