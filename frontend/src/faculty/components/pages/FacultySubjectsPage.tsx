import { useState } from 'react';
import { BookOpen, Users } from 'lucide-react';
import { useFacultyData } from '../../contexts/FacultyDataContext';

export function FacultySubjectsPage() {
  const { subjects, students, isLoading } = useFacultyData();
  const [expandedAssignment, setExpandedAssignment] = useState<string | null>(null);

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-[20px] text-[#111827] mb-1 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#374151]" />
          My Subjects
        </h1>
        <p className="text-[13px] text-[#6b7280]">Subjects and batches you're assigned to teach</p>
      </div>

      {isLoading ? (
        <p className="text-[13px] text-[#9ca3af]">Loading…</p>
      ) : subjects.length === 0 ? (
        <div className="bg-white border border-[#d1d5db] py-16 text-center">
          <p className="text-[14px] text-[#6b7280]">No subjects assigned yet</p>
          <p className="text-[12px] text-[#9ca3af] mt-1">Your institution admin will assign subjects to you</p>
        </div>
      ) : (
        <div className="space-y-3">
          {subjects.map((s) => {
            const batchStudents = students.filter((st) => st.batchId === s.batchId);
            const isExpanded = expandedAssignment === s.assignmentId;
            return (
              <div key={s.assignmentId} className="bg-white border border-[#d1d5db]">
                <button
                  onClick={() => setExpandedAssignment(isExpanded ? null : s.assignmentId)}
                  className="w-full px-5 py-4 flex items-center justify-between hover:bg-[#f9fafb] transition-colors"
                >
                  <div className="text-left">
                    <p className="text-[14px] text-[#111827]">{s.subjectName}</p>
                    <p className="text-[12px] text-[#6b7280] mt-0.5">
                      {s.batchName} · {s.subjectCode} · {s.academicYear}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-[12px] text-[#6b7280]">
                    <Users className="w-4 h-4" />
                    {batchStudents.length}
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-[#e5e7eb]">
                    {batchStudents.length === 0 ? (
                      <p className="px-5 py-4 text-[12px] text-[#9ca3af]">No students enrolled in this batch yet.</p>
                    ) : (
                      <table className="w-full">
                        <thead className="bg-[#f9fafb]">
                          <tr>
                            <th className="px-5 py-2 text-left text-[10px] text-[#6b7280] uppercase tracking-wider">Student</th>
                            <th className="px-5 py-2 text-left text-[10px] text-[#6b7280] uppercase tracking-wider">Roll No</th>
                            <th className="px-5 py-2 text-left text-[10px] text-[#6b7280] uppercase tracking-wider">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {batchStudents.map((st) => (
                            <tr key={st.id} className="border-t border-[#f3f4f6]">
                              <td className="px-5 py-2.5 text-[13px] text-[#111827]">{st.name}</td>
                              <td className="px-5 py-2.5 text-[13px] text-[#6b7280]">{st.rollNo}</td>
                              <td className="px-5 py-2.5">
                                <span className={`text-[11px] px-2 py-0.5 ${
                                  st.status === 'Active' ? 'bg-[#d1fae5] text-[#065f46]' : 'bg-[#f3f4f6] text-[#6b7280]'
                                }`}>
                                  {st.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
