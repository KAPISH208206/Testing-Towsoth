import { useEffect, useState } from "react";
import { Search, User, CheckCircle2, XCircle, Clock, Mail, Power, RefreshCw, LogOut, ChevronRight } from "lucide-react";
import { PageHeader } from "../../../components/shared/PageHeader";
import { ROLE_OPTIONS, roleLabel, type UserData, type UsersFilters, type UsersStats } from "../types";
import { formatDateOnly, formatDateTime } from "../../../utils/formatDate";

interface UsersViewProps {
  filteredUsers: UserData[];
  selectedUser: UserData | null;
  filters: UsersFilters;
  stats: UsersStats;
  institutionOptions: string[];
  onSelectUser: (user: UserData | null) => void;
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (value: UsersFilters["statusFilter"]) => void;
  onRoleFilterChange: (value: UsersFilters["roleFilter"]) => void;
  onInstitutionFilterChange: (value: UsersFilters["institutionFilter"]) => void;
  onExport: () => void;
  onSuspend: (id: string, reason: string) => Promise<void>;
  onActivate: (id: string) => Promise<void>;
  onForceLogout: (id: string) => Promise<void>;
  onResetPassword: (id: string) => Promise<void>;
}

type PendingAction = "reset" | "logout" | "suspend" | "activate" | null;

