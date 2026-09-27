import { Fragment, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Info, Lock, Monitor, RefreshCw, Search, Shield, User, XCircle } from "lucide-react";
import { PanelHeader } from "../../../components/shared/PanelHeader";
import { TableCard } from "../../../components/shared/TableCard";
import { EVENT_TYPE_LABELS, parseUserAgent } from "../services/securityService";
import type { ActiveSession, SecurityEvent, SecurityPolicies, SecuritySummary, SecurityTab, SecurityTabId } from "../types";

interface SecurityViewProps {
  tabs: SecurityTab[];
  events: SecurityEvent[];
  eventsLoading: boolean;
  eventsError: string | null;
  summary: SecuritySummary | null;
  retentionDays: number | null;
  policies: SecurityPolicies | null;
  policiesError: string | null;
  activeSessions: ActiveSession[];
  sessionsLoading: boolean;
  sessionsError: string | null;
  terminatingId: string | null;
  terminateSession: (sessionId: string) => void;
  stats: { totalEvents: number; critical: number; blocked: number; activeSessions: number };
  activeTab: SecurityTabId;
  searchTerm: string;
  severityFilter: string;
  typeFilter: string;
  days: number;
  setActiveTab: (tab: SecurityTabId) => void;
  setSearchTerm: (value: string) => void;
  setSeverityFilter: (value: string) => void;
  setTypeFilter: (value: string) => void;
  setDays: (value: number) => void;
  refresh: () => void;
  downloadReport: () => void;
}

const SEVERITY_STYLE: Record<string, string> = {
  critical: "bg-red-100 text-red-700",
  high: "bg-orange-100 text-orange-700",
  medium: "bg-amber-100 text-amber-700",
  low: "bg-gray-100 text-[#6b7280]",
};

const formatTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });

function OutcomeBadge({ outcome }: { outcome: SecurityEvent["outcome"] }) {
  return (
    <div className="flex items-center gap-1.5">
      {outcome === "completed" ? (
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
      ) : outcome === "blocked" ? (
        <XCircle className="w-3.5 h-3.5 text-red-600" />
      ) : (
        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
      )}
      <span className="text-[12px] text-[#1f2937] capitalize">{outcome}</span>
    </div>
  );
}

function ErrorRow({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="mx-5 mb-4 flex items-center justify-between gap-3 px-3 py-2 bg-red-50 border border-red-200 rounded text-[12px] text-red-800">
      <span>{message}</span>
      <button onClick={onRetry} className="px-2 py-1 bg-white border border-red-200 rounded text-[11px] font-medium hover:bg-red-100">Retry</button>
    </div>
  );
}

