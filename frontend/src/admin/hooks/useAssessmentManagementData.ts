import { useMemo, useState } from 'react';
import { useData } from '../contexts/DataContext';
import type { FilterConfig } from '../components/filters/FilterBar';

export type GradingState = 'not-started' | 'partial' | 'complete';

export interface AssessmentRow {
  id: string;
  name: string;
  type: string;
  status: string;
  subjectName: string;
  subjectCode: string;
  batchName: string;
  date: string;
  totalMarks: number;
  weightage: number;
  graded: number;
  batchSize: number;
  grading: GradingState;
  averagePct: number | null;
  createdByName: string | null;
}

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Institution assessments (created by faculty) joined with real marks and batch sizes. */
export function useAssessmentManagementData() {
  const { assessments, assessmentMarks, subjects, batches, students, faculty } = useData();
  const [activeFilters, setActiveFilters] = useState<Record<string, any>>({});

  const rows = useMemo<AssessmentRow[]>(() => {
    const subjectById = new Map(subjects.map((s) => [s.id, s]));
    const batchById = new Map(batches.map((b) => [b.id, b]));
    const facultyById = new Map(faculty.map((f) => [f.id, f.name]));
    const batchSize = new Map<string, number>();
    for (const s of students) if (s.status === 'Active') batchSize.set(s.batchId, (batchSize.get(s.batchId) ?? 0) + 1);
    const marksByAssessment = new Map<string, number[]>();
    for (const m of assessmentMarks) {
      const list = marksByAssessment.get(m.assessmentId) ?? [];
      list.push(m.marksObtained);
      marksByAssessment.set(m.assessmentId, list);
    }

    return assessments
      .map((a) => {
        const marks = marksByAssessment.get(a.id) ?? [];
        const size = batchSize.get(a.batchId) ?? 0;
        const subject = subjectById.get(a.subjectId);
        return {
          id: a.id,
          name: a.name,
          type: a.type,
          status: a.status ?? 'Published',
          subjectName: subject?.name ?? 'Unknown subject',
          subjectCode: subject?.code ?? '',
          batchName: batchById.get(a.batchId)?.name ?? 'Unknown batch',
          date: a.date,
          totalMarks: a.totalMarks,
          weightage: a.weightage,
          graded: marks.length,
          batchSize: size,
          grading: marks.length === 0 ? 'not-started' : size > 0 && marks.length >= size ? 'complete' : 'partial',
          averagePct: marks.length && a.totalMarks
            ? round1((marks.reduce((sum, v) => sum + v, 0) / marks.length / a.totalMarks) * 100)
            : null,
          createdByName: a.createdBy ? facultyById.get(a.createdBy) ?? null : null,
        } satisfies AssessmentRow;
      })
      .sort((x, y) => y.date.localeCompare(x.date));
  }, [assessments, assessmentMarks, subjects, batches, students, faculty]);

  const filterConfigs = useMemo<FilterConfig[]>(() => {
    const unique = (values: string[]) => [...new Set(values)].sort().map((v) => ({ label: v, value: v }));
    return [
      { id: 'search', label: 'Search', type: 'search', placeholder: 'Search assessments…' },
      { id: 'subject', label: 'Subject', type: 'dropdown', options: unique(rows.map((r) => r.subjectName)) },
      { id: 'batch', label: 'Batch', type: 'dropdown', options: unique(rows.map((r) => r.batchName)) },
      { id: 'assessmentType', label: 'Type', type: 'multiselect', options: unique(rows.map((r) => r.type)) },
      {
        id: 'schedule', label: 'Schedule', type: 'dropdown',
        options: [{ label: 'Past', value: 'past' }, { label: 'Today', value: 'today' }, { label: 'Upcoming', value: 'upcoming' }],
      },
      {
        id: 'grading', label: 'Grading', type: 'dropdown',
        options: [{ label: 'Not started', value: 'not-started' }, { label: 'Partially graded', value: 'partial' }, { label: 'Fully graded', value: 'complete' }],
      },
    ];
  }, [rows]);

  const filteredAssessments = useMemo(() => {
    const today = todayIso();
    const search = String(activeFilters.search ?? '').trim().toLowerCase();
    return rows.filter((r) => {
      if (activeFilters.subject && r.subjectName !== activeFilters.subject) return false;
      if (activeFilters.batch && r.batchName !== activeFilters.batch) return false;
      if (Array.isArray(activeFilters.assessmentType) && activeFilters.assessmentType.length > 0 && !activeFilters.assessmentType.includes(r.type)) return false;
      if (activeFilters.schedule === 'past' && r.date >= today) return false;
      if (activeFilters.schedule === 'today' && r.date !== today) return false;
      if (activeFilters.schedule === 'upcoming' && r.date < today) return false;
      if (activeFilters.grading && r.grading !== activeFilters.grading) return false;
      if (search && !`${r.name} ${r.subjectName} ${r.subjectCode} ${r.batchName} ${r.type}`.toLowerCase().includes(search)) return false;
      return true;
    });
  }, [rows, activeFilters]);

  const stats = useMemo(() => {
    const today = todayIso();
    const gradedRows = rows.filter((r) => r.averagePct !== null);
    const allPcts: number[] = [];
    const totalById = new Map(assessments.map((a) => [a.id, a.totalMarks]));
    for (const m of assessmentMarks) {
      const total = totalById.get(m.assessmentId);
      if (total) allPcts.push((m.marksObtained / total) * 100);
    }
    const buckets = [
      { label: 'Below 40%', min: 0, max: 40 },
      { label: '40–59%', min: 40, max: 60 },
      { label: '60–79%', min: 60, max: 80 },
      { label: '80% and above', min: 80, max: Infinity },
    ].map((b) => ({ label: b.label, count: allPcts.filter((p) => p >= b.min && p < b.max).length }));
    const byType = new Map<string, number>();
    for (const r of rows) byType.set(r.type, (byType.get(r.type) ?? 0) + 1);

    return {
      total: rows.length,
      upcoming: rows.filter((r) => r.date >= today).length,
      fullyGraded: rows.filter((r) => r.grading === 'complete').length,
      awaitingMarks: rows.filter((r) => r.date < today && r.grading !== 'complete').length,
      averagePct: gradedRows.length ? round1(allPcts.reduce((s, p) => s + p, 0) / allPcts.length) : null,
      marksRecorded: allPcts.length,
      scoreBuckets: buckets,
      byType: [...byType.entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count),
    };
  }, [rows, assessments, assessmentMarks]);

  return {
    activeFilters,
    setActiveFilters,
    assessments: rows,
    filteredAssessments,
    filterConfigs,
    stats,
  };
}
