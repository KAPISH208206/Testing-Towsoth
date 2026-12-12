import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  attendanceStanding,
  formatGradeValue,
  gradeFor,
  gradeRanges,
  subjectPercentage,
  weightedAverage,
  type GradingScale,
} from './grading.ts';

const CGPA10: GradingScale = {
  id: 'cgpa10',
  name: '10-point CGPA',
  short: 'CGPA',
  termShort: 'SGPA',
  maxPoints: 10,
  usesPoints: true,
  bands: [
    { min: 90, grade: 'O', points: 10, label: 'Outstanding' },
    { min: 80, grade: 'A+', points: 9, label: 'Excellent' },
    { min: 70, grade: 'A', points: 8, label: 'Very Good' },
    { min: 60, grade: 'B+', points: 7, label: 'Good' },
    { min: 50, grade: 'B', points: 6, label: 'Above Average' },
    { min: 45, grade: 'C', points: 5, label: 'Average' },
    { min: 40, grade: 'P', points: 4, label: 'Pass' },
    { min: 0, grade: 'F', points: 0, label: 'Fail' },
  ],
};

const PERCENTAGE: GradingScale = {
  id: 'percentage',
  name: 'Percentage',
  short: '%',
  termShort: '%',
  maxPoints: 100,
  usesPoints: false,
  bands: [
    { min: 90, grade: 'A+', points: null, label: 'Distinction' },
    { min: 75, grade: 'A', points: null, label: 'First' },
    { min: 60, grade: 'B', points: null, label: 'Second' },
    { min: 33, grade: 'C', points: null, label: 'Pass' },
    { min: 0, grade: 'F', points: null, label: 'Fail' },
  ],
};

describe('grading service', () => {
  it('enforces passPercentage over band minimums in gradeFor', () => {
    assert.equal(gradeFor(39.9, CGPA10, 40)?.grade, 'F');
    assert.equal(gradeFor(39.9, CGPA10, 40)?.passed, false);
    assert.equal(gradeFor(40, CGPA10, 40)?.grade, 'P');
    assert.equal(gradeFor(40, CGPA10, 40)?.passed, true);
    assert.equal(gradeFor(40, CGPA10, 40)?.points, 4);
    assert.equal(gradeFor(46, CGPA10, 50)?.grade, 'F');
    assert.equal(gradeFor(46, CGPA10, 50)?.passed, false);
    assert.equal(gradeFor(null, CGPA10, 40), null);
  });

  it('computes subjectPercentage using weights or equal weights when 0', () => {
    assert.equal(subjectPercentage([]), null);
    assert.equal(subjectPercentage([{ percentage: null }]), null);
    assert.equal(subjectPercentage([{ percentage: 80 }, { percentage: 60 }]), 70);
    assert.equal(
      subjectPercentage([
        { percentage: 90, weightage: 75 },
        { percentage: 50, weightage: 25 },
      ]),
      80
    );
  });

  it('computes credit-weighted average and skips zero-credit subjects', () => {
    const res = weightedAverage(
      [
        { percentage: 92, credits: 4 },
        { percentage: 72, credits: 2 },
        { percentage: 10, credits: 0 },
      ],
      CGPA10,
      40
    );
    assert.equal(res.credits, 6);
    assert.equal(res.value, 9.33);

    const pct = weightedAverage([{ percentage: 80, credits: 3 }], PERCENTAGE, 33);
    assert.equal(pct.value, 80);
    assert.equal(formatGradeValue(pct.value, PERCENTAGE), '80.0%');
    assert.equal(formatGradeValue(res.value, CGPA10), '9.33');
  });

  it('computes exact attendance standing (Late counts, Excused ignored)', () => {
    assert.equal(attendanceStanding({ present: 0, late: 0, absent: 0 }, 75).percentage, null);
    const ok = attendanceStanding({ present: 14, late: 2, absent: 4 }, 75);
    assert.equal(ok.percentage, 80);
    assert.equal(ok.meetsMinimum, true);
    assert.equal(ok.canMiss, 1);
    assert.equal(ok.mustAttend, 0);

    const low = attendanceStanding({ present: 6, late: 0, absent: 4 }, 75);
    assert.equal(low.percentage, 60);
    assert.equal(low.meetsMinimum, false);
    assert.equal(low.mustAttend, 6);
  });

  it('adjusts gradeRanges when passPercentage hides lower bands', () => {
    const ranges = gradeRanges(CGPA10, 50);
    assert.equal(ranges.some((r) => r.grade === 'P' || r.grade === 'C'), false);
    const failBand = ranges.find((r) => r.grade === 'F');
    assert.equal(failBand?.from, 0);
    assert.equal(failBand?.to, 50);
    assert.equal(failBand?.passed, false);
  });
});
