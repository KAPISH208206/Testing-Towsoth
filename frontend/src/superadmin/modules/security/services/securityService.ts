import type { SecurityEvent, SecurityEventType, SecurityTab } from "../types";
import { toCsv } from "../../../../services/csv";

export const SECURITY_TABS: SecurityTab[] = [
  { id: "events", label: "Security Events" },
  { id: "sessions", label: "Active Sessions" },
  { id: "policies", label: "Security Policies" },
  { id: "monitoring", label: "Threat Monitoring" },
];

export const EVENT_TYPE_LABELS: Record<SecurityEventType, string> = {
  login_failure: "Failed sign-in",
  login_denied: "Sign-in denied",
  login_blocked: "Sign-in locked out",
  rate_limited: "Rate limit tripped",
  token_replay: "Token replay",
  password_changed: "Password changed",
  password_reset: "Password reset",
  password_reset_requested: "Password reset requested",
  password_reset_completed: "Password reset completed",
  account_activated: "Account activated",
  sessions_revoked: "Forced logout",
};

/** CSV of the given events — the "Security Report" download. */
export function securityEventsCsv(events: SecurityEvent[]): string {
  const header = ["Time", "Event", "Severity", "Outcome", "Account", "Role", "Institution", "IP address", "Device", "Detail"];
  const rows = events.map((e) => [
    new Date(e.timestamp).toISOString(),
    EVENT_TYPE_LABELS[e.type] ?? e.type,
    e.severity,
    e.outcome,
    e.email ?? "",
    e.role ?? "",
    e.institution ?? "",
    e.ipAddress ?? "",
    parseUserAgent(e.userAgent ?? ""),
    e.detail,
  ]);
  return toCsv([header, ...rows]);
}

// Lightweight, dependency-free parse of a raw User-Agent string into a
// "Browser on OS" label — good enough for an admin table, not meant to be
// a full UA-parser replacement.
export function parseUserAgent(ua: string): string {
  if (!ua || ua === "Unknown device") return "Unknown device";

  let browser = "Unknown browser";
  if (/edg/i.test(ua)) browser = "Edge";
  else if (/chrome/i.test(ua) && !/chromium/i.test(ua)) browser = "Chrome";
  else if (/firefox/i.test(ua)) browser = "Firefox";
  else if (/safari/i.test(ua) && !/chrome/i.test(ua)) browser = "Safari";

  let os = "Unknown OS";
  if (/windows/i.test(ua)) os = "Windows";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/android/i.test(ua)) os = "Android";
  else if (/iphone|ipad|ios/i.test(ua)) os = "iOS";
  else if (/linux/i.test(ua)) os = "Linux";

  return `${browser} on ${os}`;
}

// "2 hours ago" / "Just now" / a plain date once it's old enough that
// relative phrasing stops being useful.
export function formatSessionTime(iso: string): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  return date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
