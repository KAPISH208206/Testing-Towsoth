import { useEffect, useMemo, useState } from "react";
import { SECURITY_EVENTS, SECURITY_TABS, filterSecurityEvents, formatSessionTime, parseUserAgent } from "../services/securityService";
import { superAdminApi } from "../../../services/apiClient";
import type { ActiveSession, SecurityTabId } from "../types";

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

export function useSecurity() {
  const [activeTab, setActiveTab] = useState<SecurityTabId>("events");
  const [searchTerm, setSearchTerm] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");

  const [activeSessions, setActiveSessions] = useState<ActiveSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [terminatingId, setTerminatingId] = useState<string | null>(null);

  const fetchSessions = async () => {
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
    } catch {
      // Leave the previous list in place rather than clearing it on a
      // transient network error — the events tab still works either way.
    } finally {
      setSessionsLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, []);

  const terminateSession = async (sessionId: string) => {
    setTerminatingId(sessionId);
    try {
      await superAdminApi.post(`/sessions/${sessionId}/terminate`, {});
      setActiveSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } finally {
      setTerminatingId(null);
    }
  };

  const filteredEvents = useMemo(() => {
    return filterSecurityEvents(SECURITY_EVENTS, searchTerm, severityFilter);
  }, [searchTerm, severityFilter]);

  const stats = useMemo(() => {
    return {
      totalEvents: SECURITY_EVENTS.length,
      critical: SECURITY_EVENTS.filter((event) => event.severity === "critical").length,
      blocked: SECURITY_EVENTS.filter((event) => event.status === "blocked").length,
      activeSessions: activeSessions.length,
    };
  }, [activeSessions]);

  return {
    tabs: SECURITY_TABS,
    events: SECURITY_EVENTS,
    filteredEvents,
    activeSessions,
    sessionsLoading,
    terminatingId,
    terminateSession,
    stats,
    activeTab,
    searchTerm,
    severityFilter,
    setActiveTab,
    setSearchTerm,
    setSeverityFilter,
  };
}
