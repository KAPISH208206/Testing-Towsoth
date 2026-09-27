// Grading scales and the maths every result on the platform goes through:
// a subject's final percentage from its assessments, the grade and grade
// points for that percentage, and the credit-weighted average across
// subjects (SGPA per term, CGPA overall). The admin panel and the student
// app both read their scale from here (the bands are sent with the
// institution profile), so a grade is worked out the same way everywhere.

// Bands are highest first; `min` is the lowest percentage for the band.
const GRADING_SCALES = {
  cgpa10: {
    id: "cgpa10",
    name: "10-point CGPA",
    short: "CGPA",
    termShort: "SGPA",
    maxPoints: 10,
    usesPoints: true,
    // UGC choice-based credit system letter grades.
    bands: [
      { min: 90, grade: "O", points: 10, label: "Outstanding" },
      { min: 80, grade: "A+", points: 9, label: "Excellent" },
      { min: 70, grade: "A", points: 8, label: "Very good" },
      { min: 60, grade: "B+", points: 7, label: "Good" },
      { min: 50, grade: "B", points: 6, label: "Above average" },
      { min: 45, grade: "C", points: 5, label: "Average" },
      { min: 40, grade: "P", points: 4, label: "Pass" },
      { min: 0, grade: "F", points: 0, label: "Fail" },
    ],
  },
  gpa4: {
    id: "gpa4",
    name: "4-point GPA",
    short: "GPA",
    termShort: "Term GPA",
    maxPoints: 4,
    usesPoints: true,
    bands: [
      { min: 93, grade: "A", points: 4.0, label: "Excellent" },
      { min: 90, grade: "A-", points: 3.7, label: "Excellent" },
      { min: 87, grade: "B+", points: 3.3, label: "Good" },
      { min: 83, grade: "B", points: 3.0, label: "Good" },
      { min: 80, grade: "B-", points: 2.7, label: "Good" },
      { min: 77, grade: "C+", points: 2.3, label: "Satisfactory" },
      { min: 73, grade: "C", points: 2.0, label: "Satisfactory" },
      { min: 70, grade: "C-", points: 1.7, label: "Satisfactory" },
      { min: 67, grade: "D+", points: 1.3, label: "Poor" },
      { min: 60, grade: "D", points: 1.0, label: "Poor" },
      { min: 0, grade: "F", points: 0, label: "Fail" },
    ],
  },
  percentage: {
    id: "percentage",
    name: "Percentage with grades",
    short: "Overall %",
    termShort: "Term %",
    maxPoints: 100,
    usesPoints: false,
    bands: [
      { min: 90, grade: "A+", points: null, label: "Outstanding" },
      { min: 80, grade: "A", points: null, label: "Excellent" },
      { min: 70, grade: "B", points: null, label: "Very good" },
      { min: 60, grade: "C", points: null, label: "Good" },
      { min: 50, grade: "D", points: null, label: "Satisfactory" },
      { min: 40, grade: "E", points: null, label: "Pass" },
      { min: 0, grade: "F", points: null, label: "Fail" },
    ],
  },
};

const GRADING_SCALE_IDS = Object.keys(GRADING_SCALES);

const round = (n, digits = 2) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

/**
 * Grade for a percentage. Below the pass mark is always the failing band;
 * at or above it, the highest passing band reached — and a pass mark set
 * below the scale's lowest passing band still earns that band.
 */
const gradeFor = (percentage, scaleId, passPercentage) => {
  const scale = GRADING_SCALES[scaleId] || GRADING_SCALES.percentage;
  if (typeof percentage !== "number" || !Number.isFinite(percentage)) return null;
  const failing = scale.bands[scale.bands.length - 1];
  const passing = scale.bands.slice(0, -1);
  if (percentage < passPercentage) return { ...failing, passed: false };
  const band = passing.find((b) => percentage >= b.min) || passing[passing.length - 1];
  return { ...band, passed: true };
};

