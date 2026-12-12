import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import * as calculations from '../utils/calculations';
import { adminApi } from '../services/apiClient';
import { useInstitutionProfile } from '../../services/institutionProfile';
import {
  Stream,
  Batch,
  Subject,
  Student,
  Faculty,
  Staff,
  SubjectAssignment,
  AttendanceRecord,
  Assessment,
  AssessmentMark,
  Project,
  ResearchPaper,
  Patent,
  InnovationParticipation,
  FacultyRating,
  StaffPerformance,
  Institution,
  TimeSlot,
  TimetableEntry,
  RecentActivityItem,
} from '../data/entities';
import type { ContentItem } from '../types/operations';

// =============================================================================
// DATA CONTEXT - SINGLE SOURCE OF TRUTH ACCESS
// All components must consume data through this context
// =============================================================================

/** A temporary password the server just issued, shown once to the admin. */
export interface IssuedCredential {
  role: 'student' | 'faculty';
  name: string;
  email: string;
  temporaryPassword: string;
}

export interface DataContextType {
  // Loading/error state for the initial fetch from the backend
  isLoading: boolean;
  error: string | null;
  /** Temporary passwords issued by creates in this session (shown once, then cleared). */
  issuedCredentials: IssuedCredential[];
  clearIssuedCredentials: () => void;

  // Core entities (READ-ONLY from single source)
  institution: Institution;
  streams: Stream[];
  batches: Batch[];
  subjects: Subject[];
  students: Student[];
  faculty: Faculty[];
  staff: Staff[];
  subjectAssignments: SubjectAssignment[];
  recentActivity: RecentActivityItem[];
  attendanceRecords: AttendanceRecord[];
  assessments: Assessment[];
  assessmentMarks: AssessmentMark[];
  projects: Project[];
  researchPapers: ResearchPaper[];
  patents: Patent[];
  innovationParticipations: InnovationParticipation[];
  facultyRatings: FacultyRating[];
  staffPerformanceRecords: StaffPerformance[];
  timeSlots: TimeSlot[];
  timetableEntries: TimetableEntry[];
  content: ContentItem[];
  refetch: () => Promise<void>;
  createContent: (data: { category: string; subjectName?: string; topic?: string; payload: unknown; batchId?: string }) => Promise<void>;
  updateContent: (id: string, updates: { subjectName?: string; topic?: string; payload?: unknown; isActive?: boolean }) => Promise<void>;
  deleteContent: (id: string) => Promise<void>;
  uploadContentFile: (file: File) => Promise<{ url: string; resourceType: string }>;

  // Lookup functions (by ID)
  getStreamById: (id: string) => Stream | undefined;
  getBatchById: (id: string) => Batch | undefined;
  getSubjectById: (id: string) => Subject | undefined;
  getStudentById: (id: string) => Student | undefined;
  getFacultyById: (id: string) => Faculty | undefined;
  getStaffById: (id: string) => Staff | undefined;
  getTimeSlotById: (id: string) => TimeSlot | undefined;

  // Relationship queries
  getBatchesByStream: (streamId: string) => Batch[];
  getSubjectsByStream: (streamId: string) => Subject[];
  getSubjectsByBatch: (batchId: string) => Subject[];
  getStudentsByBatch: (batchId: string) => Student[];
  getStudentsByStream: (streamId: string) => Student[];
  getFacultyByStream: (streamId: string) => Faculty[];
  
  // Timetable queries
  getTimetableByBatch: (batchId: string) => TimetableEntry[];
  createTimeSlot: (data: { name: string; startTime: string; endTime: string; order?: number }) => Promise<TimeSlot>;
  createTimetableEntry: (data: { batchId: string; subjectId: string; facultyId: string; dayOfWeek: string; timeSlotId: string; room?: string; semester?: number; academicYear?: string }) => Promise<TimetableEntry>;
  deleteTimetableEntry: (id: string) => Promise<void>;
  getTimetableByDay: (batchId: string, day: string) => TimetableEntry[];
  getTimeSlotsByBatch: (batchId: string) => TimeSlot[];
  
