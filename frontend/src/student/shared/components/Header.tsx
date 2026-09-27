import { Search, Bell, LogOut, Settings as SettingsIcon, Eye, Unlock, Menu, KeyRound } from 'lucide-react';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChangePasswordDialog } from '../../../auth/ChangePasswordDialog';
import { ProgressUnlocks } from '@/features/dashboard/components';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { useSession } from '../../../auth/SessionContext';
import { api } from '../../services/apiClient';
import type { RoutePath } from '../config/routes';
import { useInstitutionProfile, type InstitutionTemplate } from '../../../services/institutionProfile';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}
interface ApiResponse<T> { success: boolean; data: T; }

// Notification `link` values the server writes → student pages.
const NOTIFICATION_PATHS: Record<string, string> = {
  results: 'tests-guidelines/class-results',
  tests: 'tests-guidelines/results',
  communication: 'messages',
  subjects: 'my-subjects',
};

type SearchDestination = { label: string; keywords: string; path: string; feature?: keyof InstitutionTemplate['features'] };

// Pages and workspace sections the header search can jump to.
const SEARCH_DESTINATIONS: SearchDestination[] = [
  { label: 'Dashboard', keywords: 'home overview today', path: 'dashboard' },
  { label: 'My Subjects', keywords: 'syllabus topics chapters courses', path: 'my-subjects' },
  { label: 'Learning Hub', keywords: 'resources videos notes material', path: 'learning-hub' },
  { label: 'Revision Plan', keywords: 'revise spaced repetition', path: 'revision-plan' },
  { label: 'Upcoming Tests', keywords: 'exam schedule tests', path: 'tests-guidelines/upcoming' },
  { label: 'Previous Papers', keywords: 'previous year questions papers pyq past sample', path: 'tests-guidelines/pyq', feature: 'previousPapers' },
  { label: 'Recent Results', keywords: 'test scores results', path: 'tests-guidelines/results' },
  { label: 'Grades & Attendance', keywords: 'marks grades cgpa gpa sgpa semester credits assessments attendance feedback faculty results', path: 'tests-guidelines/class-results' },
  { label: 'Mistake Analysis', keywords: 'mistakes errors weak', path: 'tests-guidelines/mistakes' },
  { label: 'Fix Plans', keywords: 'improve weak concepts plan', path: 'tests-guidelines/fix-plans' },
  { label: 'Performance Analytics', keywords: 'tests analytics performance', path: 'tests-guidelines/analytics' },
  { label: 'Daily Tasks', keywords: 'planner tasks todo points', path: 'plan-journey/tasks' },
  { label: 'Goals & Targets', keywords: 'goals target rank cgpa grade', path: 'plan-journey/goals' },
  { label: 'Career Plan', keywords: 'career college jobs placement higher studies', path: 'plan-journey/career', feature: 'careerPlanner' },
  { label: 'Progress Tracking', keywords: 'progress study time', path: 'plan-journey/progress' },
  { label: 'Analytics', keywords: 'charts statistics weekly', path: 'analytics' },
  { label: 'Leaderboard', keywords: 'rank ranking', path: 'leaderboard', feature: 'leaderboard' },
  { label: 'Challenges', keywords: 'challenge global', path: 'towsoth-global/challenges' },
  { label: 'Peer Insights', keywords: 'peers batch compare', path: 'towsoth-global/peer-insights' },
  { label: 'Messages', keywords: 'chat inbox faculty message', path: 'messages' },
  { label: 'Settings', keywords: 'preferences profile focus mode', path: 'settings' },
];

interface HeaderProps {
  onNavigate?: (page: RoutePath) => void;
  onMenuToggle?: () => void;
}

