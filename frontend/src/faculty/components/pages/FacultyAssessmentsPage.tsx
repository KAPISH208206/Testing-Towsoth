import { useMemo, useState } from 'react';
import { ArrowLeft, Save } from 'lucide-react';
import { useFacultyData, type FacultyAssessment } from '../../contexts/FacultyDataContext';
import { useToast } from '../../contexts/ToastContext';
import { assessmentTypeLabel, useInstitutionProfile } from '../../../services/institutionProfile';

export function FacultyAssessmentsPage() {
  const { assessments, students, subjects, submitMarks, createAssessment, isLoading } = useFacultyData();
  const { profile } = useInstitutionProfile();
  const { success, error } = useToast();
  const [gradingAssessment, setGradingAssessment] = useState<FacultyAssessment | null>(null);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newAssignmentId, setNewAssignmentId] = useState('');
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('Quiz');
  const [newTotalMarks, setNewTotalMarks] = useState('100');
  const [newWeightage, setNewWeightage] = useState('');
  const [newDate, setNewDate] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const selectedAssignment = subjects.find((s) => s.assignmentId === newAssignmentId);
  const existingWeightage = useMemo(() => {
    if (!selectedAssignment) return 0;
    return assessments
      .filter((a) => a.subjectId === selectedAssignment.subjectId && a.batchId === selectedAssignment.batchId)
      .reduce((sum, a) => sum + (a.weightage || 0), 0);
  }, [assessments, selectedAssignment]);

  const parsedWeightage = newWeightage.trim() === '' ? 0 : Number(newWeightage);
  const projectedWeightage = existingWeightage + (Number.isFinite(parsedWeightage) ? parsedWeightage : 0);

  const handleCreateAssessment = async () => {
    const assignment = selectedAssignment;
    if (!assignment || !newName.trim() || !newDate) {
      error('Choose a subject, name your assessment, and set a date.');
      return;
    }
    if (!Number.isFinite(parsedWeightage) || parsedWeightage < 0 || parsedWeightage > 100) {
      error('Weightage must be between 0 and 100.');
      return;
    }
    setIsCreating(true);
    try {
      await createAssessment({
        subjectId: assignment.subjectId,
        batchId: assignment.batchId,
        name: newName.trim(),
        type: newType,
        totalMarks: Number(newTotalMarks) || 100,
        weightage: parsedWeightage,
        date: newDate,
      });
      success('Assessment created');
      setNewAssignmentId('');
      setNewName('');
      setNewType('Quiz');
      setNewTotalMarks('100');
      setNewWeightage('');
      setNewDate('');
      setShowCreateForm(false);
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to create assessment.');
    } finally {
      setIsCreating(false);
    }
  };

  const availableTypes = useMemo(
    () => Array.from(new Set(assessments.map((a) => a.type))).filter(Boolean),
    [assessments]
  );
  const filteredAssessments = useMemo(
    () => (typeFilter === 'all' ? assessments : assessments.filter((a) => a.type === typeFilter)),
    [assessments, typeFilter]
  );

  const batchStudents = gradingAssessment ? students.filter((s) => s.batchId === gradingAssessment.batchId) : [];

  const handleOpenGrading = (assessment: FacultyAssessment) => {
    setGradingAssessment(assessment);
    setMarks({});
    setFeedback({});
  };

  const handleSaveMarks = async () => {
    if (!gradingAssessment) return;
    const entries = Object.entries(marks).filter(([, v]) => v.trim() !== '');
    if (entries.length === 0) {
      error('Enter at least one student\'s marks before saving.');
      return;
    }

    setIsSaving(true);
    try {
      await submitMarks(
        gradingAssessment.id,
        entries.map(([studentId, marksObtained]) => ({
          studentId,
          marksObtained: Number(marksObtained),
          feedback: feedback[studentId] || undefined,
        }))
      );
      success(`Marks saved for ${entries.length} student(s)`);
      setGradingAssessment(null);
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to save marks.');
    } finally {
      setIsSaving(false);
    }
  };

  if (gradingAssessment) {
    return (
      <div className="p-6">
        <button
          onClick={() => setGradingAssessment(null)}
          className="flex items-center gap-2 text-[13px] text-[#6b7280] hover:text-[#111827] mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to assessments
        </button>

        <div className="mb-6">
          <h1 className="text-[18px] text-[#111827]">{gradingAssessment.name}</h1>
          <p className="text-[13px] text-[#6b7280]">
            Total marks: {gradingAssessment.totalMarks} · {batchStudents.length} student{batchStudents.length !== 1 ? 's' : ''}
          </p>
        </div>

        {batchStudents.length === 0 ? (
          <p className="text-[13px] text-[#9ca3af]">No students found in this batch.</p>
        ) : (
          <div className="bg-white border border-[#d1d5db]">
            <table className="w-full">
              <thead className="bg-[#f9fafb] border-b border-[#d1d5db]">
                <tr>
                  <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Student</th>
                  <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Roll No</th>
                  <th className="px-4 py-3 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">
                    Marks (out of {gradingAssessment.totalMarks})
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Feedback</th>
                </tr>
              </thead>
              <tbody>
                {batchStudents.map((s) => (
                  <tr key={s.id} className="border-b border-[#e5e7eb]">
                    <td className="px-4 py-3 text-[13px] text-[#111827]">{s.name}</td>
                    <td className="px-4 py-3 text-[13px] text-[#6b7280]">{s.rollNo}</td>
                    <td className="px-4 py-3 text-center">
                      <input
                        type="number"
                        min={0}
                        max={gradingAssessment.totalMarks}
                        value={marks[s.id] || ''}
                        onChange={(e) => setMarks((prev) => ({ ...prev, [s.id]: e.target.value }))}
                        className="w-20 px-2 py-1 border border-[#d1d5db] text-[13px] text-center focus:outline-none focus:ring-1 focus:ring-[#111827]"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        value={feedback[s.id] || ''}
                        onChange={(e) => setFeedback((prev) => ({ ...prev, [s.id]: e.target.value }))}
                        placeholder="Optional"
                        className="w-full px-2 py-1 border border-[#d1d5db] text-[13px] focus:outline-none focus:ring-1 focus:ring-[#111827]"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-4 flex justify-end">
          <button
            onClick={handleSaveMarks}
            disabled={isSaving}
            className="px-4 py-2 bg-[#111827] text-white text-[13px] hover:bg-[#374151] disabled:opacity-60 flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            {isSaving ? 'Saving…' : 'Save Marks'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-[20px] text-[#111827] mb-1">Assessments & Grading</h1>
          <p className="text-[13px] text-[#6b7280]">Review and grade student submissions for your subjects</p>
        </div>
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="px-3 py-2 bg-[#111827] text-white text-[13px] hover:bg-[#374151] transition-colors"
        >
          {showCreateForm ? 'Cancel' : '+ New Assessment'}
        </button>
      </div>

      {showCreateForm && (
        <div className="mb-6 bg-white border border-[#d1d5db] p-5 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <select
              value={newAssignmentId}
              onChange={(e) => setNewAssignmentId(e.target.value)}
              className="px-3 py-2 border border-[#d1d5db] text-[13px]"
            >
              <option value="">Select subject & batch…</option>
              {subjects.map((s) => (
                <option key={s.assignmentId} value={s.assignmentId}>
                  {s.subjectName} — {s.batchName}
                </option>
              ))}
            </select>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              className="px-3 py-2 border border-[#d1d5db] text-[13px]"
            >
              {['Quiz', 'Assignment', 'Midterm', 'Final', 'Project'].map((t) => (
                <option key={t} value={t}>{assessmentTypeLabel(profile.template, t)}</option>
              ))}
            </select>
          </div>
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Assessment name (e.g. Unit Test 2 — Thermodynamics)"
            className="w-full px-3 py-2 border border-[#d1d5db] text-[13px]"
          />
          <div className="grid grid-cols-3 gap-3">
            <input
              type="number"
              min={1}
              value={newTotalMarks}
              onChange={(e) => setNewTotalMarks(e.target.value)}
              placeholder="Total marks"
              className="px-3 py-2 border border-[#d1d5db] text-[13px]"
            />
            <input
              type="number"
              min={0}
              max={100}
              value={newWeightage}
              onChange={(e) => setNewWeightage(e.target.value)}
              placeholder="Weightage % (optional)"
              className="px-3 py-2 border border-[#d1d5db] text-[13px]"
            />
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="px-3 py-2 border border-[#d1d5db] text-[13px]"
            />
          </div>
          {selectedAssignment && projectedWeightage > 100 && (
            <p className="text-[12px] text-amber-700 bg-amber-50 border border-amber-200 px-3 py-2">
              Warning: combined weightage for {selectedAssignment.subjectName} ({selectedAssignment.batchName}) will be {projectedWeightage}% (exceeds 100%). Marks are still normalised over graded assessments.
            </p>
          )}
          <button
            onClick={handleCreateAssessment}
            disabled={isCreating}
            className="px-4 py-2 bg-[#111827] text-white text-[13px] hover:bg-[#374151] disabled:opacity-60"
          >
            {isCreating ? 'Creating…' : 'Create Assessment'}
          </button>
        </div>
      )}

      {availableTypes.length > 1 && (
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setTypeFilter('all')}
            className={`px-3 py-1.5 text-[12px] border ${
              typeFilter === 'all' ? 'bg-[#111827] text-white border-[#111827]' : 'bg-white text-[#374151] border-[#d1d5db]'
            }`}
          >
            All
          </button>
          {availableTypes.map((t) => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 text-[12px] border ${
                typeFilter === t ? 'bg-[#111827] text-white border-[#111827]' : 'bg-white text-[#374151] border-[#d1d5db]'
              }`}
            >
              {assessmentTypeLabel(profile.template, t)}
            </button>
          ))}
        </div>
      )}

      {isLoading ? (
        <p className="text-[13px] text-[#9ca3af]">Loading…</p>
      ) : filteredAssessments.length === 0 ? (
        <div className="bg-white border border-[#d1d5db] py-16 text-center">
          <p className="text-[14px] text-[#6b7280]">No assessments yet for your subjects</p>
        </div>
      ) : (
        <div className="bg-white border border-[#d1d5db] overflow-x-auto">
          <table className="w-full">
            <thead className="bg-[#f9fafb] border-b border-[#d1d5db]">
              <tr>
                <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Assessment</th>
                <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Type</th>
                <th className="px-4 py-3 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Weightage</th>
                <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Date</th>
                <th className="px-4 py-3 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Graded</th>
                <th className="px-4 py-3 text-right text-[11px] text-[#6b7280] uppercase tracking-wider">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredAssessments.map((a) => (
                <tr key={a.id} className="border-b border-[#e5e7eb] hover:bg-[#f9fafb]">
                  <td className="px-4 py-3 text-[13px] text-[#111827]">{a.name}</td>
                  <td className="px-4 py-3 text-[12px] text-[#6b7280]">{assessmentTypeLabel(profile.template, a.type)}</td>
                  <td className="px-4 py-3 text-center text-[12px] text-[#6b7280]">{a.weightage ? `${a.weightage}%` : 'Equal'}</td>
                  <td className="px-4 py-3 text-[13px] text-[#6b7280]">{a.date}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`px-2 py-0.5 text-[11px] ${
                      a.status === 'Published' ? 'bg-[#d1fae5] text-[#065f46]' : 'bg-[#f3f4f6] text-[#6b7280]'
                    }`}>
                      {a.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center text-[13px] text-[#374151]">
                    {a.submittedCount}/{a.totalStudents}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleOpenGrading(a)}
                      className="text-[12px] text-[#1d4ed8] hover:underline"
                    >
                      Grade
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