  // Student metrics (derived values)
  getStudentAttendance: (studentId: string) => number | null;
  getStudentGPA: (studentId: string) => number | null;
  getStudentPercentage: (studentId: string) => number | null;
  getStudentRiskLevel: (studentId: string) => 'Low' | 'Medium' | 'High';
  getStudentTrend: (studentId: string) => 'up' | 'down' | 'neutral';
  getStudentAcademicTags: (studentId: string) => string[];
  getStudentProjects: (studentId: string) => Project[];
  getStudentResearchPapers: (studentId: string) => ResearchPaper[];
  getStudentPatents: (studentId: string) => Patent[];
  
  // Faculty metrics
  getFacultyAverageRating: (facultyId: string) => number;
  getFacultySubjects: (facultyId: string) => Subject[];
  getFacultyStudents: (facultyId: string) => Student[];
  
  // Staff metrics
  getStaffAveragePerformance: (staffId: string) => number;
  
  // Institutional analytics
  getInstitutionMetrics: () => {
    totalStudents: number;
    totalFaculty: number;
    totalStaff: number;
    totalStreams: number;
    totalBatches: number;
    averageAttendance: number | null;
  };

  // Write actions — create/update/delete (calls the real backend)
  // Each resolves to the created/updated record on success, or throws
  // an Error with a user-facing message on failure (callers should catch
  // and surface this via a toast, exactly as the modals already do).
  createStream: (data: { name: string; code: string; programType?: string; duration?: number }) => Promise<Stream>;
  updateStreamRecord: (id: string, updates: Partial<Stream>) => Promise<Stream>;
  deleteStreamRecord: (id: string) => Promise<void>;

  createBatch: (data: { name: string; streamId: string; academicYear?: string; startYear?: number; endYear?: number; section?: string; capacity?: number }) => Promise<Batch>;
  updateBatchRecord: (id: string, updates: Partial<Batch>) => Promise<Batch>;
  deleteBatchRecord: (id: string) => Promise<void>;

  createSubject: (data: { name: string; code: string; streamId?: string; batchId?: string; semester?: number; credits?: number; type?: string }) => Promise<Subject>;
  updateSubjectRecord: (id: string, updates: Partial<Subject>) => Promise<Subject>;
  deleteSubjectRecord: (id: string) => Promise<void>;

  createStudent: (data: { name: string; rollNo: string; email?: string; phone?: string; streamId: string; batchId: string; enrollmentDate?: string }) => Promise<Student>;
  updateStudentRecord: (id: string, updates: Partial<Student>) => Promise<Student>;
  deleteStudentRecord: (id: string) => Promise<void>;
  setStudentRiskFlag: (id: string, flagged: boolean) => Promise<void>;

  createFaculty: (data: { name: string; employeeId?: string; email: string; department?: string; designation?: string; specialization?: string; subjectIds?: string[]; batchIds?: string[] }) => Promise<Faculty>;
  updateFacultyRecord: (id: string, updates: Partial<Faculty>) => Promise<Faculty>;
  deleteFacultyRecord: (id: string) => Promise<void>;

  createSubjectAssignment: (data: { subjectId: string; facultyId: string; batchId: string; semester?: number; academicYear?: string }) => Promise<SubjectAssignment>;
  deleteSubjectAssignmentRecord: (id: string) => Promise<void>;