export function Header({ onNavigate, onMenuToggle }: HeaderProps) {
  const { session, logout } = useSession();
  const navigate = useNavigate();
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showUnlocks, setShowUnlocks] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const unlocksRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await api.get<ApiResponse<{ notifications: NotificationItem[]; unreadCount: number }>>('/notifications');
      setNotifications(res.data.notifications);
      setUnreadCount(res.data.unreadCount);
    } catch {
      // Leave the bell as it was rather than blocking the header on a
      // transient network error.
    }
  }, []);

  // Load on mount and every 2 minutes while the tab is visible.
  useEffect(() => {
    void loadNotifications();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadNotifications();
    }, 120_000);
    return () => window.clearInterval(timer);
  }, [loadNotifications]);

  const markNotificationRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)));
    setUnreadCount((prev) => Math.max(0, prev - 1));
    try {
      await api.put(`/notifications/${id}/read`, {});
    } catch {
      // Non-critical — the read state will simply re-sync on next page load.
    }
  };

  const openNotification = (n: NotificationItem) => {
    if (!n.readAt) void markNotificationRead(n.id);
    const path = n.link ? NOTIFICATION_PATHS[n.link] : undefined;
    if (path) {
      setShowNotifications(false);
      navigate(`/student/${path}`);
    }
  };

  const markAllNotificationsRead = async () => {
    const now = new Date().toISOString();
    setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || now })));
    setUnreadCount(0);
    try {
      await api.put('/notifications/read-all', {});
    } catch {
      // Non-critical — the read state will simply re-sync on next page load.
    }
  };

  const initials = session.name
    ? session.name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()
    : '?';

  // Close profile menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setShowProfileMenu(false);
      }
    };

    if (showProfileMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showProfileMenu]);

  // Close unlocks panel when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (unlocksRef.current && !unlocksRef.current.contains(event.target as Node)) {
        setShowUnlocks(false);
      }
    };

    if (showUnlocks) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showUnlocks]);

  // Close notifications dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };

    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showNotifications]);

  // Close search results when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) setSearchOpen(false);
    };
    if (searchOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [searchOpen]);

  // Only what this institution uses, in its own words.
  const { template } = useInstitutionProfile().profile;
  const destinations = SEARCH_DESTINATIONS
    .filter((d) => !d.feature || template.features[d.feature])
    .map((d) => {
      if (d.path === 'tests-guidelines/pyq') return { ...d, label: template.labels.previousPapers };
      if (d.path === 'tests-guidelines/class-results') return { ...d, label: template.labels.results };
      if (d.path === 'plan-journey/career') return { ...d, label: template.labels.careerPlanner };
      if (d.path === 'my-subjects') return { ...d, label: `My ${template.terms.subjects}` };
      return d;
    });
  const query = searchQuery.trim().toLowerCase();
  const searchResults = query
    ? destinations.filter((d) => `${d.label} ${d.keywords}`.toLowerCase().includes(query)).slice(0, 8)
    : [];

  const goTo = (path: string) => {
    setSearchQuery('');
    setSearchOpen(false);
    navigate(`/student/${path}`);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchResults[0]) goTo(searchResults[0].path);
  };

  return (
    <header className="bg-white border-b border-slate-200 h-[64px] fixed top-0 left-0 right-0 z-50">
      <div className="flex items-center justify-between h-full px-3 md:px-6">
        {/* Left: Menu Toggle (Mobile) + Logo */}
        <div className="flex items-center gap-3 md:gap-4 flex-1 md:w-[200px]">
          {/* Mobile Menu Toggle */}
          <button
            onClick={onMenuToggle}
            className="lg:hidden p-2 hover:bg-slate-50 transition-colors"
            title="Toggle Menu"
          >
            <Menu className="w-5 h-5 text-slate-600" />
          </button>

          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-slate-800 flex items-center justify-center">
              <span className="text-white font-bold text-sm">T</span>
            </div>
            <div className="hidden sm:block">
              <div className="text-slate-900 font-semibold text-sm leading-tight">Towsoth Edu</div>
              <div className="text-[10px] text-slate-500 leading-tight truncate max-w-[180px]">{session.institutionName || 'Student portal'}</div>
            </div>
          </div>
        </div>

        {/* Center: Search - Hidden on mobile */}
        <div className="hidden md:flex flex-1 max-w-[500px] mx-6">
          <div ref={searchRef} className="relative w-full">
            <form onSubmit={handleSearch} role="search" className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setSearchOpen(true); }}
                onFocus={() => setSearchOpen(true)}
                onKeyDown={(e) => { if (e.key === 'Escape') setSearchOpen(false); }}
                placeholder="Go to tests, results, planner, messages..."
                aria-label="Search pages"
                className="w-full pl-9 pr-4 py-2 bg-slate-50 text-slate-900 text-sm placeholder-slate-400 border border-slate-200 focus:outline-none focus:border-blue-400 focus:bg-white transition-colors"
              />
            </form>
            {searchOpen && query && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 shadow-lg z-50">
                {searchResults.length === 0 ? (
                  <p className="px-4 py-3 text-[12px] text-slate-500">No page matches "{searchQuery.trim()}".</p>
                ) : (
                  searchResults.map((d) => (
                    <button
                      key={d.path}
                      onClick={() => goTo(d.path)}
                      className="w-full text-left px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 border-b border-slate-50 last:border-b-0"
                    >
                      {d.label}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Status + Profile */}
        <div className="flex items-center gap-2 md:gap-5">
          {/* Theme Switcher */}
          <div className="hidden sm:block">
            <ThemeSwitcher />
          </div>

          {/* Notifications */}
          <div className="relative" ref={notificationsRef}>
            <button
              onClick={() => {
                if (!showNotifications) void loadNotifications();
                setShowNotifications((v) => !v);
              }}
              className="relative p-2 hover:bg-slate-50 transition-colors"
              title="Notifications"
            >
              <Bell className="w-5 h-5 text-slate-600" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 bg-red-600 rounded-full"></span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-slate-200 shadow-lg z-50 max-h-96 overflow-y-auto">
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                  <span className="text-sm font-semibold text-slate-900">Notifications</span>
                  {unreadCount > 0 && (
                    <button onClick={markAllNotificationsRead} className="text-[11px] text-blue-600 hover:underline">
                      Mark all read
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="px-4 py-6 text-[12px] text-slate-400 text-center">No notifications yet.</p>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => openNotification(n)}
                      className={`w-full text-left px-4 py-3 border-b border-slate-50 hover:bg-slate-50 transition-colors ${
                        !n.readAt ? 'bg-blue-50' : ''
                      }`}
                    >
                      <div className="text-[12px] font-medium text-slate-900">{n.title}</div>
                      {n.body && <div className="text-[11px] text-slate-500 mt-0.5">{n.body}</div>}
                      <div className="text-[10px] text-slate-400 mt-1">
                        {new Date(n.createdAt).toLocaleString()}
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Profile - Simplified on mobile */}
          <div className="relative" ref={profileMenuRef}>
            <button 
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-2.5 pl-2 md:pl-4 md:border-l border-slate-200 hover:bg-slate-50 px-2 py-1 transition-colors"
            >
              <div className="text-right hidden md:block">
                <div className="text-sm font-semibold text-slate-900">{session.name}</div>
                <div className="text-[10px] text-slate-500">{template.terms.student}</div>
              </div>
              <div className="w-9 h-9 bg-slate-800 flex items-center justify-center text-white text-xs font-semibold">
                {initials}
              </div>
            </button>

            {/* Profile Dropdown Menu */}
            {showProfileMenu && (
              <div className="absolute right-0 top-full mt-2 w-48 bg-white border border-slate-200 shadow-lg z-50">
                <button
                  onClick={() => {
                    onNavigate?.('settings');
                    setShowProfileMenu(false);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <SettingsIcon className="w-4 h-4" />
                  <span>Preferences</span>
                </button>
                <button
                  onClick={() => {
                    onNavigate?.('settings');
                    setShowProfileMenu(false);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm text-slate-700 hover:bg-slate-50 transition-colors border-t border-slate-100"
                >
                  <Eye className="w-4 h-4" />
                  <span>Focus Mode</span>
                </button>
                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    setShowChangePassword(true);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm text-slate-700 hover:bg-slate-50 transition-colors border-t border-slate-100"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>Change password</span>
                </button>
                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    logout();
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm text-red-600 hover:bg-red-50 transition-colors border-t border-slate-100"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>

          {/* Progress Unlocks - Hidden on small mobile */}
          <div className="relative hidden sm:block" ref={unlocksRef}>
            <button
              onClick={() => setShowUnlocks(!showUnlocks)}
              className="p-2 hover:bg-slate-50 transition-colors"
              title="My Progress Unlocks"
            >
              <Unlock className="w-5 h-5 text-slate-600" />
            </button>

            {/* Unlocks Panel */}
            {showUnlocks && (
              <ProgressUnlocks onClose={() => setShowUnlocks(false)} />
            )}
          </div>
        </div>
      </div>
      <ChangePasswordDialog open={showChangePassword} onClose={() => setShowChangePassword(false)} />
    </header>
  );
}