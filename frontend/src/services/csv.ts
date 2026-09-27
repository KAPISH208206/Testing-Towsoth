// CSV building shared by every export in the app.

const PLAIN_NUMBER = /^-?\d+(\.\d+)?%?$/;

/**
 * Quotes one cell. Text starting with = + - @ (or a tab / carriage return)
 * is prefixed with ' so spreadsheet apps show it instead of running it as a
 * formula (CSV injection) — names, titles and log details are user-entered.
 */
export function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  const guarded = /^[=+\-@\t\r]/.test(text) && !PLAIN_NUMBER.test(text) ? `'${text}` : text;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export function toCsv(rows: unknown[][]): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}
