export type SecurityEventType =
  | "login_failure"
  | "login_denied"
  | "login_blocked"
  | "rate_limited"
  | "token_replay"
  | "password_changed"
  | "password_reset"
  | "password_reset_requested"
  | "password_reset_completed"
  | "account_activated"
  | "sessions_revoked";
export type SecuritySeverity = "low" | "medium" | "high" | "critical";
export type SecurityEventOutcome = "failed" | "blocked" | "completed";

/** One row of the server's security event log (GET /super-admin/security/events). */
export interface SecurityEvent {
  id: string;
  timestamp: string;
  type: SecurityEventType;
  severity: SecuritySeverity;
  outcome: SecurityEventOutcome;
  email: string | null;
  role: string | null;
  institution: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  detail: string;
}

export interface SecuritySummary {
  days: number;
  byType: { type: SecurityEventType; count: number }[];
  topIps: { ipAddress: string; failures: number; distinctAccounts: number; lastSeen: string }[];
  topAccounts: { email: string; role: string | null; failures: number; distinctIps: number; lastSeen: string }[];
}

export interface SecurityEventsResponse {
  events: SecurityEvent[];
  stats: { last24h: number; critical24h: number; blocked24h: number };
  summary: SecuritySummary;
  retentionDays: number;
}

export interface SecurityPolicyGroup {
  title: string;
  items: { label: string; value: string; state: "enabled" | "not_available" | "info" }[];
}

export interface SecurityPolicies {
  groups: SecurityPolicyGroup[];
  environment: "production" | "development";
  eventRetentionDays: number;
}

export interface ActiveSession {
  id: string;
  userId: string;
  role: string;
  user: string;
  institution: string;
  ipAddress: string;
  device: string;
  startTime: string;
  lastActivity: string;
}

export type SecurityTabId = "events" | "sessions" | "policies" | "monitoring";

export interface SecurityTab {
  id: SecurityTabId;
  label: string;
}
