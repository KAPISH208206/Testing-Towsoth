import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SECURITY_TABS, formatSessionTime, parseUserAgent, securityEventsCsv } from "../services/securityService";
import { superAdminApi } from "../../../services/apiClient";
import type { ActiveSession, SecurityEventsResponse, SecurityPolicies, SecurityTabId } from "../types";

interface ApiResponse<T> { success: boolean; message: string; data: T; }

// Raw shape the backend sends — startTime/lastActivity as ISO strings and
// device as a raw User-Agent, both formatted for display below rather
// than in the API layer, so the underlying real timestamp is still
// available if this hook ever needs it (e.g. to sort or re-derive "how
// long ago" as time passes without a fresh fetch).
interface RawSession {
  id: string;
  userId: string;
  role: string;
  name: string;
  email: string;
  institution: string | null;
  ipAddress: string;
  userAgent: string;
  startTime: string;
  lastActivity: string;
}

const errorText = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

export function useSecurity() {
  const [activeTab, setActiveTab] = useState<SecurityTabId>("events");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [days, setDays] = useState(7);

  const [eventsData, setEventsData] = useState<SecurityEventsResponse | null>(null);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);

  const [policies, setPolicies] = useState<SecurityPolicies | null>(null);
  const [policiesError, setPoliciesError] = useState<string | null>(null);

  const [activeSessions, setActiveSessions] = useState<ActiveSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [terminatingId, setTerminatingId] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchTerm.trim()), 300);
    return () => window.clearTimeout(t);
  }, [searchTerm]);

  // Only the latest request may update state (filters can change quickly).
  const requestSeq = useRef(0);
  const fetchEvents = useCallback(async () => {
    const seq = ++requestSeq.current;
    setEventsLoading(true);
    const params = new URLSearchParams({ days: String(days), limit: "300" });
    if (severityFilter !== "all") params.set("severity", severityFilter);
    if (typeFilter !== "all") params.set("type", typeFilter);
    if (debouncedSearch) params.set("search", debouncedSearch);
    try {
      const res = await superAdminApi.get<ApiResponse<SecurityEventsResponse>>(`/security/events?${params.toString()}`);
      if (seq !== requestSeq.current) return;
      setEventsData(res.data);
      setEventsError(null);
    } catch (err) {
      if (seq === requestSeq.current) setEventsError(errorText(err, "Couldn't load security events."));
    } finally {
      if (seq === requestSeq.current) setEventsLoading(false);
    }
  }, [days, severityFilter, typeFilter, debouncedSearch]);

  useEffect(() => {
    void fetchEvents();
  }, [fetchEvents]);

  const fetchSessions = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const res = await superAdminApi.get<ApiResponse<{ sessions: RawSession[] }>>("/sessions");
      setActiveSessions(
        res.data.sessions.map((s) => ({
          id: s.id,
          userId: s.userId,
          role: s.role,
          user: s.email,
          institution: s.institution || "—",
          ipAddress: s.ipAddress,
          device: parseUserAgent(s.userAgent),
          startTime: formatSessionTime(s.startTime),
          lastActivity: formatSessionTime(s.lastActivity),
        }))
      );
      setSessionsError(null);
    } catch (err) {
      setSessionsError(errorText(err, "Couldn't load active sessions."));
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSessions();
  }, [fetchSessions]);

  useEffect(() => {
    if (activeTab !== "policies" || policies) return;
    superAdminApi
      .get<ApiResponse<SecurityPolicies>>("/security/policies")
      .then((res) => { setPolicies(res.data); setPoliciesError(null); })
      .catch((err) => setPoliciesError(errorText(err, "Couldn't load security policies.")));
  }, [activeTab, policies]);

  const terminateSession = async (sessionId: string) => {
    setTerminatingId(sessionId);
    try {
      await superAdminApi.post(`/sessions/${sessionId}/terminate`, {});
      setActiveSessions((prev) => prev.filter((s) => s.id !== sessionId));
      setSessionsError(null);
    } catch (err) {
      setSessionsError(errorText(err, "Couldn't end that session."));
    } finally {
      setTerminatingId(null);
    }
  };

  const refresh = () => {
    void fetchEvents();
    void fetchSessions();
  };

  const downloadReport = () => {
    const events = eventsData?.events ?? [];
    const blob = new Blob([securityEventsCsv(events)], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `security-events-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stats = useMemo(() => ({
    totalEvents: eventsData?.stats.last24h ?? 0,
    critical: eventsData?.stats.critical24h ?? 0,
    blocked: eventsData?.stats.blocked24h ?? 0,
    activeSessions: activeSessions.length,
  }), [eventsData, activeSessions]);

  return {
    tabs: SECURITY_TABS,
    events: eventsData?.events ?? [],
    eventsLoading,
    eventsError,
    summary: eventsData?.summary ?? null,
    retentionDays: eventsData?.retentionDays ?? null,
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
  };
}
