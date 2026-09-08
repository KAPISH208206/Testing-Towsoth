import { useState, useEffect, useMemo } from 'react';
import { X, BookOpen, Trash2 } from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';

interface AssignSubjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  facultyId: string;
  facultyName: string;
}

export function AssignSubjectModal({ isOpen, onClose, facultyId, facultyName }: AssignSubjectModalProps) {
  const {
    batches,
    subjects,
    getSubjectsByBatch,
    getBatchById,
    getSubjectById,
    subjectAssignments,
    createSubjectAssignment,
    deleteSubjectAssignmentRecord,
  } = useData();
  const { success, error } = useToast();

  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  // Subjects available for the currently-selected batch — mirrors the same
  // cascading batch → subject pattern AddFacultyModal already uses.
  const availableSubjects = useMemo(
    () => (selectedBatchId ? getSubjectsByBatch(selectedBatchId) : subjects),
    [selectedBatchId, getSubjectsByBatch, subjects]
  );

  // Reset the subject choice if it's no longer valid for the selected batch
  useEffect(() => {
    if (selectedSubjectId && !availableSubjects.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId('');
    }
  }, [availableSubjects, selectedSubjectId]);

  const currentAssignments = useMemo(
    () => subjectAssignments.filter((a) => a.facultyId === facultyId),
    [subjectAssignments, facultyId]
  );

  const handleClose = () => {
    if (isSubmitting) return;
    setSelectedBatchId('');
    setSelectedSubjectId('');
    onClose();
  };

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isSubmitting) handleClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleEsc);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = 'unset';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isSubmitting]);

  if (!isOpen) return null;

  const handleAssign = async () => {
    if (!selectedBatchId || !selectedSubjectId) {
      error('Select a batch and a subject to assign.');
      return;
    }
    setIsSubmitting(true);
    try {
      await createSubjectAssignment({ subjectId: selectedSubjectId, facultyId, batchId: selectedBatchId });
      success('Subject assigned successfully');
      setSelectedBatchId('');
      setSelectedSubjectId('');
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to assign subject');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemove = async (assignmentId: string) => {
    setRemovingId(assignmentId);
    try {
      await deleteSubjectAssignmentRecord(assignmentId);
      success('Assignment removed');
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to remove assignment');
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-[100] backdrop-blur-sm" onClick={handleClose} />

      <div className="fixed inset-0 z-[101] flex items-center justify-center p-4">
        <div
          className="bg-white w-full max-w-2xl max-h-[90vh] overflow-auto shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="sticky top-0 bg-white border-b border-[#e5e7eb] px-6 py-4 flex items-center justify-between z-10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-[#f3f4f6] flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-[#6b7280]" />
              </div>
              <div>
                <h2 className="text-[15px] text-[#111827]">Subject Assignments</h2>
                <p className="text-[11px] text-[#6b7280]">{facultyName}</p>
              </div>
            </div>
            <button onClick={handleClose} disabled={isSubmitting} className="p-2 hover:bg-[#f3f4f6] transition-colors disabled:opacity-50" aria-label="Close">
              <X className="w-5 h-5 text-[#6b7280]" />
            </button>
          </div>

          <div className="p-6 space-y-6">
            {/* Current assignments */}
            <div>
              <h3 className="text-[13px] text-[#111827] mb-3">Currently Teaching</h3>
              {currentAssignments.length === 0 ? (
                <p className="text-[12px] text-[#9ca3af] bg-[#f9fafb] border border-[#e5e7eb] px-4 py-3">
                  No subjects assigned yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {currentAssignments.map((assignment) => {
                    const subject = getSubjectById(assignment.subjectId);
                    const batch = getBatchById(assignment.batchId);
                    return (
                      <div
                        key={assignment.id}
                        className="flex items-center justify-between border border-[#e5e7eb] px-4 py-2.5"
                      >
                        <div>
                          <p className="text-[13px] text-[#111827]">{subject?.name || 'Unknown subject'}</p>
                          <p className="text-[11px] text-[#6b7280]">{batch?.name || 'Unknown batch'}</p>
                        </div>
                        <button
                          onClick={() => handleRemove(assignment.id)}
                          disabled={removingId === assignment.id}
                          className="p-2 text-[#dc2626] hover:bg-[#fee2e2] transition-colors disabled:opacity-50"
                          aria-label={`Remove ${subject?.name || 'subject'} assignment`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Assign new */}
            <div className="border-t border-[#e5e7eb] pt-6">
              <h3 className="text-[13px] text-[#111827] mb-3">Assign a New Subject</h3>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-[11px] text-[#6b7280] uppercase tracking-wider mb-1">Batch</label>
                  <select
                    value={selectedBatchId}
                    onChange={(e) => setSelectedBatchId(e.target.value)}
                    className="w-full px-3 py-2 border border-[#d1d5db] text-[13px] focus:outline-none focus:border-[#374151]"
                  >
                    <option value="">Select a batch</option>
                    {batches.map((batch) => (
                      <option key={batch.id} value={batch.id}>{batch.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[#6b7280] uppercase tracking-wider mb-1">Subject</label>
                  <select
                    value={selectedSubjectId}
                    onChange={(e) => setSelectedSubjectId(e.target.value)}
                    disabled={!selectedBatchId}
                    className="w-full px-3 py-2 border border-[#d1d5db] text-[13px] focus:outline-none focus:border-[#374151] disabled:bg-[#f9fafb] disabled:text-[#9ca3af]"
                  >
                    <option value="">{selectedBatchId ? 'Select a subject' : 'Select a batch first'}</option>
                    {availableSubjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>{subject.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                onClick={handleAssign}
                disabled={isSubmitting || !selectedBatchId || !selectedSubjectId}
                className="w-full px-4 py-2.5 bg-[#111827] text-white text-[13px] font-normal hover:bg-[#374151] hover:font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Assigning…' : 'Assign Subject'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
