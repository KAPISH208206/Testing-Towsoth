import { ClipboardCheck, Users, BookOpen, CheckCircle, AlertCircle } from 'lucide-react';
import { useFacultyData } from '../../contexts/FacultyDataContext';
import { useSession } from '../../../auth/SessionContext';
import type { FacultyPageKey } from '../../types/navigation';

interface Props {
  onNavigate: (page: FacultyPageKey) => void;
}

export function FacultyDashboardPage({ onNavigate }: Props) {
  const { session } = useSession();
  const { subjects, students, assessments, isLoading, error } = useFacultyData();

  const activeStudents = students.filter((s) => s.status === 'Active').length;
  const uniqueBatches = new Set(subjects.map((s) => s.batchId)).size;
  const pendingGrading = assessments.filter((a) => a.submittedCount < a.totalStudents && a.status === 'Published');
  const publishedAssessments = assessments.filter((a) => a.status === 'Published');

  const stats = [
    { label: 'Subjects Teaching', value: subjects.length, icon: BookOpen },
    { label: 'Total Students', value: students.length, icon: Users },
    { label: 'Active Students', value: activeStudents, icon: CheckCircle },
    { label: 'Batches', value: uniqueBatches, icon: Users },
  ];

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-[20px] text-[#111827] mb-1">Welcome back, {session.name}</h1>
        <p className="text-[13px] text-[#6b7280]">Here's what needs your attention today</p>
      </div>

      {error && (
        <div className="mb-4 text-[13px] text-red-700 bg-red-50 border border-red-200 px-4 py-2.5">
          ⚠️ {error}
        </div>
      )}

      {isLoading ? (
        <p className="text-[13px] text-[#9ca3af]">Loading your dashboard…</p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {stats.map((s) => (
              <div key={s.label} className="bg-white border border-[#d1d5db] p-4">
                <div className="flex items-center gap-2 mb-2">
                  <s.icon className="w-4 h-4 text-[#6b7280]" />
                  <span className="text-[11px] text-[#6b7280] uppercase tracking-wider">{s.label}</span>
                </div>
                <div className="text-[26px] text-[#111827]">{s.value}</div>
              </div>
            ))}
          </div>

          {pendingGrading.length > 0 && (
            <button
              onClick={() => onNavigate('assessments')}
              className="w-full text-left mb-6 bg-[#fef3c7] border border-[#fbbf24] p-4 flex items-center gap-3 cursor-pointer hover:bg-[#fde68a] transition-colors"
            >
              <ClipboardCheck className="w-5 h-5 text-[#92400e] flex-shrink-0" />
              <div>
                <p className="text-[13px] text-[#92400e] font-medium">
                  {pendingGrading.length} assessment{pendingGrading.length !== 1 ? 's' : ''} awaiting grading
                </p>
                <p className="text-[11px] text-[#92400e]">Open Assessments &amp; Grading to enter marks</p>
              </div>
            </button>
          )}

          {subjects.length === 0 && (
            <div className="bg-white border border-[#d1d5db] py-16 text-center">
              <AlertCircle className="w-8 h-8 text-[#9ca3af] mx-auto mb-3" />
              <p className="text-[14px] text-[#6b7280]">You haven't been assigned any subjects yet</p>
              <p className="text-[12px] text-[#9ca3af] mt-1">Your institution admin will assign subjects to you</p>
            </div>
          )}

          {subjects.length > 0 && (
            <div className="bg-white border border-[#d1d5db]">
              <div className="px-5 py-4 border-b border-[#e5e7eb]">
                <h2 className="text-[15px] text-[#111827]">My Subjects</h2>
              </div>
              <div className="divide-y divide-[#e5e7eb]">
                {subjects.map((s) => (
                  <div key={s.assignmentId} className="px-5 py-3 flex items-center justify-between">
                    <div>
                      <p className="text-[13px] text-[#111827]">{s.subjectName}</p>
                      <p className="text-[11px] text-[#6b7280]">{s.batchName} · {s.academicYear}</p>
                    </div>
                    <span className="text-[11px] text-[#6b7280]">{s.subjectCode}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {publishedAssessments.length > 0 && (
            <div className="bg-white border border-[#d1d5db] mt-6">
              <div className="px-5 py-4 border-b border-[#e5e7eb]">
                <h2 className="text-[15px] text-[#111827]">Recent Assessments</h2>
              </div>
              <div className="divide-y divide-[#e5e7eb]">
                {publishedAssessments.slice(0, 5).map((a) => (
                  <div key={a.id} className="px-5 py-3 flex items-center justify-between">
                    <div>
                      <p className="text-[13px] text-[#111827]">{a.name}</p>
                      <p className="text-[11px] text-[#6b7280]">{a.date}</p>
                    </div>
                    <span className="text-[11px] text-[#374151]">
                      {a.submittedCount}/{a.totalStudents} graded
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
