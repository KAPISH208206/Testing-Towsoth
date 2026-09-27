import type { RoutePath } from '../shared/config/routes';
import type { InstitutionTemplate } from '../../services/institutionProfile';

type NavigationItem = {
  icon: 'LayoutGrid' | 'BarChart3' | 'Trophy' | 'Brain' | 'BookOpen' | 'ClipboardCheck' | 'Target' | 'Globe2' | 'Settings' | 'MessageSquare';
  label: string;
  id: RoutePath;
  essential: boolean;
  /** Shown only when the institution's template has this feature on. */
  feature?: keyof InstitutionTemplate['features'];
};

type NavigationConfig = {
  student: NavigationItem[];
};

export const navigationConfig: NavigationConfig = {
  student: [
    { icon: 'LayoutGrid', label: 'Dashboard', id: 'dashboard', essential: true },
    { icon: 'BarChart3', label: 'Analytics', id: 'analytics', essential: true },
    { icon: 'Trophy', label: 'Leaderboard', id: 'leaderboard', essential: false, feature: 'leaderboard' },
    { icon: 'Brain', label: 'Learning Hub', id: 'learning-hub', essential: true },
    { icon: 'BookOpen', label: 'My Subjects', id: 'my-subjects', essential: true },
    { icon: 'ClipboardCheck', label: 'Tests & Results', id: 'tests-guidelines', essential: true },
    { icon: 'Target', label: 'Plan My Journey', id: 'plan-journey', essential: true },
    { icon: 'MessageSquare', label: 'Messages', id: 'messages', essential: false },
    { icon: 'Globe2', label: 'Towsoth Global', id: 'towsoth-global', essential: false },
    { icon: 'Settings', label: 'Settings', id: 'settings', essential: true },
  ],
};

/** The student menu for this institution: its features and its words. */
export function studentNavigation(template: InstitutionTemplate): NavigationItem[] {
  return navigationConfig.student
    .filter((item) => !item.feature || template.features[item.feature])
    .map((item) => (item.id === 'my-subjects' ? { ...item, label: `My ${template.terms.subjects}` } : item));
}
