import { useMemo, useState } from 'react';
import { AlertTriangle, Sparkles } from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { adminApi } from '../../services/apiClient';
import { toCsv } from '../../../services/csv';
import { averageOf, formatMetric } from '../../utils/calculations';

// A student needs at least this % of an assessment's total marks to count
// as a pass — no passing-threshold field exists on Assessment yet, so
// this is a reasonable, clearly-labeled default rather than a per-
// institution configurable value.
const PASSING_THRESHOLD_PCT = 40;

export function Analytics() {
  const { students, batches, subjects, assessments, assessmentMarks, getStudentGPA, getStudentAttendance, getStudentRiskLevel } = useData();

  const [aiInsights, setAiInsights] = useState<string[]>([]);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsGeneratedAt, setInsightsGeneratedAt] = useState<Date | null>(null);
  const [insightsError, setInsightsError] = useState<string | null>(null);

  // Institutional KPIs — real averages across every real student.
  const { institutionalGPA, avgAttendance, highRiskCount, mediumRiskCount } = useMemo(() => {
    // Averages cover only students with graded work / marked attendance.
    let high = 0, medium = 0;
    for (const s of students) {
      const risk = getStudentRiskLevel(s.id);
      if (risk === 'High') high++;
      if (risk === 'Medium') medium++;
    }
    return {
      institutionalGPA: averageOf(students.map((s) => getStudentGPA(s.id))),
      avgAttendance: averageOf(students.map((s) => getStudentAttendance(s.id))),
      highRiskCount: high,
      mediumRiskCount: medium,
    };
  }, [students, getStudentGPA, getStudentAttendance, getStudentRiskLevel]);

  // Real pass rate — % of actual submitted marks that clear the passing
  // threshold. null (not 0%) when no marks exist yet, so the UI can be
  // honest about "no data" vs. "everyone failed."
  const passRate = useMemo(() => {
    if (assessmentMarks.length === 0) return null;
    const assessmentById = new Map(assessments.map((a) => [a.id, a]));
    let passCount = 0, counted = 0;
    for (const m of assessmentMarks) {
      const a = assessmentById.get(m.assessmentId);
      if (!a || a.totalMarks === 0) continue;
      counted++;
      if ((m.marksObtained / a.totalMarks) * 100 >= PASSING_THRESHOLD_PCT) passCount++;
    }
    return counted > 0 ? (passCount / counted) * 100 : null;
  }, [assessmentMarks, assessments]);

  // Real batch performance — real GPA/attendance averaged per batch.
  const batchPerformance = useMemo(
    () =>
      batches.map((batch) => {
        const batchStudents = students.filter((s) => s.batchId === batch.id);
        const gpa = averageOf(batchStudents.map((s) => getStudentGPA(s.id)));
        const attendance = averageOf(batchStudents.map((s) => getStudentAttendance(s.id)));
        return { id: batch.id, name: batch.name, gpa, attendance, studentCount: batchStudents.length };
      }),
    [batches, students, getStudentGPA, getStudentAttendance]
  );

  // Real subject-wise performance — real enrollment count, real avg
  // score and pass rate from actual submitted AssessmentMarks.
  const subjectPerformance = useMemo(
    () =>
      subjects.map((subject) => {
        const enrolledCount = subject.batchId
          ? students.filter((s) => s.batchId === subject.batchId).length
          : students.filter((s) => {
              const b = batches.find((bt) => bt.id === s.batchId);
              return b?.streamId === subject.streamId;
            }).length;

        const subjectAssessmentIds = assessments.filter((a) => a.subjectId === subject.id).map((a) => a.id);
        const assessmentById = new Map(assessments.map((a) => [a.id, a]));
        const relevantMarks = assessmentMarks.filter((m) => subjectAssessmentIds.includes(m.assessmentId));

        let avgScore: number | null = null;
        let subjectPassRate: number | null = null;
        if (relevantMarks.length > 0) {
          const pcts = relevantMarks
            .map((m) => {
              const a = assessmentById.get(m.assessmentId);
              return a && a.totalMarks > 0 ? (m.marksObtained / a.totalMarks) * 100 : null;
            })
            .filter((p): p is number => p !== null);
          if (pcts.length > 0) {
            avgScore = pcts.reduce((sum, p) => sum + p, 0) / pcts.length;
            subjectPassRate = (pcts.filter((p) => p >= PASSING_THRESHOLD_PCT).length / pcts.length) * 100;
          }
        }

        return { id: subject.id, name: subject.name, code: subject.code, enrolledCount, avgScore, passRate: subjectPassRate };
      }),
    [subjects, students, batches, assessments, assessmentMarks]
  );

  // On demand only: every generation is a paid AI call (and rate-limited per user).
  const generateInsights = () => {
    setInsightsLoading(true);
    setInsightsError(null);
    adminApi
      .post<{ data: { insights: string[] } }>('/data/analytics-insights', {
        totalStudents: students.length,
        highRiskCount,
        mediumRiskCount,
        batchPerformance: batchPerformance.map((b) => ({ name: b.name, gpa: b.gpa, attendance: b.attendance })),
        subjectPerformance: subjectPerformance
          .filter((s) => s.avgScore !== null)
          .map((s) => ({ name: s.name, avgScore: s.avgScore as number, passRate: s.passRate as number })),
      })
      .then((res) => {
        setAiInsights(res.data.insights);
        setInsightsGeneratedAt(new Date());
      })
      .catch((err) => {
        setInsightsError(err instanceof Error ? err.message : 'Failed to generate insights.');
      })
      .finally(() => {
        setInsightsLoading(false);
      });
  };

  const handleExport = () => {
    const headers = ['Subject', 'Code', 'Enrolled', 'Avg Score', 'Pass Rate'];
    const rows = subjectPerformance.map((s) => [
      s.name,
      s.code,
      s.enrolledCount,
      s.avgScore !== null ? `${s.avgScore.toFixed(1)}%` : 'No data',
      s.passRate !== null ? `${s.passRate.toFixed(1)}%` : 'No data',
    ]);
    const csv = toCsv([headers, ...rows]);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `analytics-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-[20px] text-[#111827] mb-1">Performance & Analytics</h1>
        <p className="text-[13px] text-[#6b7280]">Real institutional analytics, with on-demand AI-generated insights</p>
      </div>

      {/* KPIs — real, no fabricated trend deltas (no historical time-series exists to compute a real one) */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Institutional GPA</p>
          <p className="text-[28px] text-[#111827]">{formatMetric(institutionalGPA, 2)}</p>
        </div>
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Avg. Attendance</p>
          <p className="text-[28px] text-[#111827]">{formatMetric(avgAttendance, 1, '%')}</p>
        </div>
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Pass Rate</p>
          <p className="text-[28px] text-[#111827]">{passRate !== null ? `${passRate.toFixed(1)}%` : '—'}</p>
          {passRate === null && <p className="text-[10px] text-[#9ca3af] mt-1">No graded assessments yet</p>}
        </div>
      </div>

      {/* Main Analytics */}
      <div className="grid grid-cols-3 gap-6 mb-6">
        {/* Batch Performance — real */}
        <div className="col-span-2 bg-white border border-[#d1d5db] p-6">
          <h2 className="text-[15px] text-[#111827] mb-4">Batch Performance Comparison</h2>
          {batchPerformance.length === 0 ? (
            <p className="text-[13px] text-[#9ca3af]">No batches yet.</p>
          ) : (
            <div className="space-y-3">
              {batchPerformance.map((batch) => (
                <div key={batch.id} className="border border-[#e5e7eb] p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[14px] text-[#111827]">{batch.name}</span>
                    <span className="text-[13px] text-[#6b7280]">GPA: {formatMetric(batch.gpa)} • {batch.studentCount} students</span>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-[#6b7280] mb-1">
                      <span>Attendance</span>
                      <span>{formatMetric(batch.attendance, 1, '%')}</span>
                    </div>
                    <div className="h-2 bg-[#e5e7eb]">
                      <div className="h-full bg-[#3b82f6]" style={{ width: `${Math.min(100, batch.attendance ?? 0)}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* AI Insights — real, generated on-demand from the real numbers above */}
        <div className="bg-white border border-[#d1d5db] p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-[15px] text-[#111827] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#3b82f6]" />
              AI Insights
            </h2>
            <button
              onClick={generateInsights}
              disabled={insightsLoading || students.length === 0}
              className="px-3 py-1.5 text-[12px] border border-[#d1d5db] text-[#111827] hover:bg-[#f9fafb] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {insightsLoading ? 'Generating…' : insightsGeneratedAt ? 'Regenerate' : 'Generate insights'}
            </button>
          </div>
          {insightsLoading && <p className="text-[13px] text-[#9ca3af]">Analyzing real institutional data…</p>}
          {!insightsLoading && insightsError && <p role="alert" className="text-[13px] text-[#dc2626]">{insightsError}</p>}
          {!insightsLoading && !insightsError && !insightsGeneratedAt && (
            <p className="text-[13px] text-[#9ca3af]">
              {students.length === 0 ? 'Add students first — there is nothing to analyze yet.' : 'Generate short, specific insights from the numbers on this page.'}
            </p>
          )}
          {!insightsLoading && !insightsError && insightsGeneratedAt && aiInsights.length === 0 && (
            <p className="text-[13px] text-[#9ca3af]">No insights were returned. Try again once more data is recorded.</p>
          )}
          {!insightsLoading && !insightsError && aiInsights.length > 0 && (
            <div className="space-y-4">
              {aiInsights.map((insight, i) => (
                <div key={i} className="border-l-2 border-[#3b82f6] pl-4 py-2">
                  <div className="flex items-start gap-2 mb-1">
                    <AlertTriangle className="w-4 h-4 text-[#3b82f6] shrink-0 mt-0.5" />
                  </div>
                  <p className="text-[13px] text-[#374151]">{insight}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Subject-wise Performance — real */}
      <div className="bg-white border border-[#d1d5db] p-6 mb-6">
        <h2 className="text-[15px] text-[#111827] mb-4">Subject-wise Performance</h2>
        {subjectPerformance.length === 0 ? (
          <p className="text-[13px] text-[#9ca3af]">No subjects yet.</p>
        ) : (
          <table className="w-full">
            <thead className="bg-[#f9fafb] border-b border-[#d1d5db]">
              <tr>
                <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Subject</th>
                <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Code</th>
                <th className="px-4 py-3 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Students</th>
                <th className="px-4 py-3 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Avg. Score</th>
                <th className="px-4 py-3 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Pass Rate</th>
              </tr>
            </thead>
            <tbody>
              {subjectPerformance.map((subject) => (
                <tr key={subject.id} className="border-b border-[#e5e7eb] hover:bg-[#f9fafb]">
                  <td className="px-4 py-3 text-[13px] text-[#374151]">{subject.name}</td>
                  <td className="px-4 py-3 text-[13px] text-[#6b7280]">{subject.code}</td>
                  <td className="px-4 py-3 text-center text-[13px] text-[#374151]">{subject.enrolledCount}</td>
                  <td className="px-4 py-3 text-center text-[13px] text-[#374151]">
                    {subject.avgScore !== null ? `${subject.avgScore.toFixed(0)}%` : '—'}
                  </td>
                  <td className="px-4 py-3 text-center text-[13px] text-[#374151]">
                    {subject.passRate !== null ? `${subject.passRate.toFixed(0)}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Export */}
      <div className="flex justify-end">
        <button
          onClick={handleExport}
          className="px-4 py-2 border border-[#d1d5db] hover:bg-[#f9fafb] transition-colors text-[13px] text-[#374151]"
        >
          Export Full Report
        </button>
      </div>
    </div>
  );
}
