import { useMemo } from 'react';
import { Users, UserCheck, Calendar, Award, AlertTriangle, BookOpen, Target } from 'lucide-react';
import { useData } from '../../contexts/DataContext';

// Same passing-threshold convention as Analytics.tsx (Phase 26) — no
// per-institution configurable value exists yet.
const PASSING_THRESHOLD_PCT = 40;

export function StudentDashboard() {
  const {
    students,
    batches,
    assessments,
    assessmentMarks,
    recentActivity,
    getStudentGPA,
    getStudentAttendance,
    getStudentRiskLevel,
  } = useData();

  const { avgAttendance, avgGPA, highRiskCount, activeCount } = useMemo(() => {
    if (students.length === 0) return { avgAttendance: 0, avgGPA: 0, highRiskCount: 0, activeCount: 0 };
    let attSum = 0, gpaSum = 0, high = 0, active = 0;
    for (const s of students) {
      attSum += getStudentAttendance(s.id);
      gpaSum += getStudentGPA(s.id);
      if (getStudentRiskLevel(s.id) === 'High') high++;
      if (s.status === 'Active') active++;
    }
    return {
      avgAttendance: attSum / students.length,
      avgGPA: gpaSum / students.length,
      highRiskCount: high,
      activeCount: active,
    };
  }, [students, getStudentAttendance, getStudentGPA, getStudentRiskLevel]);

  // Real assessment completion — % of (student x assessment) pairs in
  // each batch that actually have a submitted mark.
  const { completionRate, passRate } = useMemo(() => {
    if (assessments.length === 0 || assessmentMarks.length === 0) return { completionRate: null, passRate: null };
    const assessmentById = new Map(assessments.map((a) => [a.id, a]));
    let expectedTotal = 0;
    for (const a of assessments) {
      const batchStudentCount = students.filter((s) => s.batchId === a.batchId).length;
      expectedTotal += batchStudentCount;
    }
    const completion = expectedTotal > 0 ? (assessmentMarks.length / expectedTotal) * 100 : null;

    let passCount = 0, counted = 0;
    for (const m of assessmentMarks) {
      const a = assessmentById.get(m.assessmentId);
      if (!a || a.totalMarks === 0) continue;
      counted++;
      if ((m.marksObtained / a.totalMarks) * 100 >= PASSING_THRESHOLD_PCT) passCount++;
    }
    return {
      completionRate: completion !== null ? Math.min(100, completion) : null,
      passRate: counted > 0 ? (passCount / counted) * 100 : null,
    };
  }, [assessments, assessmentMarks, students]);

  const batchPerformance = useMemo(
    () =>
      batches.map((batch) => {
        const batchStudents = students.filter((s) => s.batchId === batch.id);
        const gpa = batchStudents.length ? batchStudents.reduce((sum, s) => sum + getStudentGPA(s.id), 0) / batchStudents.length : 0;
        const attendance = batchStudents.length
          ? batchStudents.reduce((sum, s) => sum + getStudentAttendance(s.id), 0) / batchStudents.length
          : 0;
        const atRisk = batchStudents.filter((s) => getStudentRiskLevel(s.id) === 'High').length;
        return { id: batch.id, name: batch.name, students: batchStudents.length, avgGPA: gpa, attendance, atRisk };
      }),
    [batches, students, getStudentGPA, getStudentAttendance, getStudentRiskLevel]
  );

  // Real alerts — the same institution-scoped audit feed as the main
  // Dashboard (Phase 14), filtered to warning/error entries so this
  // section reflects things that genuinely need attention rather than
  // every routine action.
  const realAlerts = useMemo(
    () => recentActivity.filter((a) => a.status !== 'success').slice(0, 6),
    [recentActivity]
  );

  const summaryStats = [
    { label: 'Total Students', value: students.length.toLocaleString(), icon: Users, description: 'All enrolled students' },
    { label: 'Active Students', value: activeCount.toLocaleString(), icon: UserCheck, description: 'Currently active' },
    { label: 'Average Attendance', value: `${avgAttendance.toFixed(1)}%`, icon: Calendar, description: 'Overall attendance' },
    { label: 'Average GPA', value: avgGPA.toFixed(1), icon: Award, description: 'Overall performance' },
    { label: 'Students at Risk', value: highRiskCount.toLocaleString(), icon: AlertTriangle, description: 'Require attention', isRisk: true },
  ];

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-[20px] text-[#111827] mb-1">Student Dashboard</h1>
        <p className="text-[13px] text-[#6b7280]">
          Real-time monitoring of student performance, attendance, and engagement
        </p>
      </div>

      {/* Summary Cards — real, no fabricated trend deltas (no historical time-series exists to compute a real one, same limitation as Analytics.tsx) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
        {summaryStats.map((stat) => (
          <div
            key={stat.label}
            className={`bg-white border p-6 ${stat.isRisk ? 'border-[#f59e0b]' : 'border-[#d1d5db]'}`}
          >
            <div className="w-12 h-12 bg-[#f3f4f6] flex items-center justify-center mb-4">
              <stat.icon className={`w-6 h-6 ${stat.isRisk ? 'text-[#dc2626]' : 'text-[#374151]'}`} />
            </div>
            <div className={`text-[32px] mb-1 leading-none ${stat.isRisk ? 'text-[#dc2626]' : 'text-[#111827]'}`}>
              {stat.value}
            </div>
            <div className="text-[12px] text-[#374151] mb-1">{stat.label}</div>
            <div className="text-[11px] text-[#9ca3af]">{stat.description}</div>
          </div>
        ))}
      </div>

      {/* Performance Metrics — real; "Engagement Score" and "Academic Insights Generated" removed (no real backing for either anywhere in this system) */}
      <div className="mb-8">
        <h2 className="text-[16px] text-[#111827] mb-4">Performance Metrics</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-[#d1d5db] p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-[#f3f4f6] flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-[#374151]" />
              </div>
              <div className="text-[11px] text-[#6b7280] uppercase tracking-wider">Assessment Completion</div>
            </div>
            <div className="text-[28px] text-[#111827] leading-none">
              {completionRate !== null ? `${completionRate.toFixed(1)}%` : '—'}
            </div>
            {completionRate === null && <p className="text-[11px] text-[#9ca3af] mt-1">No assessments yet</p>}
          </div>
          <div className="bg-white border border-[#d1d5db] p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-[#f3f4f6] flex items-center justify-center">
                <Target className="w-5 h-5 text-[#374151]" />
              </div>
              <div className="text-[11px] text-[#6b7280] uppercase tracking-wider">Pass Rate</div>
            </div>
            <div className="text-[28px] text-[#111827] leading-none">
              {passRate !== null ? `${passRate.toFixed(1)}%` : '—'}
            </div>
            {passRate === null && <p className="text-[11px] text-[#9ca3af] mt-1">No graded assessments yet</p>}
          </div>
        </div>
      </div>

      {/* Batch Performance & Recent Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Batch Performance Table — real */}
        <div className="lg:col-span-2 bg-white border border-[#d1d5db]">
          <div className="p-5 border-b border-[#e5e7eb]">
            <h2 className="text-[15px] text-[#111827]">Batch Performance Overview</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#e5e7eb]">
                  <th className="text-left text-[11px] text-[#6b7280] uppercase tracking-wider px-5 py-3">Batch</th>
                  <th className="text-center text-[11px] text-[#6b7280] uppercase tracking-wider px-5 py-3">Students</th>
                  <th className="text-center text-[11px] text-[#6b7280] uppercase tracking-wider px-5 py-3">Avg GPA</th>
                  <th className="text-center text-[11px] text-[#6b7280] uppercase tracking-wider px-5 py-3">Attendance</th>
                  <th className="text-center text-[11px] text-[#6b7280] uppercase tracking-wider px-5 py-3">At Risk</th>
                </tr>
              </thead>
              <tbody>
                {batchPerformance.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-[13px] text-[#9ca3af]">No batches yet.</td>
                  </tr>
                )}
                {batchPerformance.map((batch) => (
                  <tr key={batch.id} className="border-b border-[#e5e7eb] hover:bg-[#f9fafb]">
                    <td className="px-5 py-3 text-[13px] text-[#111827]">{batch.name}</td>
                    <td className="px-5 py-3 text-[13px] text-[#374151] text-center">{batch.students}</td>
                    <td className="px-5 py-3 text-center">
                      <span className={`text-[13px] ${batch.avgGPA >= 8.0 ? 'text-[#059669]' : batch.avgGPA >= 7.5 ? 'text-[#d97706]' : 'text-[#dc2626]'}`}>
                        {batch.avgGPA.toFixed(1)}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-center">
                      <span className={`text-[13px] ${batch.attendance >= 87 ? 'text-[#059669]' : batch.attendance >= 85 ? 'text-[#d97706]' : 'text-[#dc2626]'}`}>
                        {batch.attendance.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-5 py-3 text-center">
                      <span className={`text-[13px] ${batch.atRisk === 0 ? 'text-[#059669]' : batch.atRisk <= 2 ? 'text-[#d97706]' : 'text-[#dc2626]'}`}>
                        {batch.atRisk}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Alerts — real, same institution-scoped audit feed as the main Dashboard (Phase 14), filtered to non-success entries */}
        <div className="bg-white border border-[#d1d5db]">
          <div className="p-5 border-b border-[#e5e7eb]">
            <h2 className="text-[15px] text-[#111827]">Recent Alerts</h2>
          </div>
          <div className="p-5">
            {realAlerts.length === 0 ? (
              <p className="text-[13px] text-[#9ca3af]">No alerts right now.</p>
            ) : (
              <div className="space-y-4">
                {realAlerts.map((alert) => (
                  <div key={alert.id} className="flex gap-3">
                    <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${alert.status === 'error' ? 'bg-[#dc2626]' : 'bg-[#d97706]'}`}></div>
                    <div>
                      <p className="text-[13px] text-[#111827] mb-1">{alert.user} — {alert.action}</p>
                      <p className="text-[11px] text-[#9ca3af]">{new Date(alert.timestamp).toLocaleString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
