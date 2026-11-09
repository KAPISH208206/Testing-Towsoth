import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './apiClient';
import type { GradingScale, GradingScaleId } from './grading';

// The institution's template (its words, academic structure and which
// student features apply) and academic policy (grading scale, pass mark,
// minimum attendance, rankings) — loaded once per session from
// GET /api/institution/profile. The server decides both; nothing here
// hard-codes a kind of institution.

export type TemplateId = 'college' | 'school' | 'coaching' | 'training' | 'general';
export type AssessmentTypeKey = 'Quiz' | 'Assignment' | 'Midterm' | 'Final' | 'Project';

export interface TemplateTerms {
  program: string; programs: string;
  programType: string;
  batch: string; batches: string;
  section: string;
  subject: string; subjects: string;
  faculty: string; facultyPlural: string;
  student: string; students: string;
  rollNo: string;
  term: string; terms: string;
  session: string;
  credits: string;
}

export interface InstitutionTemplate {
  id: TemplateId;
  name: string;
  description: string;
  terms: TemplateTerms;
  structure: {
    programTypes: string[];
    defaultProgramType: string;
    durationUnit: 'years' | 'months';
    defaultDuration: number;
    maxDuration: number;
    /** 0 = subjects aren't split into terms (no semester field). */
    termsPerYear: number;
    usesCredits: boolean;
    defaultCredits: number;
    subjectTypes: string[];
  };
  assessmentTypes: Record<AssessmentTypeKey, string>;
  features: { previousPapers: boolean; careerPlanner: boolean; entranceExamPrep: boolean; leaderboard: boolean };
  labels: { previousPapers: string; careerPlanner: string; results: string };
  careerCatalog: 'college' | 'school' | 'entrance' | 'skills';
}

export interface AcademicPolicy {
  gradingScale: GradingScaleId;
  passPercentage: number;
  attendanceMinimum: number;
  showRankings: boolean;
  scale: GradingScale;
}

export interface InstitutionProfile {
  institutionType: string;
  template: InstitutionTemplate;
  academicPolicy: AcademicPolicy;
  /** Every grading scale the institution may switch to (server-provided). */
  gradingScales?: GradingScale[];
}

// Neutral wording shown only until the real profile arrives (or if it
// can't be loaded) — the same as the server's "general" template.
export const FALLBACK_PROFILE: InstitutionProfile = {
  institutionType: 'Other',
  template: {
    id: 'general',
    name: 'General',
    description: '',
    terms: {
      program: 'Programme', programs: 'Programmes', programType: 'Programme type',
      batch: 'Batch', batches: 'Batches', section: 'Section',
      subject: 'Subject', subjects: 'Subjects',
      faculty: 'Faculty', facultyPlural: 'Faculty',
      student: 'Student', students: 'Students',
      rollNo: 'Roll No.', term: 'Term', terms: 'Terms', session: 'Academic session', credits: 'Weight',
    },
    structure: {
      programTypes: ['Certificate', 'Diploma', 'UG', 'PG', 'Other'], defaultProgramType: 'Certificate',
      durationUnit: 'years', defaultDuration: 1, maxDuration: 7, termsPerYear: 0,
      usesCredits: false, defaultCredits: 1, subjectTypes: ['Core', 'Elective', 'Lab'],
    },
    assessmentTypes: { Quiz: 'Quiz', Assignment: 'Assignment', Midterm: 'Mid-term exam', Final: 'Final exam', Project: 'Project' },
    features: { previousPapers: true, careerPlanner: true, entranceExamPrep: false, leaderboard: false },
    labels: { previousPapers: 'Past Papers', careerPlanner: 'Career Pathways', results: 'Results & Attendance' },
    careerCatalog: 'skills',
  },
  academicPolicy: {
    gradingScale: 'percentage',
    passPercentage: 40,
    attendanceMinimum: 75,
    showRankings: false,
    scale: {
      id: 'percentage', name: 'Percentage with grades', short: 'Overall %', termShort: 'Term %', maxPoints: 100, usesPoints: false,
      bands: [
        { min: 90, grade: 'A+', points: null, label: 'Outstanding' },
        { min: 80, grade: 'A', points: null, label: 'Excellent' },
        { min: 70, grade: 'B', points: null, label: 'Very good' },
        { min: 60, grade: 'C', points: null, label: 'Good' },
        { min: 50, grade: 'D', points: null, label: 'Satisfactory' },
        { min: 40, grade: 'E', points: null, label: 'Pass' },
        { min: 0, grade: 'F', points: null, label: 'Fail' },
      ],
    },
  },
};

