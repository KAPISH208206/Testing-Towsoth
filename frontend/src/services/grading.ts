// Grade maths shared by every app. The scale itself (bands, pass mark)
// always comes from the server with the institution profile; these
// functions only apply it, exactly as backend/utils/grading.js does —
// src/services/grading.test.ts checks the two agree.

export type GradingScaleId = 'cgpa10' | 'gpa4' | 'percentage';

export interface GradeBand {
  min: number;
  grade: string;
  points: number | null;
  label: string;
}

export interface GradingScale {
  id: GradingScaleId;
  name: string;
  short: string;
  termShort: string;
  maxPoints: number;
  usesPoints: boolean;
  bands: GradeBand[];
}

export interface GradeResult extends GradeBand {
  passed: boolean;
}

const round = (n: number, digits = 2) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

/** One decimal place — the precision every result is shown (and graded) at. */
export const round1 = (n: number) => round(n, 1);

/**
 * Grade for a percentage. Below the pass mark is always the failing band;
 * at or above it, the highest passing band reached (a pass mark below the
 * lowest passing band still earns that band).
 */
export function gradeFor(percentage: number | null | undefined, scale: GradingScale, passPercentage: number): GradeResult | null {
  if (typeof percentage !== 'number' || !Number.isFinite(percentage)) return null;
  const failing = scale.bands[scale.bands.length - 1];
  const passing = scale.bands.slice(0, -1);
  if (percentage < passPercentage) return { ...failing, passed: false };
  const band = passing.find((b) => percentage >= b.min) || passing[passing.length - 1];
  return { ...band, passed: true };
}

/**
 * Final percentage in one subject: each graded assessment counts by its
 * weightage, normalised over the ones graded so far; equally when none
 * carries a weightage. Null when nothing is graded.
 */
export function subjectPercentage(items: { percentage: number | null; weightage?: number | null }[]): number | null {
  const graded = items.filter((i): i is { percentage: number; weightage?: number | null } => typeof i.percentage === 'number' && Number.isFinite(i.percentage));
  if (!graded.length) return null;
  const w = (i: { weightage?: number | null }) => (i.weightage && i.weightage > 0 ? i.weightage : 0);
  const totalWeight = graded.reduce((s, i) => s + w(i), 0);
  const value = totalWeight > 0
    ? graded.reduce((s, i) => s + i.percentage * w(i), 0) / totalWeight
    : graded.reduce((s, i) => s + i.percentage, 0) / graded.length;
  return round(value, 2);
}

export interface WeightedAverage {
  /** GPA/CGPA on a points scale, overall percentage on the percentage scale. */
  value: number | null;
  percentage: number | null;
  credits: number;
}

/** Credit-weighted average; zero-credit subjects don't count towards it. */
export function weightedAverage(subjects: { percentage: number | null; credits: number | null | undefined }[], scale: GradingScale, passPercentage: number): WeightedAverage {
  let credits = 0;
  let pointsSum = 0;
  let pctSum = 0;
  for (const s of subjects) {
    const c = s.credits ?? 0;
    if (typeof s.percentage !== 'number' || !(c > 0)) continue;
    const g = gradeFor(s.percentage, scale, passPercentage)!;
    credits += c;
    pctSum += s.percentage * c;
    pointsSum += (scale.usesPoints ? g.points ?? 0 : 0) * c;
  }
  if (!credits) return { value: null, percentage: null, credits: 0 };
  return {
    value: scale.usesPoints ? round(pointsSum / credits, 2) : round(pctSum / credits, 1),
    percentage: round(pctSum / credits, 1),
    credits,
  };
}

export interface AttendanceStanding {
  percentage: number | null;
  meetsMinimum: boolean | null;
  canMiss: number | null;
  mustAttend: number | null;
}

/** Attendance against a whole-number minimum; Late counts as attended, Excused not at all. */
export function attendanceStanding({ present = 0, late = 0, absent = 0 }: { present?: number; late?: number; absent?: number }, minimumPercent: number): AttendanceStanding {
  const attended = present + late;
  const counted = attended + absent;
  if (!counted) return { percentage: null, meetsMinimum: null, canMiss: null, mustAttend: null };
  const pct = round((attended / counted) * 100, 1);
  const p = Math.round(minimumPercent);
  if (p <= 0) return { percentage: pct, meetsMinimum: true, canMiss: null, mustAttend: 0 };
  if (100 * attended >= p * counted) {
    return { percentage: pct, meetsMinimum: true, canMiss: Math.floor((100 * attended - p * counted) / p), mustAttend: 0 };
  }
  if (p >= 100) return { percentage: pct, meetsMinimum: false, canMiss: 0, mustAttend: null };
  return { percentage: pct, meetsMinimum: false, canMiss: 0, mustAttend: Math.ceil((p * counted - 100 * attended) / (100 - p)) };
}

/** "8.42" on a points scale, "82.5%" on percentage, "—" without data. */
export function formatGradeValue(value: number | null | undefined, scale: Pick<GradingScale, 'usesPoints'>): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return scale.usesPoints ? value.toFixed(2) : `${value.toFixed(1)}%`;
}

export interface GradeRange {
  grade: string;
  label: string;
  points: number | null;
  /** Lowest percentage that earns this grade (inclusive). */
  from: number;
  /** Upper bound (exclusive); null for the top band. */
  to: number | null;
  passed: boolean;
}

/**
 * The marks range that actually earns each grade once the pass mark is
 * applied (gradeFor's rules): bands entirely below the pass mark can't be
 * reached, the lowest passing band starts at the pass mark, and everything
 * below it fails.
 */
export function gradeRanges(scale: GradingScale, passPercentage: number): GradeRange[] {
  const passing = scale.bands.slice(0, -1);
  const failing = scale.bands[scale.bands.length - 1];
  const rows: GradeRange[] = [];
  passing.forEach((b, i) => {
    const to = i === 0 ? null : passing[i - 1].min;
    const from = i === passing.length - 1 ? passPercentage : Math.max(b.min, passPercentage);
    if (to !== null && to <= from) return;
    rows.push({ grade: b.grade, label: b.label, points: b.points, from, to, passed: true });
  });
  if (passPercentage > 0) rows.push({ grade: failing.grade, label: failing.label, points: failing.points, from: 0, to: passPercentage, passed: false });
  return rows;
}
