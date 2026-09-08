export const FACULTY_PAGE_KEYS = [
  'dashboard',
  'subjects',
  'assessments',
  'attendance',
  'reports',
  'communication',
  'ai-assistant',
] as const;

export type FacultyPageKey = (typeof FACULTY_PAGE_KEYS)[number];

export interface FacultyNavItem {
  key: FacultyPageKey;
  label: string;
}

export const FACULTY_NAV_ITEMS: FacultyNavItem[] = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'subjects', label: 'My Subjects' },
  { key: 'assessments', label: 'Assessments & Grading' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'reports', label: 'Reports' },
  { key: 'communication', label: 'Communication' },
  { key: 'ai-assistant', label: 'AI Assistant' },
];
