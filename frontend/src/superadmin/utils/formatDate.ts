/** "12 Mar 2026, 14:05" for a timestamp; "Never" / "—" when missing or invalid. */
export function formatDateTime(value: string | null | undefined, empty = "—"): string {
  if (!value) return empty;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return empty;
  return d.toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** "12 Mar 2026" for a date; "—" when missing or invalid. */
export function formatDateOnly(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
