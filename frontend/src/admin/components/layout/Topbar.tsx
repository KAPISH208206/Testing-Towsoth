import { Bell, ChevronDown, KeyRound, LogOut, Menu, Settings } from 'lucide-react';
import { useEffect, useState } from 'react';
import { InstitutionLogo } from '../branding/InstitutionLogo';
import { CommandPalette } from '../navigation/CommandPalette';
import { useSession } from '../../../auth/SessionContext';
import { ChangePasswordDialog } from '../../../auth/ChangePasswordDialog';
import { api } from '../../services/apiClient';
import { useData } from '../../contexts/DataContext';
import { useEscapeKey } from '../../hooks/useEscapeKey';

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

interface TopbarProps {
  onNavigate: (page: string) => void;
  onToggleMobileSidebar: () => void;
}

export function Topbar({ onNavigate, onToggleMobileSidebar }: TopbarProps) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  useEscapeKey(profileOpen || notificationOpen, () => { setProfileOpen(false); setNotificationOpen(false); });
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const { session, logout } = useSession();
  const { institution } = useData();
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const initials = session.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || 'A';
  const roleLabel = session.role === 'super_admin' ? 'Super Admin' : session.institutionName ? `${session.institutionName} Admin` : 'Institution Admin';

  useEffect(() => {
    let cancelled = false;
    api.get<ApiResponse<{ notifications: NotificationItem[]; unreadCount: number }>>('/notifications')
      .then((res) => {
        if (cancelled) return;
        setNotifications(res.data.notifications);
        setUnreadCount(res.data.unreadCount);
      })
      .catch(() => {
        // Leave the bell showing zero rather than blocking the topbar on a
        // transient network error.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const markNotificationRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)));
    setUnreadCount((prev) => Math.max(0, prev - 1));
    try {
      await api.put(`/notifications/${id}/read`, {});
    } catch {
      // Non-critical — read state simply re-syncs on next load.
    }
  };

  const markAllNotificationsRead = async () => {
    const now = new Date().toISOString();
    setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || now })));
    setUnreadCount(0);
    try {
      await api.put('/notifications/read-all', {});
    } catch {
      // Non-critical — read state simply re-syncs on next load.
    }
  };

  return (
    <header className="h-16 bg-white border-b border-[#e5e7eb] flex items-center justify-between px-4 lg:px-6 shrink-0 relative">
      <div className="absolute bottom-0 left-0 right-0 h-0.5" style={{ backgroundColor: 'var(--brand-primary)' }} />

      <div className="flex items-center gap-3 lg:gap-6">
        <button
          type="button"
          onClick={onToggleMobileSidebar}
          className="p-2 -m-2 hover:bg-[#f9fafb] transition-colors lg:hidden"
          aria-label="Open sidebar"
        >
          <Menu className="w-5 h-5 text-[#6b7280]" />
        </button>

        <InstitutionLogo
          size="medium"
          showName={true}
          clickable={true}
          onClick={() => onNavigate('dashboard')}
          variant="header"
        />

        <div className="h-5 w-px bg-[#e5e7eb] hidden md:block" />

        {institution.academicSession && (
          <div className="items-center gap-2 hidden md:flex">
            <span className="text-[11px] text-[#9ca3af]">Academic Session</span>
            <span className="text-[12px] text-[#374151] px-2 py-0.5 bg-[#f9fafb] border border-[#e5e7eb]">{institution.academicSession}</span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-4 lg:gap-6">
        <CommandPalette onNavigate={onNavigate} />

        <div className="relative">
          <button
            type="button"
            onClick={() => setNotificationOpen((prev) => !prev)}
            className="p-2 -m-2 hover:bg-[#f9fafb] transition-colors relative group"
            aria-label="Notifications"
          >
            <Bell className="w-5 h-5 text-[#6b7280] group-hover:text-[#374151] transition-colors" />
            {unreadCount > 0 && (
              <span className="absolute top-0 right-0 w-2 h-2 bg-[#dc2626] rounded-full border border-white" />
            )}
          </button>

          {notificationOpen ? (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setNotificationOpen(false)} />
              <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-[#e5e7eb] shadow-lg z-50">
                <div className="px-4 py-3 border-b border-[#e5e7eb] flex items-center justify-between">
                  <h3 className="text-[13px] text-[#111827]">Notifications</h3>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] text-[#1d4ed8] hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-96 overflow-auto">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-6 text-[12px] text-[#9ca3af] text-center">No notifications yet.</p>
                  ) : (
                    notifications.map((notification) => (
                      <button
                        key={notification.id}
                        type="button"
                        onClick={() => !notification.readAt && markNotificationRead(notification.id)}
                        className={`w-full px-4 py-3 border-b border-[#f3f4f6] hover:bg-[#f9fafb] text-left transition-colors ${
                          !notification.readAt ? 'bg-[#eff6ff]' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1">
                            <span className="text-[10px] text-[#9ca3af] uppercase tracking-wider">{notification.type}</span>
                            <p className="text-[13px] text-[#111827] mt-0.5">{notification.title}</p>
                            {notification.body && <p className="text-[11px] text-[#6b7280] mt-0.5">{notification.body}</p>}
                          </div>
                          <span className="text-[11px] text-[#9ca3af] whitespace-nowrap">
                            {new Date(notification.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : null}
        </div>

        <div className="h-5 w-px bg-[#e5e7eb]" />

        <div className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            className="flex items-center gap-2.5 py-1 px-2 -mx-2 hover:bg-[#f9fafb] transition-colors group"
          >
            <div className="w-8 h-8 rounded-full bg-[#374151] flex items-center justify-center">
              <span className="text-white text-[12px]">{initials}</span>
            </div>
            <div className="text-left hidden sm:block">
              <p className="text-[13px] text-[#111827] group-hover:text-[#000000] transition-colors">{session.name}</p>
              <p className="text-[11px] text-[#6b7280] max-w-[180px] truncate">{roleLabel}</p>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-[#9ca3af] transition-transform ${profileOpen ? 'rotate-180' : ''}`} />
          </button>

          {profileOpen ? (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
              <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-[#e5e7eb] shadow-lg z-50">
                <div className="py-2">
                  <div className="px-4 pb-2 mb-1 border-b border-[#f3f4f6]">
                    <p className="text-[12px] text-[#6b7280] truncate">{session.email}</p>
                  </div>
                  <button type="button" onClick={() => { setProfileOpen(false); onNavigate('system'); }} className="w-full px-4 py-2.5 text-left hover:bg-[#f9fafb] flex items-center gap-3 transition-all group">
                    <Settings className="w-4 h-4 text-[#9ca3af] group-hover:text-[var(--brand-primary)] transition-colors" />
                    <span className="text-[13px] font-normal text-[#374151] group-hover:text-[var(--brand-primary)] group-hover:font-semibold transition-all">
                      System Settings
                    </span>
                  </button>
                  <button type="button" onClick={() => { setProfileOpen(false); setChangePasswordOpen(true); }} className="w-full px-4 py-2.5 text-left hover:bg-[#f9fafb] flex items-center gap-3 transition-all group">
                    <KeyRound className="w-4 h-4 text-[#9ca3af] group-hover:text-[var(--brand-primary)] transition-colors" />
                    <span className="text-[13px] font-normal text-[#374151] group-hover:text-[var(--brand-primary)] group-hover:font-semibold transition-all">
                      Change Password
                    </span>
                  </button>
                </div>
                <div className="border-t border-[#e5e7eb] py-2">
                  <button type="button" onClick={logout} className="w-full px-4 py-2.5 text-left hover:bg-[#f9fafb] flex items-center gap-3 transition-all group">
                    <LogOut className="w-4 h-4 text-[#9ca3af] group-hover:text-[#dc2626] transition-colors" />
                    <span className="text-[13px] font-normal text-[#374151] group-hover:text-[#dc2626] group-hover:font-semibold transition-all">
                      Logout
                    </span>
                  </button>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
      <ChangePasswordDialog open={changePasswordOpen} onClose={() => setChangePasswordOpen(false)} />
    </header>
  );
}
