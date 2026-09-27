import { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import { useFacultyData } from '../../contexts/FacultyDataContext';

export function FacultyReportsPage() {
  const { subjects, students, assessments, isLoading } = useFacultyData();

  const batchReports = useMemo(() => {
    const batchIds = Array.from(new Set(subjects.map((s) => s.batchId)));
    return batchIds.map((batchId) => {
      const batchName = subjects.find((s) => s.batchId === batchId)?.batchName || 'Unknown batch';
      const batchStudents = students.filter((s) => s.batchId === batchId);
      const batchAssessments = assessments.filter((a) => a.batchId === batchId && a.status === 'Published');
      const totalSubmissions = batchAssessments.reduce((sum, a) => sum + a.submittedCount, 0);
      const totalPossible = batchAssessments.reduce((sum, a) => sum + a.totalStudents, 0);
      const completionRate = totalPossible > 0 ? Math.round((totalSubmissions / totalPossible) * 100) : 0;

      return {
        batchId,
        batchName,
        studentCount: batchStudents.length,
        assessmentCount: batchAssessments.length,
        completionRate,
      };
    });
  }, [subjects, students, assessments]);

  const subjectReports = useMemo(() => {
    return subjects.map((s) => {
      const subjectAssessments = assessments.filter((a) => a.subjectId === s.subjectId && a.batchId === s.batchId);
      return {
        key: s.assignmentId,
        subjectName: s.subjectName,
        batchName: s.batchName,
        assessmentCount: subjectAssessments.length,
        publishedCount: subjectAssessments.filter((a) => a.status === 'Published').length,
      };
    });
  }, [subjects, assessments]);

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-[20px] text-[#111827] mb-1 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-[#374151]" />
          Reports
        </h1>
        <p className="text-[13px] text-[#6b7280]">Real completion and coverage stats for your batches and subjects</p>
      </div>

      {isLoading ? (
        <p className="text-[13px] text-[#9ca3af]">Loading…</p>
      ) : (
        <>
          <div className="bg-white border border-[#d1d5db] mb-6">
            <div className="px-5 py-4 border-b border-[#e5e7eb]">
              <h2 className="text-[15px] text-[#111827]">By Batch</h2>
            </div>
            {batchReports.length === 0 ? (
              <p className="px-5 py-8 text-[13px] text-[#9ca3af] text-center">No batches assigned yet.</p>
            ) : (
              <div className="overflow-x-auto">
              <table className="w-full min-w-[480px]">
                <thead className="bg-[#f9fafb] border-b border-[#e5e7eb]">
                  <tr>
                    <th className="px-4 py-2.5 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Batch</th>
                    <th className="px-4 py-2.5 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Students</th>
                    <th className="px-4 py-2.5 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Assessments</th>
                    <th className="px-4 py-2.5 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Completion Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {batchReports.map((b) => (
                    <tr key={b.batchId} className="border-b border-[#e5e7eb] last:border-b-0">
                      <td className="px-4 py-3 text-[13px] text-[#111827]">{b.batchName}</td>
                      <td className="px-4 py-3 text-center text-[13px] text-[#374151]">{b.studentCount}</td>
                      <td className="px-4 py-3 text-center text-[13px] text-[#374151]">{b.assessmentCount}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`text-[13px] ${
                          b.completionRate >= 80 ? 'text-[#059669]' : b.completionRate >= 50 ? 'text-[#d97706]' : 'text-[#dc2626]'
                        }`}>
                          {b.assessmentCount > 0 ? `${b.completionRate}%` : '—'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            )}
          </div>

          <div className="bg-white border border-[#d1d5db]">
            <div className="px-5 py-4 border-b border-[#e5e7eb]">
              <h2 className="text-[15px] text-[#111827]">By Subject</h2>
            </div>
            {subjectReports.length === 0 ? (
              <p className="px-5 py-8 text-[13px] text-[#9ca3af] text-center">No subjects assigned yet.</p>
            ) : (
              <div className="overflow-x-auto">
              <table className="w-full min-w-[480px]">
                <thead className="bg-[#f9fafb] border-b border-[#e5e7eb]">
                  <tr>
                    <th className="px-4 py-2.5 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Subject</th>
                    <th className="px-4 py-2.5 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Batch</th>
                    <th className="px-4 py-2.5 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Assessments</th>
                    <th className="px-4 py-2.5 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Published</th>
                  </tr>
                </thead>
                <tbody>
                  {subjectReports.map((s) => (
                    <tr key={s.key} className="border-b border-[#e5e7eb] last:border-b-0">
                      <td className="px-4 py-3 text-[13px] text-[#111827]">{s.subjectName}</td>
                      <td className="px-4 py-3 text-[13px] text-[#6b7280]">{s.batchName}</td>
                      <td className="px-4 py-3 text-center text-[13px] text-[#374151]">{s.assessmentCount}</td>
                      <td className="px-4 py-3 text-center text-[13px] text-[#374151]">{s.publishedCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
