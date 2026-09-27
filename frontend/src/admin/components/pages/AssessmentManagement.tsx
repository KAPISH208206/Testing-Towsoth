import { Calendar, Users, Info } from 'lucide-react';
import { FilterBar } from '../filters/FilterBar';
import { useAssessmentManagementData, type GradingState } from '../../hooks/useAssessmentManagementData';

const GRADING_STYLE: Record<GradingState, { label: string; className: string }> = {
  complete: { label: 'Fully graded', className: 'bg-[#d1fae5] border-[#86efac] text-[#059669]' },
  partial: { label: 'Partially graded', className: 'bg-[#fef3c7] border-[#fcd34d] text-[#b45309]' },
  'not-started': { label: 'Not graded', className: 'bg-[#f3f4f6] border-[#d1d5db] text-[#6b7280]' },
};

const formatDate = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

/** Every assessment in the institution, with real grading progress and scores. */
export function AssessmentManagement() {
  const { setActiveFilters, assessments, filteredAssessments, filterConfigs, stats } = useAssessmentManagementData();

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-[20px] text-[#111827] mb-1">Assessment Management</h1>
        <p className="text-[13px] text-[#6b7280]">Every assessment in your institution, with grading progress and scores</p>
      </div>

      <div className="flex items-start gap-2 mb-6 px-4 py-3 bg-[#eff6ff] border border-[#bfdbfe] text-[12px] text-[#1e3a8a]">
        <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
        <span>
          Assessments are created and graded by the faculty member assigned to the subject and batch, from the Faculty portal.
          To assign a faculty member to a subject and batch, open Faculty → Faculty Management and click their row.
        </span>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        {[
          { label: 'Total Assessments', value: stats.total },
          { label: 'Upcoming', value: stats.upcoming },
          { label: 'Fully Graded', value: stats.fullyGraded },
          { label: 'Average Score', value: stats.averagePct === null ? '—' : `${stats.averagePct}%` },
          { label: 'Past, Awaiting Marks', value: stats.awaitingMarks, warn: stats.awaitingMarks > 0 },
        ].map((s) => (
          <div key={s.label} className="bg-white border border-[#d1d5db] p-4">
            <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">{s.label}</p>
            <p className={`text-[28px] ${s.warn ? 'text-[#d97706]' : 'text-[#111827]'}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <FilterBar
        filters={filterConfigs}
        onFiltersChange={setActiveFilters}
        resultCount={filteredAssessments.length}
        totalCount={assessments.length}
        storageKey="assessment-filters-v2"
      />

      {/* Assessment List */}
      <div className="bg-white border border-[#d1d5db] mb-6">
        {filteredAssessments.length === 0 ? (
          <div className="py-16 text-center">
            {assessments.length === 0 ? (
              <>
                <p className="text-[15px] text-[#6b7280] mb-2">No assessments yet</p>
                <p className="text-[13px] text-[#9ca3af]">They appear here as soon as faculty create them.</p>
              </>
            ) : (
              <>
                <p className="text-[15px] text-[#6b7280] mb-2">No assessments match your filters</p>
                <p className="text-[13px] text-[#9ca3af]">Try adjusting or clearing your filters to see more results</p>
              </>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead className="bg-[#f9fafb] border-b border-[#d1d5db]">
                <tr>
                  <th className="px-5 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Assessment</th>
                  <th className="px-5 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Subject</th>
                  <th className="px-5 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Batch</th>
                  <th className="px-5 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Date</th>
                  <th className="px-5 py-3 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Marks</th>
                  <th className="px-5 py-3 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Graded</th>
                  <th className="px-5 py-3 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Average</th>
                  <th className="px-5 py-3 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredAssessments.map((a) => (
                  <tr key={a.id} className="border-b border-[#e5e7eb] hover:bg-[#f9fafb] transition-colors">
                    <td className="px-5 py-4 align-middle">
                      <p className="text-[13px] text-[#111827] truncate max-w-[260px]" title={a.name}>{a.name}</p>
                      <p className="text-[11px] text-[#6b7280]">{a.type}{a.createdByName ? ` · by ${a.createdByName}` : ''}</p>
                    </td>
                    <td className="px-5 py-4 align-middle">
                      <span className="text-[13px] text-[#374151] block truncate max-w-[180px]" title={a.subjectName}>
                        {a.subjectName}{a.subjectCode ? ` (${a.subjectCode})` : ''}
                      </span>
                    </td>
                    <td className="px-5 py-4 align-middle text-[13px] text-[#374151] whitespace-nowrap">{a.batchName}</td>
                    <td className="px-5 py-4 align-middle">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-[#6b7280] flex-shrink-0" />
                        <span className="text-[13px] text-[#374151] whitespace-nowrap">{formatDate(a.date)}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 align-middle text-center">
                      <p className="text-[13px] text-[#374151]">{a.totalMarks}</p>
                      {a.weightage > 0 && <p className="text-[11px] text-[#6b7280]">{a.weightage}% weight</p>}
                    </td>
                    <td className="px-5 py-4 align-middle">
                      <div className="flex items-center justify-center gap-2">
                        <Users className="w-4 h-4 text-[#6b7280] flex-shrink-0" />
                        <span className="text-[13px] text-[#374151] whitespace-nowrap">{a.graded}/{a.batchSize}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 align-middle text-center text-[13px] text-[#374151]">
                      {a.averagePct === null ? '—' : `${a.averagePct}%`}
                    </td>
                    <td className="px-5 py-4 align-middle">
                      <div className="flex items-center justify-center">
                        <span className={`inline-block px-2.5 py-1 text-[11px] border whitespace-nowrap ${GRADING_STYLE[a.grading].className}`}>
                          {a.status === 'Draft' ? 'Draft' : GRADING_STYLE[a.grading].label}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bottom Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#d1d5db] p-6">
          <h2 className="text-[15px] text-[#111827] mb-4">Assessments by Type</h2>
          {stats.byType.length === 0 ? (
            <p className="text-[13px] text-[#6b7280]">No assessments yet.</p>
          ) : (
            <div className="space-y-3">
              {stats.byType.map((t) => (
                <div key={t.type}>
                  <div className="flex justify-between mb-1.5">
                    <span className="text-[13px] text-[#374151]">{t.type}</span>
                    <span className="text-[13px] text-[#6b7280]">{t.count}</span>
                  </div>
                  <div className="h-2 bg-[#e5e7eb]">
                    <div className="h-full bg-[#111827]" style={{ width: `${(t.count / stats.total) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#d1d5db] p-6">
          <h2 className="text-[15px] text-[#111827] mb-1">Score Distribution</h2>
          <p className="text-[11px] text-[#9ca3af] mb-4">{stats.marksRecorded} mark{stats.marksRecorded === 1 ? '' : 's'} recorded</p>
          {stats.marksRecorded === 0 ? (
            <p className="text-[13px] text-[#6b7280]">No marks recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {stats.scoreBuckets.map((b, i) => (
                <div key={b.label}>
                  <div className="flex justify-between mb-1.5">
                    <span className="text-[13px] text-[#374151]">{b.label}</span>
                    <span className="text-[13px] text-[#6b7280]">{b.count}</span>
                  </div>
                  <div className="h-2 bg-[#e5e7eb]">
                    <div
                      className={`h-full ${['bg-[#dc2626]', 'bg-[#d97706]', 'bg-[#2563eb]', 'bg-[#059669]'][i]}`}
                      style={{ width: `${(b.count / stats.marksRecorded) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