const cacheKey = (userId: string) => `towsoth_institution_profile_${userId}`;

const readCache = (userId: string | null): InstitutionProfile | null => {
  if (!userId) return null;
  try {
    const raw = sessionStorage.getItem(cacheKey(userId));
    const parsed = raw ? (JSON.parse(raw) as InstitutionProfile) : null;
    return parsed?.template?.terms && parsed?.academicPolicy?.scale ? parsed : null;
  } catch {
    return null;
  }
};

const writeCache = (userId: string | null, profile: InstitutionProfile) => {
  if (!userId) return;
  try {
    sessionStorage.setItem(cacheKey(userId), JSON.stringify(profile));
  } catch {
    // Storage full or blocked — the profile just reloads next time.
  }
};

interface InstitutionProfileContextValue {
  profile: InstitutionProfile;
  /** True once the server's profile (not the fallback) is in use. */
  loaded: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  /** Replace the profile after a change the server returned (e.g. a policy update). */
  setProfile: (profile: InstitutionProfile) => void;
}

const InstitutionProfileContext = createContext<InstitutionProfileContextValue | null>(null);

export function InstitutionProfileProvider({ userId, enabled = true, children }: { userId: string | null; enabled?: boolean; children: ReactNode }) {
  const [profile, setProfileState] = useState<InstitutionProfile | null>(() => readCache(userId));
  const [error, setError] = useState<string | null>(null);

  const setProfile = useCallback((next: InstitutionProfile) => {
    setProfileState(next);
    writeCache(userId, next);
  }, [userId]);

  const refresh = useCallback(async () => {
    try {
      const res = await api.get<{ data: InstitutionProfile }>('/institution/profile');
      setProfile(res.data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load your institution's settings.");
    }
  }, [setProfile]);

  useEffect(() => {
    if (!enabled || !userId) return;
    setProfileState(readCache(userId));
    // Always revalidate: the Super Admin may have changed the institution's
    // type, or its admin the academic policy, since this was cached.
    void refresh();
  }, [enabled, userId, refresh]);

  const value = useMemo<InstitutionProfileContextValue>(() => ({
    profile: profile ?? FALLBACK_PROFILE,
    loaded: !!profile,
    error,
    refresh,
    setProfile,
  }), [profile, error, refresh, setProfile]);

  return <InstitutionProfileContext.Provider value={value}>{children}</InstitutionProfileContext.Provider>;
}

/** The signed-in user's institution template and academic policy. */
export function useInstitutionProfile(): InstitutionProfileContextValue {
  const ctx = useContext(InstitutionProfileContext);
  if (!ctx) {
    // Outside the provider (tests, public pages): the neutral fallback.
    return { profile: FALLBACK_PROFILE, loaded: false, error: null, refresh: async () => {}, setProfile: () => {} };
  }
  return ctx;
}

/** Shorthand for the institution's words ("Programme", "Semester", …). */
export function useTerms(): TemplateTerms {
  return useInstitutionProfile().profile.template.terms;
}

/** Display name for a stored assessment type ("Midterm" → "Mid-semester exam"). */
export function assessmentTypeLabel(template: InstitutionTemplate, type: string): string {
  return template.assessmentTypes[type as AssessmentTypeKey] ?? type;
}
