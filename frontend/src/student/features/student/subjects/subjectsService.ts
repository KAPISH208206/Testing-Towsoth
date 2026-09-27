import type { MySubjectsLearningTab } from './types';

// Fixed navigation tabs of the My Subjects workspace. These are UI labels,
// not student data — every data function lives in services/subjectService.ts
// and reads from the backend.
const MY_SUBJECTS_LEARNING_TABS: MySubjectsLearningTab[] = [
  { id: 'learn', label: 'Learn', icon: 'BookOpen' },
  { id: 'practice', label: 'Practice', icon: 'Play' },
  { id: 'revise', label: 'Revise', icon: 'RefreshCw' },
  { id: 'test', label: 'Test', icon: 'ClipboardCheck' },
  { id: 'weak-topics', label: 'Weak Topics', icon: 'TrendingDown' },
  { id: 'analytics', label: 'Learning Analytics', icon: 'BarChart3' },
  { id: 'notes', label: 'Notes & Resources', icon: 'FileText' },
];

export function getMySubjectsLearningTabs(): MySubjectsLearningTab[] {
  return MY_SUBJECTS_LEARNING_TABS.map((item) => ({ ...item }));
}
