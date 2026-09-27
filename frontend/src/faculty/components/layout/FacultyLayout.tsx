import { useState } from 'react';
import { LayoutDashboard, BookOpen, ClipboardCheck, CalendarCheck, BarChart3, MessageSquare, Sparkles, LogOut, Bell, Menu, X, KeyRound } from 'lucide-react';
import { FACULTY_NAV_ITEMS, FACULTY_PAGE_KEYS, type FacultyPageKey } from '../../types/navigation';
import { useSession } from '../../../auth/SessionContext';
import { ChangePasswordDialog } from '../../../auth/ChangePasswordDialog';
import { useFacultyData } from '../../contexts/FacultyDataContext';

const ICONS: Record<FacultyPageKey, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  subjects: BookOpen,
  assessments: ClipboardCheck,
  attendance: CalendarCheck,
  reports: BarChart3,
  communication: MessageSquare,
  'ai-assistant': Sparkles,
};

interface FacultyLayoutProps {
  activePage: FacultyPageKey;
  onNavigate: (page: FacultyPageKey) => void;
  children: React.ReactNode;
}

export function FacultyLayout({ activePage, onNavigate, children }: FacultyLayoutProps) {
  const { session, logout } = useSession();
  const { notifications, unreadNotificationCount, markNotificationRead, markAllNotificationsRead } = useFacultyData();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);

  // Notification links the server writes for faculty are page keys
  // ("subjects", "communication", "reports", ...).
  const openNotification = (n: { id: string; readAt: string | null; link?: string | null }) => {
    if (!n.readAt) markNotificationRead(n.id);
    if (n.link && (FACULTY_PAGE_KEYS as readonly string[]).includes(n.link)) {
      setShowNotifications(false);
      onNavigate(n.link as FacultyPageKey);
    }
  };

  return (
    <div className="h-screen w-screen flex bg-[#f5f6f8] overflow-hidden">
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/30 z-30 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-[240px] bg-white border-r border-[#d1d5db] flex flex-col transition-transform lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 flex items-center gap-2 px-4 border-b border-[#e5e7eb]">
          <div className="w-8 h-8 bg-[#111827] text-white flex items-center justify-center text-sm font-bold flex-shrink-0">
            T
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-[#111827] truncate">Towsoth Edu</div>
            <div className="text-[10px] text-[#6b7280] truncate">{session.institutionName || 'Faculty Panel'}</div>
          </div>
          <button onClick={() => setMobileOpen(false)} className="ml-auto lg:hidden p-1">
            <X className="w-4 h-4 text-[#6b7280]" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3">
          {FACULTY_NAV_ITEMS.map((item) => {
            const Icon = ICONS[item.key];
            const isActive = activePage === item.key;
            return (
              <button
                key={item.key}
                onClick={() => {
                  onNavigate(item.key);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-[13px] transition-colors ${
                  isActive
                    ? 'bg-[#eff6ff] text-[#1d4ed8] border-r-2 border-[#1d4ed8]'
                    : 'text-[#374151] hover:bg-[#f9fafb]'
                }`}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#e5e7eb] space-y-1">
          <button
            onClick={() => { setShowChangePassword(true); setMobileOpen(false); }}
            className="w-full flex items-center gap-2 px-3 py-2 text-[13px] text-[#374151] hover:bg-[#f9fafb] transition-colors"
          >
            <KeyRound className="w-4 h-4" />
            Change password
          </button>
          <button
            onClick={logout}
            className="w-full flex items-center gap-2 px-3 py-2 text-[13px] text-[#dc2626] hover:bg-[#fef2f2] transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-[#d1d5db] flex items-center justify-between px-4 lg:px-6 flex-shrink-0">
          <button onClick={() => setMobileOpen(true)} className="lg:hidden p-2" aria-label="Open menu">
            <Menu className="w-5 h-5 text-[#374151]" />
          </button>

          <div className="ml-auto flex items-center gap-4">
            <div className="relative">
              <button
                onClick={() => setShowNotifications((v) => !v)}
                aria-label="Notifications"
                className="relative p-2 hover:bg-[#f3f4f6] rounded transition-colors"
              >
                <Bell className="w-5 h-5 text-[#374151]" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#dc2626] text-white text-[9px] rounded-full flex items-center justify-center">
                    {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-[#d1d5db] shadow-lg z-50 max-h-96 overflow-y-auto">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#e5e7eb]">
                    <span className="text-[13px] font-semibold text-[#111827]">Notifications</span>
                    {unreadNotificationCount > 0 && (
                      <button
                        onClick={() => markAllNotificationsRead()}
                        className="text-[11px] text-[#1d4ed8] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="px-4 py-6 text-[12px] text-[#9ca3af] text-center">No notifications yet.</p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => openNotification(n)}
                        className={`w-full text-left px-4 py-3 border-b border-[#f3f4f6] hover:bg-[#f9fafb] transition-colors ${
                          !n.readAt ? 'bg-[#eff6ff]' : ''
                        }`}
                      >
                        <div className="text-[12px] font-medium text-[#111827]">{n.title}</div>
                        {n.body && <div className="text-[11px] text-[#6b7280] mt-0.5">{n.body}</div>}
                        <div className="text-[10px] text-[#9ca3af] mt-1">
                          {new Date(n.createdAt).toLocaleString()}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-[#111827] text-white flex items-center justify-center text-[11px] font-semibold">
                {session.name.split(' ').map((p) => p.charAt(0)).join('').slice(0, 2).toUpperCase()}
              </div>
              <div className="hidden sm:block">
                <div className="text-[13px] font-medium text-[#111827]">{session.name}</div>
                <div className="text-[10px] text-[#6b7280]">Faculty</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
      <ChangePasswordDialog open={showChangePassword} onClose={() => setShowChangePassword(false)} />
    </div>
  );
}
