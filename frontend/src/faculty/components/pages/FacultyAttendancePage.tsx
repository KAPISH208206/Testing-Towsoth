import { useEffect, useState } from 'react';
import { useFacultyData } from '../../contexts/FacultyDataContext';
import { useToast } from '../../contexts/ToastContext';

export function FacultyAttendancePage() {
  const { subjects, getAttendance, markAttendance } = useFacultyData();
  const { success, error } = useToast();

  const [selectedAssignment, setSelectedAssignment] = useState(subjects[0]?.assignmentId || '');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [roster, setRoster] = useState<{ studentId: string; name: string; rollNo: string; status: string | null }[]>([]);
  const [isLoadingRoster, setIsLoadingRoster] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const assignment = subjects.find((s) => s.assignmentId === selectedAssignment);

  useEffect(() => {
    if (subjects.length > 0 && !selectedAssignment) {
      setSelectedAssignment(subjects[0].assignmentId);
    }
  }, [subjects, selectedAssignment]);

  useEffect(() => {
    if (!assignment) return;
    setIsLoadingRoster(true);
    getAttendance(assignment.batchId, assignment.subjectId, date)
      .then(setRoster)
      .finally(() => setIsLoadingRoster(false));
  }, [assignment?.batchId, assignment?.subjectId, date]);

  const setStatus = (studentId: string, status: string) => {
    setRoster((prev) => prev.map((r) => (r.studentId === studentId ? { ...r, status } : r)));
  };

  const handleSave = async () => {
    if (!assignment) return;
    setIsSaving(true);
    try {
      await markAttendance(
        assignment.batchId,
        assignment.subjectId,
        date,
        roster.filter((r) => r.status).map((r) => ({ studentId: r.studentId, status: r.status! }))
      );
      success('Attendance saved');
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to save attendance.');
    } finally {
      setIsSaving(false);
    }
  };

  if (subjects.length === 0) {
    return (
      <div className="p-6">
        <h1 className="text-[20px] text-[#111827] mb-1">Attendance</h1>
        <div className="bg-white border border-[#d1d5db] py-16 text-center mt-6">
          <p className="text-[14px] text-[#6b7280]">You need to be assigned a subject before marking attendance</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-[20px] text-[#111827] mb-1">Attendance</h1>
        <p className="text-[13px] text-[#6b7280]">Mark attendance for your batches</p>
      </div>

      <div className="flex gap-3 mb-6">
        <select
          value={selectedAssignment}
          onChange={(e) => setSelectedAssignment(e.target.value)}
          className="px-3 py-2 border border-[#d1d5db] text-[13px] focus:outline-none focus:border-[#374151]"
        >
          {subjects.map((s) => (
            <option key={s.assignmentId} value={s.assignmentId}>
              {s.subjectName} — {s.batchName}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="px-3 py-2 border border-[#d1d5db] text-[13px] focus:outline-none focus:border-[#374151]"
        />
      </div>

      {isLoadingRoster ? (
        <p className="text-[13px] text-[#9ca3af]">Loading roster…</p>
      ) : roster.length === 0 ? (
        <p className="text-[13px] text-[#9ca3af]">No students in this batch.</p>
      ) : (
        <div className="bg-white border border-[#d1d5db]">
          {roster.map((r) => (
            <div key={r.studentId} className="flex items-center justify-between px-4 py-3 border-b border-[#e5e7eb] last:border-b-0">
              <div>
                <p className="text-[13px] text-[#111827]">{r.name}</p>
                <p className="text-[11px] text-[#6b7280]">{r.rollNo}</p>
              </div>
              <div className="flex gap-1.5">
                {['Present', 'Absent', 'Late', 'Excused'].map((opt) => (
                  <button
                    key={opt}
                    onClick={() => setStatus(r.studentId, opt)}
                    className={`px-2.5 py-1 text-[11px] border ${
                      r.status === opt
                        ? 'bg-[#111827] text-white border-[#111827]'
                        : 'bg-white text-[#374151] border-[#d1d5db] hover:bg-[#f9fafb]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {roster.length > 0 && (
        <div className="mt-4 flex justify-end">
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="px-4 py-2 bg-[#111827] text-white text-[13px] hover:bg-[#374151] disabled:opacity-60"
          >
            {isSaving ? 'Saving…' : 'Save Attendance'}
          </button>
        </div>
      )}
    </div>
  );
}