export function SecurityView({
  tabs,
  events,
  eventsLoading,
  eventsError,
  summary,
  retentionDays,
  policies,
  policiesError,
  activeSessions,
  sessionsLoading,
  sessionsError,
  terminatingId,
  terminateSession,
  stats,
  activeTab,
  searchTerm,
  severityFilter,
  typeFilter,
  days,
  setActiveTab,
  setSearchTerm,
  setSeverityFilter,
  setTypeFilter,
  setDays,
  refresh,
  downloadReport,
}: SecurityViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="flex-1 overflow-y-auto bg-[#f5f6f8]">
      <PanelHeader
        title="Security Center"
        description="Sign-in failures, lockouts, token replay and credential changes recorded by the server"
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={refresh}
              className="flex items-center gap-1.5 px-3 py-2 bg-white border border-[#d8dce2] rounded text-[12px] text-[#1f2937] hover:bg-[#f5f6f8] transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${eventsLoading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button
              onClick={downloadReport}
              disabled={events.length === 0}
              title={events.length === 0 ? "No events to export" : "Download the events currently shown as CSV"}
              className="px-3 py-2 bg-[#1e40af] rounded text-[12px] text-white hover:bg-[#1e3a8a] transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Security Report (CSV)
            </button>
          </div>
        }
      />

      <div className="p-6 border-b border-[#e8eaed] bg-white">
        <div className="max-w-[1600px] mx-auto">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="flex items-center gap-2 mb-2">
                <Shield className="w-4 h-4 text-[#1e40af]" />
                <span className="text-[12px] text-[#6b7280]">Security Events (24h)</span>
              </div>
              <div className="text-[24px] text-[#1f2937] font-semibold tracking-tight">{stats.totalEvents}</div>
            </div>

            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="w-4 h-4 text-red-600" />
                <span className="text-[12px] text-[#6b7280]">Critical (24h)</span>
              </div>
              <div className="text-[24px] text-red-700 font-semibold tracking-tight">{stats.critical}</div>
            </div>

            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="flex items-center gap-2 mb-2">
                <Lock className="w-4 h-4 text-amber-600" />
                <span className="text-[12px] text-[#6b7280]">Blocked Attempts (24h)</span>
              </div>
              <div className="text-[24px] text-amber-700 font-semibold tracking-tight">{stats.blocked}</div>
            </div>

            <div className="bg-[#fafbfc] border border-[#e8eaed] rounded p-3">
              <div className="flex items-center gap-2 mb-2">
                <Monitor className="w-4 h-4 text-emerald-600" />
                <span className="text-[12px] text-[#6b7280]">Active Sessions</span>
              </div>
              <div className="text-[24px] text-emerald-700 font-semibold tracking-tight">{stats.activeSessions}</div>
            </div>
          </div>

          <div className="flex gap-1 border-b border-[#e8eaed] mt-5 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 text-[13px] whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? "text-[#1e40af] border-b-2 border-[#1e40af] font-medium"
                    : "text-[#6b7280] hover:text-[#1f2937]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-6">
        <div className="max-w-[1600px] mx-auto">
          {activeTab === "events" && (
            <TableCard title="Security Events">
              <div className="px-5 pb-4">
                <div className="flex flex-col lg:flex-row gap-3">
                  <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9ca3af]" />
                    <input
                      type="text"
                      placeholder="Search by email, IP address, or institution..."
                      value={searchTerm}
                      onChange={(event) => setSearchTerm(event.target.value)}
                      maxLength={100}
                      className="w-full bg-white border border-[#d8dce2] rounded pl-9 pr-3 py-2 text-[13px] text-[#1f2937] placeholder:text-[#9ca3af] focus:outline-none focus:border-[#1e40af] focus:ring-1 focus:ring-[#1e40af]"
                    />
                  </div>
                  <select
                    aria-label="Event type"
                    value={typeFilter}
                    onChange={(event) => setTypeFilter(event.target.value)}
                    className="bg-white border border-[#d8dce2] rounded px-3 py-2 text-[13px] text-[#1f2937]"
                  >
                    <option value="all">All event types</option>
                    {Object.entries(EVENT_TYPE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Severity"
                    value={severityFilter}
                    onChange={(event) => setSeverityFilter(event.target.value)}
                    className="bg-white border border-[#d8dce2] rounded px-3 py-2 text-[13px] text-[#1f2937]"
                  >
                    <option value="all">All severity</option>
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                  <select
                    aria-label="Time range"
                    value={days}
                    onChange={(event) => setDays(Number(event.target.value))}
                    className="bg-white border border-[#d8dce2] rounded px-3 py-2 text-[13px] text-[#1f2937]"
                  >
                    <option value={1}>Last 24 hours</option>
                    <option value={7}>Last 7 days</option>
                    <option value={30}>Last 30 days</option>
                    {retentionDays && <option value={retentionDays}>Last {retentionDays} days</option>}
                  </select>
                </div>
              </div>

              {eventsError && <ErrorRow message={eventsError} onRetry={refresh} />}

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-[#fafbfc] border-b border-[#e8eaed]">
                    <tr>
                      <th className="w-8" />
                      <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">Time</th>
                      <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">Event</th>
                      <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">Account</th>
                      <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">Institution</th>
                      <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">IP Address</th>
                      <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">Severity</th>
                      <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">Outcome</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e8eaed]">
                    {eventsLoading && events.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-[13px] text-[#6b7280]">Loading security events…</td>
                      </tr>
                    )}
                    {!eventsLoading && events.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-[13px] text-[#6b7280]">
                          {searchTerm || severityFilter !== "all" || typeFilter !== "all"
                            ? "No events match the current filters."
                            : "No security events in this period."}
                        </td>
                      </tr>
                    )}
                    {events.map((event) => {
                      const open = expandedId === event.id;
                      return (
                        <Fragment key={event.id}>
                          <tr
                            className="hover:bg-[#fafbfc] transition-colors cursor-pointer"
                            onClick={() => setExpandedId(open ? null : event.id)}
                          >
                            <td className="pl-3">
                              <button
                                aria-label={open ? "Hide details" : "Show details"}
                                aria-expanded={open}
                                onClick={(e) => { e.stopPropagation(); setExpandedId(open ? null : event.id); }}
                                className="p-1 hover:bg-[#f5f6f8] rounded"
                              >
                                {open ? <ChevronDown className="w-3.5 h-3.5 text-[#6b7280]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#6b7280]" />}
                              </button>
                            </td>
                            <td className="px-4 py-3 text-[12px] text-[#6b7280] whitespace-nowrap">{formatTime(event.timestamp)}</td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 bg-[#f5f6f8] rounded text-[12px] text-[#1f2937] font-medium whitespace-nowrap">
                                {EVENT_TYPE_LABELS[event.type] ?? event.type}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-[13px] text-[#1f2937]">
                              {event.email ?? "—"}
                              {event.role && <span className="ml-1 text-[11px] text-[#9ca3af]">({event.role.replace("_", " ")})</span>}
                            </td>
                            <td className="px-4 py-3 text-[13px] text-[#6b7280]">{event.institution ?? "—"}</td>
                            <td className="px-4 py-3 text-[12px] text-[#6b7280] font-mono">{event.ipAddress ?? "—"}</td>
                            <td className="px-4 py-3">
                              <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${SEVERITY_STYLE[event.severity] ?? SEVERITY_STYLE.low}`}>{event.severity}</span>
                            </td>
                            <td className="px-4 py-3"><OutcomeBadge outcome={event.outcome} /></td>
                          </tr>
                          {open && (
                            <tr className="bg-[#fafbfc]">
                              <td />
                              <td colSpan={7} className="px-4 py-3 text-[12px] text-[#374151]">
                                <div><span className="text-[#6b7280]">Detail:</span> {event.detail || "—"}</div>
                                <div className="mt-1"><span className="text-[#6b7280]">Device:</span> {parseUserAgent(event.userAgent ?? "")}</div>
                                {event.userAgent && <div className="mt-1 text-[11px] text-[#9ca3af] break-all">{event.userAgent}</div>}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {retentionDays && (
                <p className="px-5 py-3 text-[11px] text-[#9ca3af] border-t border-[#e8eaed]">
                  Showing up to 300 most recent events. Events are kept for {retentionDays} days.
                </p>
              )}
            </TableCard>
          )}

          {activeTab === "sessions" && (
            <TableCard title="Active User Sessions">
              {sessionsError && <ErrorRow message={sessionsError} onRetry={refresh} />}
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-[#fafbfc] border-b border-[#e8eaed]">
                    <tr>
                      <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">User</th>
                      <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">Institution</th>
                      <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">IP Address</th>
                      <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">Device</th>
                      <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">Start Time</th>
                      <th className="px-4 py-3 text-left text-[12px] text-[#6b7280] font-medium">Last Activity</th>
                      <th className="px-4 py-3 text-right text-[12px] text-[#6b7280] font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e8eaed]">
                    {sessionsLoading && (
                      <tr>
                        <td colSpan={7} className="px-4 py-6 text-center text-[13px] text-[#6b7280]">
                          Loading active sessions…
                        </td>
                      </tr>
                    )}
                    {!sessionsLoading && activeSessions.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-6 text-center text-[13px] text-[#6b7280]">
                          No active sessions right now.
                        </td>
                      </tr>
                    )}
                    {!sessionsLoading && activeSessions.map((session) => (
                      <tr key={session.id} className="hover:bg-[#fafbfc] transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 bg-[#e5e7eb] rounded-full flex items-center justify-center">
                              <User className="w-3.5 h-3.5 text-[#6b7280]" />
                            </div>
                            <span className="text-[13px] text-[#1f2937]">{session.user}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[13px] text-[#6b7280]">{session.institution}</td>
                        <td className="px-4 py-3 text-[12px] text-[#6b7280] font-mono">{session.ipAddress}</td>
                        <td className="px-4 py-3 text-[12px] text-[#6b7280]">{session.device}</td>
                        <td className="px-4 py-3 text-[12px] text-[#6b7280]">{session.startTime}</td>
                        <td className="px-4 py-3 text-[12px] text-[#6b7280]">{session.lastActivity}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end">
                            <button
                              onClick={() => terminateSession(session.id)}
                              disabled={terminatingId === session.id}
                              className="px-2.5 py-1 bg-red-600 hover:bg-red-700 rounded text-[11px] text-white transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {terminatingId === session.id ? "Ending…" : "Terminate"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </TableCard>
          )}

          {activeTab === "policies" && (
            <div className="space-y-4">
              {policiesError && (
                <div role="alert" className="px-3 py-2 bg-red-50 border border-red-200 rounded text-[12px] text-red-800">{policiesError}</div>
              )}
              {!policies && !policiesError && <div className="text-[13px] text-[#6b7280] py-10 text-center">Loading policies…</div>}
              {policies && (
                <>
                  <p className="text-[12px] text-[#6b7280]">
                    Read from the running server ({policies.environment}). Values marked “Not available” are not implemented.
                  </p>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {policies.groups.map((group) => (
                      <div key={group.title} className="bg-white border border-[#e8eaed] rounded p-5">
                        <h3 className="text-[#1f2937] mb-4 text-[15px]">{group.title}</h3>
                        <div className="space-y-3">
                          {group.items.map((item) => (
                            <div key={item.label} className="flex items-start justify-between gap-4">
                              <span className="text-[13px] text-[#6b7280] flex items-center gap-1.5">
                                {item.state === "enabled" ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                ) : item.state === "not_available" ? (
                                  <XCircle className="w-3.5 h-3.5 text-[#9ca3af] shrink-0" />
                                ) : (
                                  <Info className="w-3.5 h-3.5 text-[#1e40af] shrink-0" />
                                )}
                                {item.label}
                              </span>
                              <span className={`text-[13px] text-right ${item.state === "not_available" ? "text-[#9ca3af]" : "text-[#1f2937] font-medium"}`}>{item.value}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === "monitoring" && (
            <div className="space-y-4">
              {eventsError && <div role="alert" className="px-3 py-2 bg-red-50 border border-red-200 rounded text-[12px] text-red-800">{eventsError}</div>}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="bg-white border border-[#e8eaed] rounded p-5">
                  <h3 className="text-[#1f2937] mb-1 text-[15px]">Events by type</h3>
                  <p className="text-[11px] text-[#9ca3af] mb-4">Last {summary?.days ?? days} day{(summary?.days ?? days) === 1 ? "" : "s"}</p>
                  {!summary || summary.byType.length === 0 ? (
                    <p className="text-[13px] text-[#6b7280]">No events in this period.</p>
                  ) : (
                    <div className="space-y-2">
                      {summary.byType.map((t) => {
                        const max = summary.byType[0].count || 1;
                        return (
                          <div key={t.type}>
                            <div className="flex justify-between text-[12px] mb-1">
                              <span className="text-[#374151]">{EVENT_TYPE_LABELS[t.type] ?? t.type}</span>
                              <span className="text-[#1f2937] font-medium">{t.count}</span>
                            </div>
                            <div className="h-1.5 bg-[#f3f4f6] rounded">
                              <div className="h-1.5 bg-[#1e40af] rounded" style={{ width: `${(t.count / max) * 100}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-[#e8eaed] rounded p-5">
                  <h3 className="text-[#1f2937] mb-1 text-[15px]">Addresses with most failed sign-ins</h3>
                  <p className="text-[11px] text-[#9ca3af] mb-4">Last 24 hours</p>
                  {!summary || summary.topIps.length === 0 ? (
                    <p className="text-[13px] text-[#6b7280]">No failed sign-ins in the last 24 hours.</p>
                  ) : (
                    <div className="divide-y divide-[#f3f4f6]">
                      {summary.topIps.map((ip) => (
                        <div key={ip.ipAddress} className="py-2 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[12px] font-mono text-[#1f2937] truncate">{ip.ipAddress}</div>
                            <div className="text-[11px] text-[#9ca3af]">{ip.distinctAccounts} account{ip.distinctAccounts === 1 ? "" : "s"} tried · last {formatTime(ip.lastSeen)}</div>
                          </div>
                          <span className="text-[13px] font-semibold text-red-700 shrink-0">{ip.failures}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-[#e8eaed] rounded p-5">
                  <h3 className="text-[#1f2937] mb-1 text-[15px]">Most targeted accounts</h3>
                  <p className="text-[11px] text-[#9ca3af] mb-4">Failed sign-ins to existing accounts, last 24 hours</p>
                  {!summary || summary.topAccounts.length === 0 ? (
                    <p className="text-[13px] text-[#6b7280]">No existing account had a failed sign-in in the last 24 hours.</p>
                  ) : (
                    <div className="divide-y divide-[#f3f4f6]">
                      {summary.topAccounts.map((a) => (
                        <div key={a.email} className="py-2 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[12px] text-[#1f2937] truncate">{a.email}</div>
                            <div className="text-[11px] text-[#9ca3af]">{a.role?.replace("_", " ") ?? "—"} · from {a.distinctIps} address{a.distinctIps === 1 ? "" : "es"}</div>
                          </div>
                          <span className="text-[13px] font-semibold text-red-700 shrink-0">{a.failures}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-[#9ca3af]">
                Built from the server's security event log. There is no automated threat detection beyond the rate limits and token-replay protection listed under Security Policies.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
