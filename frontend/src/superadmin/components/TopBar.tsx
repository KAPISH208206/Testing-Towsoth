import { Bell, User, AlertTriangle, Search, ChevronDown, LogOut, Shield, KeyRound, Activity, Building2 } from "lucide-react";
import { OwlLogo } from "./OwlLogo";
import { useApp } from "../contexts/AppContext";
import { useSession } from "../../auth/SessionContext";
import { ChangePasswordDialog } from "../../auth/ChangePasswordDialog";
import { useEffect, useMemo, useState } from "react";
import { api, superAdminApi } from "../services/apiClient";
import type { AppSectionId } from "../types/navigation";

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

interface TopBarProps {
  onNavigate: (section: AppSectionId) => void;
}

interface SystemStatus { isFrozen: boolean; isKilled: boolean; database: string }

export function TopBar({ onNavigate }: TopBarProps) {
  const { environment, institutions, users } = useApp();
  const { session, logout } = useSession();
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api.get<ApiResponse<{ notifications: NotificationItem[]; unreadCount: number }>>("/notifications")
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

  // Real platform state (the same flags protect() enforces), refreshed every minute.
  useEffect(() => {
    let cancelled = false;
    const load = () => superAdminApi.get<ApiResponse<SystemStatus>>("/system/status")
      .then((res) => { if (!cancelled) setStatus(res.data); })
      .catch(() => { if (!cancelled) setStatus(null); });
    load();
    const timer = setInterval(load, 60_000);
    return () => { cancelled = true; clearInterval(timer); };
  }, []);

  const systemStatus: "operational" | "warning" | "critical" | "unknown" = !status
    ? "unknown"
    : status.isKilled || status.database !== "connected"
      ? "critical"
      : status.isFrozen ? "warning" : "operational";

  // Global search across the platform data already loaded by AppContext.
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const inst = institutions
      .filter((i) => i.name.toLowerCase().includes(q) || (i.adminEmail || "").toLowerCase().includes(q))
      .slice(0, 5)
      .map((i) => ({ key: "i-" + i.id, label: i.name, sub: "Institution · " + i.status, section: "institutions" as AppSectionId }));
    const usr = users
      .filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
      .slice(0, 6)
      .map((u) => ({ key: "u-" + u.id, label: u.name, sub: u.role.replace("_", " ") + " · " + u.email, section: "users" as AppSectionId }));
    return [...inst, ...usr];
  }, [searchQuery, institutions, users]);

  const markNotificationRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)));
    setUnreadCount((prev) => Math.max(0, prev - 1));
    try {
      await api.put(`/notifications/${id}/read`, {});
    } catch {
      // Non-critical — read state simply re-syncs on next load.
    }
  };

  const statusColors = {
    operational: "bg-emerald-600",
    warning: "bg-amber-600",
    critical: "bg-red-600",
    unknown: "bg-gray-400",
  };

  const statusText = {
    operational: "All systems operational",
    warning: "Read-only mode (platform frozen)",
    critical: status?.isKilled ? "Kill switch active" : "Database disconnected",
    unknown: "Status unavailable",
  };

  const handleLogout = () => {
    setShowProfileMenu(false);
    logout();
  };

  const goTo = (section: AppSectionId) => {
    setShowProfileMenu(false);
    onNavigate(section);
  };

  return (
    <div className="h-14 bg-white border-b border-[#d8dce2] flex items-center justify-between px-6 relative z-50">
      {/* Left: Logo & Brand */}
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2.5 pr-6 border-r border-[#e8eaed]">
          <OwlLogo className="w-6 h-6 text-[#1f2937]" />
          <div className="flex flex-col">
            <span className="text-[13px] text-[#1f2937] font-semibold leading-tight">Towsoth Edu</span>
            <span className="text-[11px] text-[#6b7280] leading-tight">Super Admin</span>
          </div>
        </div>

        {/* Environment Badge */}
        <div className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase ${
          environment === "production" 
            ? "bg-emerald-100 text-emerald-700" 
            : "bg-amber-100 text-amber-700"
        }`}>
          {environment}
        </div>

        {/* System Status (live) */}
        <button onClick={() => onNavigate("emergency")} title="Open Emergency Controls" className="flex items-center gap-2 hover:opacity-80">
          <div className={`w-1.5 h-1.5 rounded-full ${statusColors[systemStatus]}`} />
          <span className="text-[12px] text-[#6b7280]">{statusText[systemStatus]}</span>
        </button>
      </div>

      {/* Center: Global Search */}
      <div className="flex-1 max-w-md mx-8">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9ca3af]" />
          <input
            type="text"
            placeholder="Search institutions or users..."
            aria-label="Search institutions or users"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") setSearchQuery(""); }}
            className="w-full bg-[#f5f6f8] border border-transparent rounded pl-9 pr-3 py-1.5 text-[12px] text-[#1f2937] placeholder:text-[#9ca3af] focus:outline-none focus:bg-white focus:border-[#1e40af] focus:ring-1 focus:ring-[#1e40af] transition-colors"
          />
          {searchQuery.trim().length >= 2 && (
            <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-[#d8dce2] rounded shadow-lg max-h-80 overflow-y-auto z-50">
              {searchResults.length === 0 ? (
                <div className="p-3 text-[12px] text-[#9ca3af]">No institutions or users match "{searchQuery.trim()}".</div>
              ) : (
                searchResults.map((r) => (
                  <button
                    key={r.key}
                    onClick={() => { setSearchQuery(""); onNavigate(r.section); }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-[#f5f6f8] transition-colors"
                  >
                    {r.section === "institutions" ? <Building2 className="w-3.5 h-3.5 text-[#6b7280] shrink-0" /> : <User className="w-3.5 h-3.5 text-[#6b7280] shrink-0" />}
                    <span className="min-w-0">
                      <span className="block text-[12px] text-[#1f2937] truncate">{r.label}</span>
                      <span className="block text-[11px] text-[#6b7280] truncate capitalize">{r.sub}</span>
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Notifications & Profile */}
      <div className="flex items-center gap-1">
        {/* Notifications */}
        <div className="relative">
          <button 
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowProfileMenu(false);
            }}
            className="relative p-2 hover:bg-[#f5f6f8] rounded transition-colors"
          >
            <Bell className="w-4 h-4 text-[#6b7280]" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-red-600 rounded-full" />
            )}
          </button>

          {/* Notifications Dropdown */}
          {showNotifications && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-[#d8dce2] rounded shadow-lg">
              <div className="p-3 border-b border-[#e8eaed] flex items-center justify-between">
                <div className="text-[13px] text-[#1f2937] font-medium">Notifications</div>
                {unreadCount > 0 && (
                  <button
                    onClick={() => {
                      const now = new Date().toISOString();
                      setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || now })));
                      setUnreadCount(0);
                      api.put("/notifications/read-all", {}).catch(() => {});
                    }}
                    className="text-[11px] text-[#1e40af] hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="p-4 text-[12px] text-[#9ca3af] text-center">No notifications yet.</div>
                ) : (
                  notifications.map((notif) => (
                    <div
                      key={notif.id}
                      onClick={() => !notif.readAt && markNotificationRead(notif.id)}
                      className={`p-3 border-b border-[#e8eaed] hover:bg-[#fafbfc] cursor-pointer transition-colors ${
                        !notif.readAt ? "bg-[#eff6ff]" : ""
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <div className="w-1.5 h-1.5 rounded-full mt-1.5 bg-blue-600" />
                        <div className="flex-1 min-w-0">
                          <span className="text-[10px] text-[#9ca3af] uppercase tracking-wider">{notif.type}</span>
                          <div className="text-[12px] text-[#1f2937] mb-1">{notif.title}</div>
                          {notif.body && <div className="text-[11px] text-[#6b7280] mb-1">{notif.body}</div>}
                          <div className="text-[11px] text-[#6b7280]">{new Date(notif.createdAt).toLocaleString()}</div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Emergency indicator — only when a real emergency control is active */}
        {(status?.isFrozen || status?.isKilled) && (
          <button onClick={() => onNavigate("emergency")} title={statusText[systemStatus]} aria-label="Emergency controls active" className="p-2 hover:bg-[#f5f6f8] rounded transition-colors">
            <AlertTriangle className={`w-4 h-4 ${status?.isKilled ? "text-red-600" : "text-amber-600"}`} />
          </button>
        )}

        {/* Profile Dropdown */}
        <div className="relative">
          <button
            onClick={() => {
              setShowProfileMenu(!showProfileMenu);
              setShowNotifications(false);
            }}
            className="flex items-center gap-2.5 pl-3 ml-2 border-l border-[#e8eaed] hover:bg-[#f5f6f8] pr-2 py-1 rounded transition-colors"
          >
            <div className="w-7 h-7 bg-gradient-to-br from-[#1e40af] to-[#3b82f6] rounded flex items-center justify-center">
              <User className="w-3.5 h-3.5 text-white" />
            </div>
            <div className="flex flex-col items-start">
              <span className="text-[12px] text-[#1f2937] font-medium leading-tight">{session.name}</span>
              <span className="text-[11px] text-[#6b7280] leading-tight">Super Admin</span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[#6b7280]" />
          </button>

          {/* Profile Menu Dropdown */}
          {showProfileMenu && (
            <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-[#d8dce2] rounded shadow-lg">
              <div className="p-3 border-b border-[#e8eaed]">
                <div className="text-[12px] text-[#1f2937] font-medium mb-0.5 break-all">{session.email}</div>
                <div className="text-[11px] text-[#6b7280]">Platform Administrator</div>
              </div>
              
              <div className="py-1">
                <button
                  onClick={() => { setShowProfileMenu(false); setShowChangePassword(true); }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[12px] text-[#1f2937] hover:bg-[#f5f6f8] transition-colors text-left"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#6b7280]" />
                  Change Password
                </button>

                <button 
                  onClick={() => goTo("logs")}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[12px] text-[#1f2937] hover:bg-[#f5f6f8] transition-colors text-left"
                >
                  <Activity className="w-3.5 h-3.5 text-[#6b7280]" />
                  Audit Activity
                </button>

                <button 
                  onClick={() => goTo("security")}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[12px] text-[#1f2937] hover:bg-[#f5f6f8] transition-colors text-left"
                >
                  <Shield className="w-3.5 h-3.5 text-[#6b7280]" />
                  Active Sessions
                </button>
              </div>

              <div className="border-t border-[#e8eaed] py-1">
                <button 
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[12px] text-red-700 hover:bg-red-50 transition-colors text-left"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <ChangePasswordDialog open={showChangePassword} onClose={() => setShowChangePassword(false)} />

      {/* Click Outside to Close Dropdowns */}
      {(showProfileMenu || showNotifications) && (
        <div 
          className="fixed inset-0 z-[-1]" 
          onClick={() => {
            setShowProfileMenu(false);
            setShowNotifications(false);
          }}
        />
      )}
    </div>
  );
}