function UserDetailDialog({
  user,
  onClose,
  onSuspend,
  onActivate,
  onForceLogout,
  onResetPassword,
}: {
  user: UserData;
  onClose: () => void;
  onSuspend: (id: string, reason: string) => Promise<void>;
  onActivate: (id: string) => Promise<void>;
  onForceLogout: (id: string) => Promise<void>;
  onResetPassword: (id: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState<PendingAction>(null);
  const [confirming, setConfirming] = useState<PendingAction>(null);
  const [reason, setReason] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const run = async (action: Exclude<PendingAction, null>) => {
    setBusy(action);
    try {
      if (action === "reset") await onResetPassword(user.id);
      else if (action === "logout") await onForceLogout(user.id);
      else if (action === "suspend") await onSuspend(user.id, reason.trim());
      else await onActivate(user.id);
    } finally {
      setBusy(null);
      setConfirming(null);
      setReason("");
    }
  };

  const suspended = user.status === "suspended";
  const confirmText: Record<Exclude<PendingAction, null>, string> = {
    reset: "Reset this user's password? They get a temporary password and must set a new one at next sign-in. All their sessions end.",
    logout: "Sign this user out of every device now?",
    suspend: "Suspend this account? The user is signed out everywhere and can't sign in until reactivated.",
    activate: "Reactivate this account?",
  };

  return (
    <div className="fixed inset-0 bg-black/20 flex items-center justify-center z-50 px-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="user-detail-title" className="bg-white rounded border border-[#d8dce2] w-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="p-5 border-b border-[#e8eaed]">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 bg-[#e5e7eb] rounded-full flex items-center justify-center shrink-0">
                <User className="w-5 h-5 text-[#6b7280]" />
              </div>
              <div className="min-w-0">
                <h2 id="user-detail-title" className="text-[#1f2937] mb-0.5 truncate">{user.name}</h2>
                <p className="text-[13px] text-[#6b7280] truncate">{user.email}</p>
              </div>
            </div>
            <button onClick={onClose} aria-label="Close" className="text-[20px] leading-none text-[#6b7280] hover:text-[#1f2937] px-1">
              ×
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-[12px] text-[#6b7280] mb-1">Institution</div>
              <div className="text-[13px] text-[#1f2937]">{user.institution}</div>
            </div>
            <div>
              <div className="text-[12px] text-[#6b7280] mb-1">Role</div>
              <div className="text-[13px] text-[#1f2937]">{roleLabel(user.role)}</div>
            </div>
            <div>
              <div className="text-[12px] text-[#6b7280] mb-1">Status</div>
              <div className="text-[13px] text-[#1f2937] capitalize">{user.status}</div>
            </div>
            <div>
              <div className="text-[12px] text-[#6b7280] mb-1">Last Login</div>
              <div className="text-[13px] text-[#1f2937]">{formatDateTime(user.lastLogin, "Never")}</div>
            </div>
            <div>
              <div className="text-[12px] text-[#6b7280] mb-1">Created Date</div>
              <div className="text-[13px] text-[#1f2937]">{formatDateOnly(user.createdDate)}</div>
            </div>
          </div>

          {confirming ? (
            <div className="pt-4 border-t border-[#e8eaed]">
              <p className="text-[13px] text-[#1f2937] mb-3">{confirmText[confirming]}</p>
              {confirming === "suspend" && (
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={300}
                  placeholder="Reason (recorded in the audit log)"
                  aria-label="Suspension reason"
                  className="w-full mb-3 bg-white border border-[#d8dce2] rounded px-3 py-2 text-[13px] focus:outline-none focus:border-[#1e40af]"
                />
              )}
              <div className="flex justify-end gap-2">
                <button onClick={() => { setConfirming(null); setReason(""); }} disabled={busy !== null} className="px-3 py-2 border border-[#d8dce2] rounded text-[12px] text-[#1f2937] hover:bg-[#f5f6f8]">
                  Cancel
                </button>
                <button
                  onClick={() => run(confirming)}
                  disabled={busy !== null || (confirming === "suspend" && !reason.trim())}
                  className={`px-3 py-2 rounded text-[12px] text-white font-medium disabled:opacity-50 ${confirming === "activate" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-red-600 hover:bg-red-700"}`}
                >
                  {busy ? "Working…" : "Confirm"}
                </button>
              </div>
            </div>
          ) : (
            <div className="pt-4 border-t border-[#e8eaed] grid grid-cols-2 sm:grid-cols-4 gap-2">
              <a
                href={`mailto:${user.email}`}
                className="flex items-center justify-center gap-1.5 px-3 py-2 bg-white border border-[#d8dce2] rounded text-[12px] text-[#1f2937] hover:bg-[#f5f6f8] transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                Email
              </a>
              <button onClick={() => setConfirming("reset")} className="flex items-center justify-center gap-1.5 px-3 py-2 bg-white border border-[#d8dce2] rounded text-[12px] text-[#1f2937] hover:bg-[#f5f6f8] transition-colors">
                <RefreshCw className="w-3.5 h-3.5" />
                Reset Password
              </button>
              <button onClick={() => setConfirming("logout")} className="flex items-center justify-center gap-1.5 px-3 py-2 bg-white border border-[#d8dce2] rounded text-[12px] text-[#1f2937] hover:bg-[#f5f6f8] transition-colors">
                <LogOut className="w-3.5 h-3.5" />
                Force Logout
              </button>
              {suspended ? (
                <button onClick={() => setConfirming("activate")} className="flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-600 rounded text-[12px] text-white hover:bg-emerald-700 transition-colors">
                  <Power className="w-3.5 h-3.5" />
                  Reactivate
                </button>
              ) : (
                <button onClick={() => setConfirming("suspend")} className="flex items-center justify-center gap-1.5 px-3 py-2 bg-red-600 rounded text-[12px] text-white hover:bg-red-700 transition-colors">
                  <Power className="w-3.5 h-3.5" />
                  Suspend
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function UsersView({
  filteredUsers,
  selectedUser,
  filters,
  stats,
  institutionOptions,
  onSelectUser,
  onSearchChange,
  onStatusFilterChange,
  onRoleFilterChange,
  onInstitutionFilterChange,
  onExport,
  onSuspend,
  onActivate,
  onForceLogout,
  onResetPassword,
}: UsersViewProps) {
  return (
    <div className="flex-1 overflow-hidden bg-[#f5f6f8] flex flex-col">
      <PageHeader
        title="User Management"
        description="Cross-institution user governance and oversight"
        actions={
          <button
            onClick={onExport}
            disabled={filteredUsers.length === 0}
            title="Download the users currently shown as CSV"
            className="px-3 py-2 bg-[#1e40af] rounded text-[12px] text-white hover:bg-[#1e3a8a] transition-colors font-medium disabled:opacity-50"
          >
            Export Users (CSV)
          </button>
        }
      />

      <div className="p-6 border-b border-[#e8eaed] bg-white">
        <div className="max-w-[1600px] mx-auto">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="text-[12px] text-[#6b7280] mb-1">Total Users</div>
              <div className="text-[20px] text-[#1f2937] font-semibold">{stats.total.toLocaleString()}</div>
            </div>
            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="text-[12px] text-[#6b7280] mb-1">Active (signed in within 30 days)</div>
              <div className="text-[20px] text-emerald-700 font-semibold">{stats.active}</div>
            </div>
            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="text-[12px] text-[#6b7280] mb-1">Suspended</div>
              <div className="text-[20px] text-amber-700 font-semibold">{stats.suspended}</div>
            </div>
            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="text-[12px] text-[#6b7280] mb-1">Inactive</div>
              <div className="text-[20px] text-[#6b7280] font-semibold">{stats.inactive}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-[1600px] mx-auto">
          <div className="mb-4 flex flex-col lg:flex-row gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9ca3af]" />
              <input
                type="text"
                placeholder="Search by name, email, or institution..."
                value={filters.searchTerm}
                onChange={(e) => onSearchChange(e.target.value)}
                className="w-full bg-white border border-[#d8dce2] rounded pl-9 pr-3 py-2 text-[13px] text-[#1f2937] placeholder:text-[#9ca3af] focus:outline-none focus:border-[#1e40af] focus:ring-1 focus:ring-[#1e40af]"
              />
            </div>
            <select
              aria-label="Status"
              value={filters.statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value as UsersFilters["statusFilter"])}
              className="bg-white border border-[#d8dce2] rounded px-3 py-2 text-[13px] text-[#1f2937]"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="inactive">Inactive</option>
            </select>
            <select
              aria-label="Role"
              value={filters.roleFilter}
              onChange={(e) => onRoleFilterChange(e.target.value)}
              className="bg-white border border-[#d8dce2] rounded px-3 py-2 text-[13px] text-[#1f2937]"
            >
              <option value="all">All Roles</option>
              {ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
            <select
              aria-label="Institution"
              value={filters.institutionFilter}
              onChange={(e) => onInstitutionFilterChange(e.target.value)}
              className="bg-white border border-[#d8dce2] rounded px-3 py-2 text-[13px] text-[#1f2937] max-w-[240px]"
            >
              <option value="all">All Institutions</option>
              {institutionOptions.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </div>

          <div className="bg-white border border-[#e8eaed] rounded overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px]">
                <thead className="bg-[#fafbfc] border-b border-[#e8eaed]">
                  <tr>
                    <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">User</th>
                    <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">Institution</th>
                    <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">Role</th>
                    <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">Status</th>
                    <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">Last Login</th>
                    <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">Activity</th>
                    <th className="px-4 py-3 text-right text-[12px] text-[#6b7280] font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e8eaed]">
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-[13px] text-[#6b7280]">
                        No users match the current filters.
                      </td>
                    </tr>
                  )}
                  {filteredUsers.map((user) => (
                    <tr
                      key={user.id}
                      className="hover:bg-[#fafbfc] cursor-pointer transition-colors"
                      onClick={() => onSelectUser(user)}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 bg-[#e5e7eb] rounded-full flex items-center justify-center">
                            <User className="w-3.5 h-3.5 text-[#6b7280]" />
                          </div>
                          <div>
                            <div className="text-[13px] text-[#1f2937] font-medium">{user.name}</div>
                            <div className="text-[12px] text-[#6b7280]">{user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-[13px] text-[#1f2937]">{user.institution}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 bg-[#f5f6f8] rounded text-[12px] text-[#1f2937] font-medium whitespace-nowrap">
                          {roleLabel(user.role)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          {user.status === "active" ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="text-[12px] text-emerald-700 capitalize">{user.status}</span>
                            </>
                          ) : user.status === "suspended" ? (
                            <>
                              <XCircle className="w-3.5 h-3.5 text-red-600" />
                              <span className="text-[12px] text-red-700 capitalize">{user.status}</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3.5 h-3.5 text-[#9ca3af]" />
                              <span className="text-[12px] text-[#6b7280] capitalize">{user.status}</span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-[12px] text-[#6b7280] whitespace-nowrap">{formatDateTime(user.lastLogin, "Never")}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                            user.activityLevel === "high"
                              ? "bg-emerald-50 text-emerald-700"
                              : user.activityLevel === "medium"
                                ? "bg-blue-50 text-blue-700"
                                : "bg-gray-100 text-[#6b7280]"
                          }`}
                        >
                          {user.activityLevel}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end">
                          <button
                            onClick={(e) => { e.stopPropagation(); onSelectUser(user); }}
                            className="flex items-center gap-1 px-2 py-1 hover:bg-[#f5f6f8] rounded text-[12px] text-[#1e40af] transition-colors"
                          >
                            Manage <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {selectedUser && (
            <UserDetailDialog
              user={selectedUser}
              onClose={() => onSelectUser(null)}
              onSuspend={onSuspend}
              onActivate={onActivate}
              onForceLogout={onForceLogout}
              onResetPassword={onResetPassword}
            />
          )}
        </div>
      </div>
    </div>
  );
}