  createStaff: (data: { name: string; employeeId?: string; email: string; department?: string; role?: string }) => Promise<Staff>;
  updateStaffRecord: (id: string, updates: Partial<Staff>) => Promise<Staff>;
  deleteStaffRecord: (id: string) => Promise<void>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

// Placeholder until the real institution profile loads — intentionally blank.
const EMPTY_INSTITUTION: Institution = { id: '', name: '', establishedYear: 0, type: 'College', address: '', email: '', phone: '' };

// Server content documents → the table rows the admin UI renders.
const toContentItems = (docs: any[], batchList: Batch[]): ContentItem[] =>
  docs.map((c) => {
    const batch = c.batchId ? batchList.find((b) => b.id === c.batchId) : null;
    return {
      id: c.id,
      title: c.payload?.title || c.topic || `${c.category} content`,
      type: c.category,
      subject: c.subjectName || 'General',
      uploadDate: c.createdAt,
      status: c.isActive ? 'Published' : 'Draft',
      visibility: batch ? batch.name : 'All batches',
      url: c.payload?.url,
    };
  });

export function DataProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Each entity lives in its own state, empty until the real fetch
  // resolves. A failed fetch is reported (never replaced with sample data).
  const [institution, setInstitution] = useState<Institution>(EMPTY_INSTITUTION);
  const [issuedCredentials, setIssuedCredentials] = useState<IssuedCredential[]>([]);
  const clearIssuedCredentials = () => setIssuedCredentials([]);
  const [streams, setStreams] = useState<Stream[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [faculty, setFaculty] = useState<Faculty[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [subjectAssignments, setSubjectAssignments] = useState<SubjectAssignment[]>([]);
  const [recentActivity, setRecentActivity] = useState<RecentActivityItem[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [assessmentMarks, setAssessmentMarks] = useState<AssessmentMark[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [researchPapers, setResearchPapers] = useState<ResearchPaper[]>([]);
  const [patents, setPatents] = useState<Patent[]>([]);
  const [innovationParticipations, setInnovationParticipations] = useState<InnovationParticipation[]>([]);
  const [facultyRatings, setFacultyRatings] = useState<FacultyRating[]>([]);
  const [staffPerformanceRecords, setStaffPerformanceRecords] = useState<StaffPerformance[]>([]);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [timetableEntries, setTimetableEntries] = useState<TimetableEntry[]>([]);
  const [content, setContent] = useState<ContentItem[]>([]);

  const loadAll = async (cancelledRef?: { current: boolean }) => {
      setIsLoading(true);
      setError(null);

      // Each call is independent — if one endpoint fails, the rest still
      // populate, and the failure is reported by name (never masked).
      const failed: string[] = [];
      const safe = async <T,>(promise: Promise<T>, fallback: T, label = ''): Promise<T> => {
        try {
          return await promise;
        } catch {
          if (label) failed.push(label);
          return fallback;
        }
      };

      const [
        institutionRes,
        streamsRes,
        batchesRes,
        subjectsRes,
        studentsRes,
        facultyRes,
        staffRes,
        subjectAssignmentsRes,
        recentActivityRes,
        attendanceRecordsRes,
        assessmentsRes,
        assessmentMarksRes,
        projectsRes,
        researchPapersRes,
        patentsRes,
        innovationParticipationsRes,
        facultyRatingsRes,
        staffPerformanceRes,
        timeSlotsRes,
        timetableEntriesRes,
        contentRes,
      ] = await Promise.all([
        safe(adminApi.get<{ data: { institution: Institution } }>('/data/institution'), { data: { institution: EMPTY_INSTITUTION } }, 'institution profile'),
        safe(adminApi.get<{ data: { streams: Stream[] } }>('/data/streams'), { data: { streams: [] } }, 'streams'),
        safe(adminApi.get<{ data: { batches: Batch[] } }>('/data/batches'), { data: { batches: [] } }, 'batches'),
        safe(adminApi.get<{ data: { subjects: Subject[] } }>('/data/subjects'), { data: { subjects: [] } }, 'subjects'),
        safe(adminApi.get<{ data: { students: Student[] } }>('/data/students'), { data: { students: [] } }, 'students'),
        safe(adminApi.get<{ data: { faculty: Faculty[] } }>('/data/faculty'), { data: { faculty: [] } }, 'faculty'),
        safe(adminApi.get<{ data: { staff: Staff[] } }>('/data/staff'), { data: { staff: [] } }, 'staff'),
        safe(adminApi.get<{ data: { subjectAssignments: SubjectAssignment[] } }>('/data/subject-assignments'), { data: { subjectAssignments: [] } }, 'subject assignments'),
        safe(adminApi.get<{ data: { activity: RecentActivityItem[] } }>('/data/recent-activity'), { data: { activity: [] } }, 'recent activity'),
        safe(adminApi.get<{ data: { attendanceRecords: AttendanceRecord[] } }>('/data/attendance-records'), { data: { attendanceRecords: [] } }, 'attendance'),
        safe(adminApi.get<{ data: { assessments: Assessment[] } }>('/data/assessments'), { data: { assessments: [] } }, 'assessments'),
        safe(adminApi.get<{ data: { assessmentMarks: AssessmentMark[] } }>('/data/assessment-marks'), { data: { assessmentMarks: [] } }, 'assessment marks'),
        safe(adminApi.get<{ data: { projects: Project[] } }>('/data/projects'), { data: { projects: [] } }, 'projects'),
        safe(adminApi.get<{ data: { researchPapers: ResearchPaper[] } }>('/data/research-papers'), { data: { researchPapers: [] } }, 'research papers'),
        safe(adminApi.get<{ data: { patents: Patent[] } }>('/data/patents'), { data: { patents: [] } }, 'patents'),
        safe(adminApi.get<{ data: { innovationParticipations: InnovationParticipation[] } }>('/data/innovation-participations'), { data: { innovationParticipations: [] } }, 'innovation participations'),
        safe(adminApi.get<{ data: { facultyRatings: FacultyRating[] } }>('/data/faculty-ratings'), { data: { facultyRatings: [] } }, 'faculty ratings'),
        safe(adminApi.get<{ data: { staffPerformanceRecords: StaffPerformance[] } }>('/data/staff-performance'), { data: { staffPerformanceRecords: [] } }, 'staff performance'),
        safe(adminApi.get<{ data: { timeSlots: TimeSlot[] } }>('/data/time-slots'), { data: { timeSlots: [] } }, 'time slots'),
        safe(adminApi.get<{ data: { timetableEntries: TimetableEntry[] } }>('/data/timetable-entries'), { data: { timetableEntries: [] } }, 'timetable'),
        safe(adminApi.get<{ data: { content: any[] } }>('/content'), { data: { content: [] } }, 'content'),
      ]);

      if (cancelledRef?.current) return;

      setInstitution(institutionRes.data.institution);
      setStreams(streamsRes.data.streams);
      setBatches(batchesRes.data.batches);
      setSubjects(subjectsRes.data.subjects);
      setStudents(studentsRes.data.students);
      setFaculty(facultyRes.data.faculty);
      setStaff(staffRes.data.staff);
      setSubjectAssignments(subjectAssignmentsRes.data.subjectAssignments);
      setRecentActivity(recentActivityRes.data.activity);
      setAttendanceRecords(attendanceRecordsRes.data.attendanceRecords);
      setAssessments(assessmentsRes.data.assessments);
      setAssessmentMarks(assessmentMarksRes.data.assessmentMarks);
      setProjects(projectsRes.data.projects);
      setResearchPapers(researchPapersRes.data.researchPapers);
      setPatents(patentsRes.data.patents);
      setInnovationParticipations(innovationParticipationsRes.data.innovationParticipations);
      setFacultyRatings(facultyRatingsRes.data.facultyRatings);
      setStaffPerformanceRecords(staffPerformanceRes.data.staffPerformanceRecords);
      setTimeSlots(timeSlotsRes.data.timeSlots);
      setTimetableEntries(timetableEntriesRes.data.timetableEntries);
      setContent(toContentItems(contentRes.data.content, batchesRes.data.batches));

      if (failed.length) {
        setError(`Some data couldn't be loaded (${failed.join(', ')}). Check your connection and retry.`);
      }
      setIsLoading(false);
  };

  useEffect(() => {
    const cancelledRef = { current: false };

    loadAll(cancelledRef).catch((err) => {
      if (!cancelledRef.current) {
        setError(err instanceof Error ? err.message : 'Failed to load admin data.');
        setIsLoading(false);
      }
    });

    return () => {
      cancelledRef.current = true;
    };
  }, []);

  // Content changes only re-read the content list, not every collection.
  const refreshContent = async () => {
    const res = await adminApi.get<{ data: { content: any[] } }>('/content');
    setContent(toContentItems(res.data.content, batches));
  };

  const createContent: DataContextType['createContent'] = async (data) => {
    await adminApi.post('/content', data);
    await refreshContent();
  };

  const updateContent: DataContextType['updateContent'] = async (id, updates) => {
    await adminApi.put(`/content/${id}`, updates);
    await refreshContent();
  };

  const deleteContent: DataContextType['deleteContent'] = async (id) => {
    await adminApi.delete(`/content/${id}`);
    setContent((prev) => prev.filter((c) => c.id !== id));
  };

  const uploadContentFile: DataContextType['uploadContentFile'] = async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await adminApi.postFile<{ data: { url: string; resourceType: string } }>('/content/upload', formData);
    return res.data;
  };

  // Lookup functions
  const getStreamById = (id: string) => streams.find((s) => s.id === id);
  const getBatchById = (id: string) => batches.find((b) => b.id === id);
  const getSubjectById = (id: string) => subjects.find((s) => s.id === id);
  const getStudentById = (id: string) => students.find((s) => s.id === id);
  const getFacultyById = (id: string) => faculty.find((f) => f.id === id);
  const getStaffById = (id: string) => staff.find((s) => s.id === id);
  const getTimeSlotById = (id: string) => timeSlots.find((ts) => ts.id === id);

  // Relationship queries
  const getBatchesByStream = (streamId: string) => 
    batches.filter((b) => b.streamId === streamId);
  
  const getSubjectsByStream = (streamId: string) => 
    subjects.filter((s) => s.streamId === streamId);
  
  const getSubjectsByBatch = (batchId: string) => {
    const batch = getBatchById(batchId);
    if (!batch) return [];
    return subjects.filter((s) => 
      s.streamId === batch.streamId && (s.batchId === batchId || s.batchId === null)
    );
  };
  
  const getStudentsByBatch = (batchId: string) => 
    calculations.getBatchStudents(batchId, students);
  
  const getStudentsByStream = (streamId: string) => 
    calculations.getStreamStudents(streamId, students);
  
  const getFacultyByStream = (streamId: string) => 
    faculty.filter((f) => f.streamIds.includes(streamId));

  // Timetable queries
  const getTimetableByBatch = (batchId: string) => 
    timetableEntries.filter((te) => te.batchId === batchId);

  const createTimeSlot: DataContextType['createTimeSlot'] = async (data) => {
    const res = await adminApi.post<{ data: { timeSlot: TimeSlot } }>('/time-slots', data);
    const slot = res.data.timeSlot;
    setTimeSlots((prev) => [...prev, slot].sort((a, b) => a.order - b.order));
    return slot;
  };

  const createTimetableEntry: DataContextType['createTimetableEntry'] = async (data) => {
    const res = await adminApi.post<{ data: { entry: TimetableEntry } }>('/timetable-entries', data);
    const entry = res.data.entry;
    setTimetableEntries((prev) => [...prev, entry]);
    return entry;
  };

  const deleteTimetableEntry: DataContextType['deleteTimetableEntry'] = async (id) => {
    await adminApi.delete(`/timetable-entries/${id}`);
    setTimetableEntries((prev) => prev.filter((e) => e.id !== id));
  };
  
  const getTimetableByDay = (batchId: string, day: string) => 
    timetableEntries.filter((te) => te.batchId === batchId && te.dayOfWeek === day);
  
  const getTimeSlotsByBatch = (batchId: string) => {
    const entries = getTimetableByBatch(batchId);
    const slotIds = [...new Set(entries.map(e => e.timeSlotId))];
    return timeSlots.filter(ts => slotIds.includes(ts.id)).sort((a, b) => a.order - b.order);
  };

  const { profile } = useInstitutionProfile();
  const policy: calculations.PolicyThresholds = {
    scale: profile.academicPolicy.scale,
    passPercentage: profile.academicPolicy.passPercentage,
    attendanceMinimum: profile.academicPolicy.attendanceMinimum,
  };

  // Student metrics
  const getStudentAttendance = (studentId: string) => 
    calculations.calculateOverallAttendance(studentId, attendanceRecords);
  
  const getStudentGPA = (studentId: string) => {
    const student = getStudentById(studentId);
    if (!student) return 0;
    return calculations.calculateOverallGPA(
      studentId,
      student.batchId,
      assessmentMarks,
      assessments,
      subjects,
      policy
    );
  };
  
  const getStudentPercentage = (studentId: string) => {
    const gpa = getStudentGPA(studentId);
    return calculations.calculatePercentage(gpa, policy.scale);
  };
  
  const getStudentRiskLevel = (studentId: string) => {
    const gpa = getStudentGPA(studentId);
    const attendance = getStudentAttendance(studentId);
    return calculations.calculateRiskLevel(gpa, attendance, policy);
  };
  
  // Real trend: the student's average score on their more recent graded
  // assessments vs. their earlier ones. Neutral until there are at least
  // two graded assessments to compare.
  const getStudentTrend = (studentId: string): 'up' | 'down' | 'neutral' => {
    const assessmentById = new Map(assessments.map((a) => [a.id, a]));
    const graded = assessmentMarks
      .filter((m) => m.studentId === studentId && assessmentById.has(m.assessmentId))
      .map((m) => {
        const a = assessmentById.get(m.assessmentId)!;
        return { date: a.date, pct: a.totalMarks ? (m.marksObtained / a.totalMarks) * 100 : 0 };
      })
      .sort((x, y) => x.date.localeCompare(y.date));
    if (graded.length < 2) return 'neutral';
    const half = Math.floor(graded.length / 2);
    const avg = (xs: { pct: number }[]) => xs.reduce((sum, x) => sum + x.pct, 0) / xs.length;
    const earlier = avg(graded.slice(0, half));
    const later = avg(graded.slice(half));
    if (later - earlier >= 2) return 'up';
    if (earlier - later >= 2) return 'down';
    return 'neutral';
  };
  
  const getStudentAcademicTags = (studentId: string) => {
    const gpa = getStudentGPA(studentId);
    const attendance = getStudentAttendance(studentId);
    return calculations.generateAcademicTags(
      studentId,
      gpa,
      attendance,
      projects,
      researchPapers,
      patents,
      innovationParticipations
    );
  };
  
  const getStudentProjects = (studentId: string) => 
    calculations.getStudentProjects(studentId, projects);
  
  const getStudentResearchPapers = (studentId: string) => 
    calculations.getStudentResearchPapers(studentId, researchPapers);
  
  const getStudentPatents = (studentId: string) => 
    calculations.getStudentPatents(studentId, patents);

  // Faculty metrics
  const getFacultyAverageRating = (facultyId: string) => 
    calculations.calculateFacultyAverageRating(facultyId, facultyRatings);
  
  const getFacultySubjects = (facultyId: string) => 
    calculations.getFacultySubjects(facultyId, subjectAssignments, subjects);
  
  const getFacultyStudents = (facultyId: string) => 
    calculations.getFacultyStudents(facultyId, subjectAssignments, students);

  // Staff metrics
  const getStaffAveragePerformance = (staffId: string) => 
    calculations.calculateStaffAveragePerformance(staffId, staffPerformanceRecords);

  // Institutional analytics
  const getInstitutionMetrics = () => 
    calculations.calculateInstitutionMetrics(
      students,
      faculty,
      staff,
      attendanceRecords,
      batches,
      streams
    );

  // ==================== WRITE ACTIONS ====================
  // Each function calls the real backend, then updates local state from
  // the server's response (never optimistically) so the UI always
  // reflects what's actually persisted in MongoDB.

  const createStream: DataContextType['createStream'] = async (data) => {
    const res = await adminApi.post<{ data: { stream: Stream } }>('/streams', data);
    const stream = res.data.stream;
    setStreams(prev => [stream, ...prev]);
    return stream;
  };

  const updateStreamRecord: DataContextType['updateStreamRecord'] = async (id, updates) => {
    const res = await adminApi.put<{ data: { stream: Stream } }>(`/streams/${id}`, updates);
    const stream = res.data.stream;
    setStreams(prev => prev.map(s => (s.id === id ? stream : s)));
    return stream;
  };

  const deleteStreamRecord: DataContextType['deleteStreamRecord'] = async (id) => {
    await adminApi.delete(`/streams/${id}`);
    setStreams(prev => prev.filter(s => s.id !== id));
  };

  const createBatch: DataContextType['createBatch'] = async (data) => {
    const res = await adminApi.post<{ data: { batch: Batch } }>('/batches', data);
    const batch = res.data.batch;
    setBatches(prev => [batch, ...prev]);
    return batch;
  };

  const updateBatchRecord: DataContextType['updateBatchRecord'] = async (id, updates) => {
    const res = await adminApi.put<{ data: { batch: Batch } }>(`/batches/${id}`, updates);
    const batch = res.data.batch;
    setBatches(prev => prev.map(b => (b.id === id ? batch : b)));
    return batch;
  };

  const deleteBatchRecord: DataContextType['deleteBatchRecord'] = async (id) => {
    await adminApi.delete(`/batches/${id}`);
    setBatches(prev => prev.filter(b => b.id !== id));
  };

  const createSubject: DataContextType['createSubject'] = async (data) => {
    const res = await adminApi.post<{ data: { subject: Subject } }>('/subjects', data);
    const subject = res.data.subject;
    setSubjects(prev => [subject, ...prev]);
    return subject;
  };

  const updateSubjectRecord: DataContextType['updateSubjectRecord'] = async (id, updates) => {
    const res = await adminApi.put<{ data: { subject: Subject } }>(`/subjects/${id}`, updates);
    const subject = res.data.subject;
    setSubjects(prev => prev.map(s => (s.id === id ? subject : s)));
    return subject;
  };

  const deleteSubjectRecord: DataContextType['deleteSubjectRecord'] = async (id) => {
    await adminApi.delete(`/subjects/${id}`);
    setSubjects(prev => prev.filter(s => s.id !== id));
  };

  const createStudent: DataContextType['createStudent'] = async (data) => {
    const res = await adminApi.post<{ data: { student: Student; credentials?: { email: string; temporaryPassword: string } } }>('/students', data);
    const student = res.data.student;
    setStudents(prev => [student, ...prev]);
    const creds = res.data.credentials;
    if (creds) setIssuedCredentials((prev) => [...prev, { role: 'student', name: student.name, email: creds.email, temporaryPassword: creds.temporaryPassword }]);
    return student;
  };

  const updateStudentRecord: DataContextType['updateStudentRecord'] = async (id, updates) => {
    const res = await adminApi.put<{ data: { student: Student } }>(`/students/${id}`, updates);
    const student = res.data.student;
    setStudents(prev => prev.map(s => (s.id === id ? student : s)));
    return student;
  };

  const deleteStudentRecord: DataContextType['deleteStudentRecord'] = async (id) => {
    await adminApi.delete(`/students/${id}`);
    // The server also removed this student's marks and attendance.
    setStudents(prev => prev.filter(s => s.id !== id));
    setAssessmentMarks(prev => prev.filter(m => m.studentId !== id));
    setAttendanceRecords(prev => prev.filter(r => r.studentId !== id));
  };

  const setStudentRiskFlag: DataContextType['setStudentRiskFlag'] = async (id, flagged) => {
    const res = await adminApi.patch<{ data: { manualRiskFlag: boolean } }>(`/students/${id}/risk-flag`, { flagged });
    setStudents(prev => prev.map(s => (s.id === id ? { ...s, manualRiskFlag: res.data.manualRiskFlag } : s)));
  };

  const createFaculty: DataContextType['createFaculty'] = async (data) => {
    const res = await adminApi.post<{ data: { faculty: Faculty; credentials?: { email: string; temporaryPassword: string } } }>('/faculty', data);
    const facultyMember = res.data.faculty;
    setFaculty(prev => [facultyMember, ...prev]);
    const creds = res.data.credentials;
    if (creds) setIssuedCredentials((prev) => [...prev, { role: 'faculty', name: facultyMember.name, email: creds.email, temporaryPassword: creds.temporaryPassword }]);
    // Subject/batch selections become real assignments on the server.
    if (data.subjectIds?.length && data.batchIds?.length) {
      const assignments = await adminApi.get<{ data: { subjectAssignments: SubjectAssignment[] } }>('/data/subject-assignments');
      setSubjectAssignments(assignments.data.subjectAssignments);
    }
    return facultyMember;
  };

  const updateFacultyRecord: DataContextType['updateFacultyRecord'] = async (id, updates) => {
    const res = await adminApi.put<{ data: { faculty: Faculty } }>(`/faculty/${id}`, updates);
    const facultyMember = res.data.faculty;
    setFaculty(prev => prev.map(f => (f.id === id ? facultyMember : f)));
    return facultyMember;
  };

  const deleteFacultyRecord: DataContextType['deleteFacultyRecord'] = async (id) => {
    await adminApi.delete(`/faculty/${id}`);
    // The server also removed this faculty member's assignments and classes.
    setFaculty(prev => prev.filter(f => f.id !== id));
    setSubjectAssignments(prev => prev.filter(a => a.facultyId !== id));
    setTimetableEntries(prev => prev.filter(e => e.facultyId !== id));
  };

  const createSubjectAssignment: DataContextType['createSubjectAssignment'] = async (data) => {
    const res = await adminApi.post<{ data: { assignment: SubjectAssignment } }>('/subject-assignments', data);
    const assignment = res.data.assignment;
    setSubjectAssignments(prev => [assignment, ...prev]);
    return assignment;
  };

  const deleteSubjectAssignmentRecord: DataContextType['deleteSubjectAssignmentRecord'] = async (id) => {
    await adminApi.delete(`/subject-assignments/${id}`);
    setSubjectAssignments(prev => prev.filter(a => a.id !== id));
  };

  const createStaff: DataContextType['createStaff'] = async (data) => {
    const res = await adminApi.post<{ data: { staff: Staff } }>('/staff', data);
    const staffMember = res.data.staff;
    setStaff(prev => [staffMember, ...prev]);
    return staffMember;
  };

  const updateStaffRecord: DataContextType['updateStaffRecord'] = async (id, updates) => {
    const res = await adminApi.put<{ data: { staff: Staff } }>(`/staff/${id}`, updates);
    const staffMember = res.data.staff;
    setStaff(prev => prev.map(s => (s.id === id ? staffMember : s)));
    return staffMember;
  };

  const deleteStaffRecord: DataContextType['deleteStaffRecord'] = async (id) => {
    await adminApi.delete(`/staff/${id}`);
    setStaff(prev => prev.filter(s => s.id !== id));
  };

  const value: DataContextType = {
    isLoading,
    error,
    issuedCredentials,
    clearIssuedCredentials,

    // Core entities
    institution,
    streams,
    batches,
    subjects,
    students,
    faculty,
    staff,
    subjectAssignments,
    recentActivity,
    attendanceRecords,
    assessments,
    assessmentMarks,
    projects,
    researchPapers,
    patents,
    innovationParticipations,
    facultyRatings,
    staffPerformanceRecords,
    timeSlots,
    timetableEntries,
    content,
    refetch: loadAll,
    createContent,
    updateContent,
    deleteContent,
    uploadContentFile,

    // Lookups
    getStreamById,
    getBatchById,
    getSubjectById,
    getStudentById,
    getFacultyById,
    getStaffById,
    getTimeSlotById,

    // Relationships
    getBatchesByStream,
    getSubjectsByStream,
    getSubjectsByBatch,
    getStudentsByBatch,
    getStudentsByStream,
    getFacultyByStream,

    // Timetable queries
    getTimetableByBatch,
    createTimeSlot,
    createTimetableEntry,
    deleteTimetableEntry,
    getTimetableByDay,
    getTimeSlotsByBatch,

    // Student metrics
    getStudentAttendance,
    getStudentGPA,
    getStudentPercentage,
    getStudentRiskLevel,
    getStudentTrend,
    getStudentAcademicTags,
    getStudentProjects,
    getStudentResearchPapers,
    getStudentPatents,

    // Faculty metrics
    getFacultyAverageRating,
    getFacultySubjects,
    getFacultyStudents,

    // Staff metrics
    getStaffAveragePerformance,

    // Institutional
    getInstitutionMetrics,

    // Write actions
    createStream,
    updateStreamRecord,
    deleteStreamRecord,
    createBatch,
    updateBatchRecord,
    deleteBatchRecord,
    createSubject,
    updateSubjectRecord,
    deleteSubjectRecord,
    createStudent,
    updateStudentRecord,
    deleteStudentRecord,
    setStudentRiskFlag,
    createFaculty,
    updateFacultyRecord,
    deleteFacultyRecord,
    createSubjectAssignment,
    deleteSubjectAssignmentRecord,
    createStaff,
    updateStaffRecord,
    deleteStaffRecord,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
}