/**
 * Final percentage in one subject from its graded assessments. Each
 * assessment counts by its weightage, normalised over the ones graded so
 * far; when none of them carries a weightage they count equally.
 * `items` = [{ percentage, weightage }]. Null when nothing is graded.
 */
const subjectPercentage = (items) => {
  const graded = items.filter((i) => typeof i.percentage === "number" && Number.isFinite(i.percentage));
  if (!graded.length) return null;
  const totalWeight = graded.reduce((s, i) => s + (i.weightage > 0 ? i.weightage : 0), 0);
  const value = totalWeight > 0
    ? graded.reduce((s, i) => s + i.percentage * (i.weightage > 0 ? i.weightage : 0), 0) / totalWeight
    : graded.reduce((s, i) => s + i.percentage, 0) / graded.length;
  return round(value, 2);
};

/**
 * Credit-weighted average over subjects that have a result. On a points
 * scale this is the GPA (SGPA/CGPA); on the percentage scale it is the
 * overall percentage. `subjects` = [{ percentage, credits }].
 */
const weightedAverage = (subjects, scaleId, passPercentage) => {
  const scale = GRADING_SCALES[scaleId] || GRADING_SCALES.percentage;
  let credits = 0;
  let pointsSum = 0;
  let pctSum = 0;
  for (const s of subjects) {
    // A zero-credit (non-credit / audit) subject shows its own grade but
    // doesn't count towards the average.
    if (typeof s.percentage !== "number" || !(s.credits > 0)) continue;
    const c = s.credits;
    const g = gradeFor(s.percentage, scale.id, passPercentage);
    credits += c;
    pctSum += s.percentage * c;
    pointsSum += (scale.usesPoints ? g.points : 0) * c;
  }
  if (!credits) return { value: null, percentage: null, credits: 0 };
  return {
    value: scale.usesPoints ? round(pointsSum / credits, 2) : round(pctSum / credits, 1),
    percentage: round(pctSum / credits, 1),
    credits,
  };
};

/**
 * Attendance standing against the institution's minimum. Late counts as
 * attended; excused classes are left out of the requirement entirely.
 * Returns how many more classes can be missed while staying at the
 * minimum, or how many must be attended in a row to get back to it.
 */
const attendanceStanding = ({ present = 0, late = 0, absent = 0 }, minimumPercent) => {
  const attended = present + late;
  const counted = attended + absent;
  if (!counted) return { percentage: null, meetsMinimum: null, canMiss: null, mustAttend: null };
  const pct = round((attended / counted) * 100, 1);
  // Whole-number minimum, so everything below is exact integer maths.
  const p = Math.round(minimumPercent);
  if (p <= 0) return { percentage: pct, meetsMinimum: true, canMiss: null, mustAttend: 0 };
  if (100 * attended >= p * counted) {
    // Largest k with 100·attended ≥ p·(counted + k).
    const canMiss = Math.floor((100 * attended - p * counted) / p);
    return { percentage: pct, meetsMinimum: true, canMiss, mustAttend: 0 };
  }
  if (p >= 100) return { percentage: pct, meetsMinimum: false, canMiss: 0, mustAttend: null };
  // Smallest k with 100·(attended + k) ≥ p·(counted + k).
  const mustAttend = Math.ceil((p * counted - 100 * attended) / (100 - p));
  return { percentage: pct, meetsMinimum: false, canMiss: 0, mustAttend };
};

/** The scale as the clients need it (bands included). */
const describeScale = (scaleId) => {
  const scale = GRADING_SCALES[scaleId] || GRADING_SCALES.percentage;
  return {
    id: scale.id,
    name: scale.name,
    short: scale.short,
    termShort: scale.termShort,
    maxPoints: scale.maxPoints,
    usesPoints: scale.usesPoints,
    bands: scale.bands.map((b) => ({ ...b })),
  };
};

module.exports = {
  GRADING_SCALES,
  GRADING_SCALE_IDS,
  gradeFor,
  subjectPercentage,
  weightedAverage,
  attendanceStanding,
  describeScale,
};
