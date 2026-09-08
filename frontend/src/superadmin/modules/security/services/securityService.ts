import type { SecurityEvent, SecurityTab } from "../types";

export const SECURITY_EVENTS: SecurityEvent[] = [
  { id: 1, timestamp: "2025-12-29 15:45:20", type: "login_failure", user: "j.smith@stanford.edu", institution: "Stanford University", ipAddress: "45.67.89.123", location: "Unknown (VPN)", severity: "high", status: "blocked" },
  { id: 2, timestamp: "2025-12-29 15:32:15", type: "suspicious_ip", user: "admin@harvard.edu", institution: "Harvard University", ipAddress: "203.45.12.89", location: "Beijing, China", severity: "critical", status: "investigating" },
  { id: 3, timestamp: "2025-12-29 15:18:42", type: "password_reset", user: "student@mit.edu", institution: "MIT", ipAddress: "192.168.1.45", location: "Cambridge, MA", severity: "low", status: "resolved" },
  { id: 4, timestamp: "2025-12-29 14:55:33", type: "role_escalation", user: "faculty@berkeley.edu", institution: "UC Berkeley", ipAddress: "172.16.0.88", location: "Berkeley, CA", severity: "medium", status: "resolved" },
  { id: 5, timestamp: "2025-12-29 14:42:18", type: "session_anomaly", user: "staff@uchicago.edu", institution: "University of Chicago", ipAddress: "10.0.0.45", location: "Chicago, IL", severity: "medium", status: "investigating" },
  { id: 6, timestamp: "2025-12-29 14:28:05", type: "login_failure", user: "test@yale.edu", institution: "Yale University", ipAddress: "123.45.67.89", location: "New Haven, CT", severity: "low", status: "resolved" },
];


export const SECURITY_TABS: SecurityTab[] = [
  { id: "events", label: "Security Events" },
  { id: "sessions", label: "Active Sessions" },
  { id: "policies", label: "Security Policies" },
  { id: "monitoring", label: "Threat Monitoring" },
];

export function filterSecurityEvents(events: SecurityEvent[], searchTerm: string, severityFilter: string): SecurityEvent[] {
  const normalized = searchTerm.toLowerCase();

  return events.filter((event) => {
    const matchesSearch =
      event.user.toLowerCase().includes(normalized) ||
      event.ipAddress.includes(searchTerm) ||
      event.institution.toLowerCase().includes(normalized);

    const matchesSeverity = severityFilter === "all" || event.severity === severityFilter;

    return matchesSearch && matchesSeverity;
  });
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
