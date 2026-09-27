/** Plan storage limits are stored in MB: "500 MB", "1 GB", "10 GB". */
export function formatStorageMb(mb: number): string {
  if (!Number.isFinite(mb)) return "—";
  if (mb >= 1024) {
    const gb = mb / 1024;
    return `${Number.isInteger(gb) ? gb : gb.toFixed(1)} GB`;
  }
  return `${mb} MB`;
}
