// Kinds of education provider the platform serves — deliberately broad so
// any part of the education system can run on it. Keep in sync with
// backend/utils/institutionTypes.js.
export const INSTITUTION_TYPES = [
  "School",
  "College",
  "University",
  "Coaching Institute",
  "Training Institute",
  "Skill Development Centre",
  "Vocational Institute",
  "Online Academy",
  "Tutoring Centre",
  "Corporate Training",
  "Other",
] as const;

export type InstitutionType = (typeof INSTITUTION_TYPES)[number];

/** Academic years around today ("2025-2026"), assuming sessions start in June. */
export function academicSessionOptions(now = new Date()): string[] {
  const start = now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1;
  return [start - 1, start, start + 1].map((y) => `${y}-${y + 1}`);
}

export function currentAcademicSession(now = new Date()): string {
  return academicSessionOptions(now)[1];
}

/** Every IANA time zone the browser knows, with a safe fallback. */
export function timeZoneOptions(): string[] {
  const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
  const zones = intl.supportedValuesOf?.("timeZone") ?? [];
  return zones.length ? zones : ["UTC", "Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Europe/London", "America/New_York", "Australia/Sydney"];
}

export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** The browser locale's country name ("India"), or "" if unknown. */
export function browserCountry(): string {
  try {
    const locale = new (Intl as unknown as { Locale: new (tag: string) => { maximize(): { region?: string } } }).Locale(navigator.language).maximize();
    const region = locale.region;
    if (!region) return "";
    const names = new (Intl as unknown as { DisplayNames: new (l: string[], o: { type: string }) => { of(code: string): string | undefined } }).DisplayNames(["en"], { type: "region" });
    return names.of(region) || "";
  } catch {
    return "";
  }
}
