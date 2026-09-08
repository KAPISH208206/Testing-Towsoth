import { useState } from 'react';
import { Plus, ChevronRight, Edit2, Users } from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import type { PageKey } from '../../types/navigation';

interface AcademicStructureProps {
  onNavigate?: (page: PageKey) => void;
}

export function AcademicStructure({ onNavigate }: AcademicStructureProps) {
  const { streams, batches, subjects, faculty, subjectAssignments, students } = useData();
  const [expandedStreams, setExpandedStreams] = useState<string[]>(streams[0] ? [streams[0].id] : []);
  const [expandedBatches, setExpandedBatches] = useState<string[]>([]);

  const toggleStream = (id: string) => {
    setExpandedStreams(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]);
  };

  const toggleBatch = (id: string) => {
    setExpandedBatches(prev => prev.includes(id) ? prev.filter(b => b !== id) : [...prev, id]);
  };

  const facultyNameFor = (subjectId: string, batchId: string): string => {
    const assignment = subjectAssignments.find((a) => a.subjectId === subjectId && a.batchId === batchId);
    if (!assignment) return 'Not Assigned';
    const f = faculty.find((fac) => fac.id === assignment.facultyId);
    return f?.name || 'Not Assigned';
  };

  const totalSubjects = batches.reduce(
    (acc, b) => acc + subjects.filter((s) => s.batchId === b.id || s.batchId === null).length,
    0
  );
  const totalCapacity = batches.reduce((acc, b) => acc + b.capacity, 0);
  const totalEnrolled = students.length;
  const enrollmentRate = totalCapacity > 0 ? Math.round((totalEnrolled / totalCapacity) * 100) : 0;

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-[20px] text-[#111827] mb-1">Academic Structure</h1>
          <p className="text-[13px] text-[#6b7280]">Browse streams, batches, and subjects — manage each from its dedicated page</p>
        </div>
        <button
          onClick={() => onNavigate?.('streams')}
          className="px-4 py-2 bg-[#111827] text-white text-[13px] hover:bg-[#374151] transition-colors flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Add Stream
        </button>
      </div>

      {/* Stats — all real */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Total Streams</p>
          <p className="text-[28px] text-[#111827]">{streams.length}</p>
        </div>
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Active Batches</p>
          <p className="text-[28px] text-[#111827]">{batches.filter((b) => b.status === 'Active').length}</p>
        </div>
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Total Subjects</p>
          <p className="text-[28px] text-[#111827]">{totalSubjects}</p>
        </div>
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Enrollment Rate</p>
          <p className="text-[28px] text-[#111827]">{enrollmentRate}%</p>
        </div>
      </div>

      {/* Hierarchical Structure — real, drilling into real Stream -> Batch -> Subject data */}
      <div className="bg-white border border-[#d1d5db]">
        {streams.length === 0 && (
          <p className="px-6 py-8 text-center text-[13px] text-[#9ca3af]">No streams yet.</p>
        )}
        {streams.map((stream) => {
          const streamBatches = batches.filter((b) => b.streamId === stream.id);
          return (
            <div key={stream.id} className="border-b border-[#e5e7eb] last:border-b-0">
              <div
                className="px-6 py-4 flex items-center justify-between hover:bg-[#f9fafb] cursor-pointer"
                onClick={() => toggleStream(stream.id)}
              >
                <div className="flex items-center gap-4">
                  <ChevronRight
                    className={`w-5 h-5 text-[#6b7280] transition-transform ${
                      expandedStreams.includes(stream.id) ? 'rotate-90' : ''
                    }`}
                  />
                  <div>
                    <h3 className="text-[15px] text-[#111827]">{stream.name}</h3>
                    <p className="text-[12px] text-[#6b7280] mt-0.5">Code: {stream.code}</p>
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <p className="text-[12px] text-[#6b7280]">Batches</p>
                    <p className="text-[15px] text-[#111827]">{streamBatches.length}</p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); onNavigate?.('streams'); }}
                    className="px-3 py-1.5 border border-[#d1d5db] hover:bg-white transition-colors"
                    title="Edit this stream"
                  >
                    <Edit2 className="w-4 h-4 text-[#6b7280]" />
                  </button>
                </div>
              </div>

              {expandedStreams.includes(stream.id) && (
                <div className="bg-[#f9fafb]">
                  {streamBatches.length === 0 && (
                    <p className="px-6 pl-16 py-3 text-[12px] text-[#9ca3af]">No batches under this stream yet.</p>
                  )}
                  {streamBatches.map((batch) => {
                    const batchSubjects = subjects.filter((s) => s.batchId === batch.id || s.batchId === null);
                    const enrolled = students.filter((s) => s.batchId === batch.id).length;
                    return (
                      <div key={batch.id} className="border-t border-[#e5e7eb]">
                        <div
                          className="px-6 pl-16 py-3 flex items-center justify-between hover:bg-[#f3f4f6] cursor-pointer"
                          onClick={() => toggleBatch(batch.id)}
                        >
                          <div className="flex items-center gap-4">
                            <ChevronRight
                              className={`w-4 h-4 text-[#6b7280] transition-transform ${
                                expandedBatches.includes(batch.id) ? 'rotate-90' : ''
                              }`}
                            />
                            <div>
                              <p className="text-[14px] text-[#111827]">{batch.name} ({batch.academicYear})</p>
                              <div className="flex items-center gap-4 mt-1">
                                <span className="text-[11px] text-[#6b7280]">
                                  <Users className="w-3 h-3 inline mr-1" />
                                  {enrolled}/{batch.capacity}
                                </span>
                                <span className="text-[11px] text-[#6b7280]">{batchSubjects.length} subjects</span>
                              </div>
                            </div>
                          </div>
                          <button
                            onClick={(e) => { e.stopPropagation(); onNavigate?.('batches'); }}
                            className="px-3 py-1.5 border border-[#d1d5db] hover:bg-white transition-colors text-[12px]"
                          >
                            Manage
                          </button>
                        </div>

                        {expandedBatches.includes(batch.id) && (
                          <div className="bg-white border-t border-[#e5e7eb]">
                            {batchSubjects.length === 0 ? (
                              <p className="px-6 pl-24 py-3 text-[12px] text-[#9ca3af]">No subjects assigned to this batch yet.</p>
                            ) : (
                              <table className="w-full">
                                <thead className="bg-[#f9fafb] border-b border-[#e5e7eb]">
                                  <tr>
                                    <th className="px-6 pl-24 py-2 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Subject</th>
                                    <th className="px-6 py-2 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Code</th>
                                    <th className="px-6 py-2 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Faculty</th>
                                    <th className="px-6 py-2 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Credits</th>
                                    <th className="px-6 py-2 text-right text-[11px] text-[#6b7280] uppercase tracking-wider">Actions</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {batchSubjects.map((subject) => {
                                    const facultyName = facultyNameFor(subject.id, batch.id);
                                    return (
                                      <tr key={subject.id} className="border-b border-[#e5e7eb] hover:bg-[#f9fafb]">
                                        <td className="px-6 pl-24 py-3 text-[13px] text-[#374151]">{subject.name}</td>
                                        <td className="px-6 py-3 text-[13px] text-[#374151]">{subject.code}</td>
                                        <td className="px-6 py-3 text-[13px] text-[#374151]">
                                          <span className={facultyName === 'Not Assigned' ? 'text-[#dc2626]' : ''}>{facultyName}</span>
                                        </td>
                                        <td className="px-6 py-3 text-[13px] text-[#374151]">{subject.credits}</td>
                                        <td className="px-6 py-3 text-right">
                                          <button
                                            onClick={() => onNavigate?.('faculty')}
                                            className="text-[12px] text-[#3b82f6] hover:underline"
                                          >
                                            Assign Faculty
                                          </button>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <div className="px-6 pl-16 py-3">
                    <button
                      onClick={() => onNavigate?.('batches')}
                      className="text-[13px] text-[#3b82f6] hover:underline flex items-center gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      Add Batch
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
