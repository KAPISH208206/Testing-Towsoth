import { useState } from 'react';
import { Search, GraduationCap, ArrowLeft, AlertTriangle, TrendingUp, Calendar, Award, BookOpen, Target, Bell, FileText } from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { adminApi } from '../../services/apiClient';
import type { Student } from '../../data/entities';
import { averageOf, formatMetric } from '../../utils/calculations';

interface RiskProfile {
  student: Student;
  batchName: string;
  attendance: number | null;
  gpa: number | null;
  assessmentCompletion: number | null;
  engagementScore: number | null;
  riskLevel: 'Low' | 'Medium' | 'High';
  riskReasons: string[];
}

export function StudentPerformanceRisk() {
  const {
    students,
    batches,
    assessmentMarks,
    assessments,
    getStudentGPA,
    getStudentAttendance,
    getStudentRiskLevel,
    setStudentRiskFlag,
  } = useData();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedBatch, setSelectedBatch] = useState('all');
  const [selectedRisk, setSelectedRisk] = useState('all');
  const [isUpdatingFlag, setIsUpdatingFlag] = useState(false);
  const [isNotifying, setIsNotifying] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Real risk profile per student — every field computed from real data
  // (GPA/attendance from DataContext's existing real calculations;
  // assessment completion from real AssessmentMark records; engagement
  // is a composite of the two real signals above, not an independently
  // fabricated number).
  const buildRiskProfile = (student: Student): RiskProfile => {
    const batch = batches.find((b) => b.id === student.batchId);
    const attendance = getStudentAttendance(student.id);
    const gpa = getStudentGPA(student.id);

    // Only assessments whose date has passed can be missing a mark.
    const today = new Date().toISOString().slice(0, 10);
    const batchAssessmentIds = assessments
      .filter((a) => a.batchId === student.batchId && a.date <= today)
      .map((a) => a.id);
    const submittedCount = assessmentMarks.filter(
      (m) => m.studentId === student.id && batchAssessmentIds.includes(m.assessmentId)
    ).length;
    const assessmentCompletion = batchAssessmentIds.length
      ? Math.round((submittedCount / batchAssessmentIds.length) * 100)
      : null; // no past assessments for this batch yet

    // Composite of the real signals that exist, not an independent metric —
    // engagement isn't separately tracked anywhere.
    const engagementScore = averageOf([attendance, assessmentCompletion]);

    const computedRisk = getStudentRiskLevel(student.id);
    const riskLevel: 'Low' | 'Medium' | 'High' = student.manualRiskFlag ? 'High' : computedRisk;

    const riskReasons: string[] = [];
    if (student.manualRiskFlag) riskReasons.push('Manually flagged by an administrator');
    if (attendance !== null && attendance < 70) riskReasons.push(`Low attendance (${attendance.toFixed(1)}%, below 70%)`);
    else if (attendance !== null && attendance < 80) riskReasons.push(`Attendance below target (${attendance.toFixed(1)}%, target 85%)`);
    if (gpa !== null && gpa < 6.0) riskReasons.push(`GPA below 6.0 (currently ${gpa.toFixed(1)})`);
    else if (gpa !== null && gpa < 7.5) riskReasons.push(`GPA below target (currently ${gpa.toFixed(1)}, target 7.5)`);
    if (assessmentCompletion !== null && assessmentCompletion < 75) riskReasons.push(`Marks recorded for only ${assessmentCompletion}% of past assessments`);

    return {
      student,
      batchName: batch?.name || 'Unknown Batch',
      attendance,
      gpa,
      assessmentCompletion,
      engagementScore,
      riskLevel,
      riskReasons,
    };
  };

  const allProfiles = students.map(buildRiskProfile);
  const selectedProfile = selectedStudentId ? allProfiles.find((p) => p.student.id === selectedStudentId) || null : null;

  const filteredProfiles = allProfiles.filter((profile) => {
    const matchesSearch =
      profile.student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      profile.student.rollNo.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesBatch = selectedBatch === 'all' || profile.student.batchId === selectedBatch;
    const matchesRisk = selectedRisk === 'all' || profile.riskLevel === selectedRisk;
    return matchesSearch && matchesBatch && matchesRisk;
  });

  const handleToggleFlag = async () => {
    if (!selectedProfile) return;
    setIsUpdatingFlag(true);
    setActionMessage(null);
    try {
      const nextFlag = !selectedProfile.student.manualRiskFlag;
      await setStudentRiskFlag(selectedProfile.student.id, nextFlag);
      setActionMessage(nextFlag ? 'Student flagged as at risk.' : 'Risk flag removed.');
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Failed to update risk flag.');
    } finally {
      setIsUpdatingFlag(false);
    }
  };

  const handleNotifyFaculty = async () => {
    if (!selectedProfile) return;
    setIsNotifying(true);
    setActionMessage(null);
    try {
      const res = await adminApi.post<{ message: string }>(`/students/${selectedProfile.student.id}/notify-faculty`, {});
      setActionMessage(res.message || 'Faculty notified.');
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Failed to notify faculty.');
    } finally {
      setIsNotifying(false);
    }
  };

  if (selectedProfile) {
    const { student, batchName, attendance, gpa, assessmentCompletion, engagementScore, riskLevel, riskReasons } = selectedProfile;
    return (
      <div className="p-6">
        <button
          onClick={() => { setSelectedStudentId(null); setActionMessage(null); }}
          className="flex items-center gap-2 text-[13px] text-[#6b7280] hover:text-[#111827] mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Student List
        </button>

        <div className="bg-white border border-[#d1d5db] p-6 mb-6">
          <div className="flex items-start gap-6">
            <div className="w-20 h-20 bg-[#e5e7eb] rounded-full flex items-center justify-center flex-shrink-0">
              <GraduationCap className="w-10 h-10 text-[#6b7280]" />
            </div>
            <div className="flex-1">
              <h1 className="text-[20px] text-[#111827] mb-1">{student.name}</h1>
              <p className="text-[13px] text-[#6b7280] mb-3">{student.rollNo} • {batchName}</p>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-1">Batch</p>
                  <p className="text-[13px] text-[#111827]">{batchName}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-1">Email</p>
                  <p className="text-[13px] text-[#111827]">{student.email}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-1">Phone</p>
                  <p className="text-[13px] text-[#111827]">{student.phone || '—'}</p>
                </div>
              </div>
            </div>
            <div className="flex-shrink-0">
              <div
                className={`px-4 py-2 border ${
                  riskLevel === 'High'
                    ? 'bg-[#fee2e2] border-[#fca5a5] text-[#dc2626]'
                    : riskLevel === 'Medium'
                    ? 'bg-[#fef3c7] border-[#fcd34d] text-[#d97706]'
                    : 'bg-[#d1fae5] border-[#86efac] text-[#059669]'
                }`}
              >
                <p className="text-[11px] uppercase tracking-wider mb-1">Risk Level</p>
                <p className="text-[18px]">{riskLevel}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <div className="bg-white border border-[#d1d5db] p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-[#f3f4f6] flex items-center justify-center">
                <Calendar className="w-5 h-5 text-[#374151]" />
              </div>
              <div className="text-[11px] text-[#6b7280] uppercase tracking-wider">Attendance</div>
            </div>
            <div className="text-[32px] text-[#111827] leading-none mb-1">{formatMetric(attendance, 1, '%')}</div>
            <div className={`text-[12px] ${attendance === null ? 'text-[#9ca3af]' : attendance >= 85 ? 'text-[#059669]' : 'text-[#dc2626]'}`}>{attendance === null ? 'No classes marked yet' : 'Target: 85%'}</div>
          </div>

          <div className="bg-white border border-[#d1d5db] p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-[#f3f4f6] flex items-center justify-center">
                <Award className="w-5 h-5 text-[#374151]" />
              </div>
              <div className="text-[11px] text-[#6b7280] uppercase tracking-wider">GPA</div>
            </div>
            <div className="text-[32px] text-[#111827] leading-none mb-1">{formatMetric(gpa)}</div>
            <div className={`text-[12px] ${gpa === null ? 'text-[#9ca3af]' : gpa >= 7.5 ? 'text-[#059669]' : 'text-[#dc2626]'}`}>{gpa === null ? 'Nothing graded yet' : 'Target: 7.5'}</div>
          </div>

          <div className="bg-white border border-[#d1d5db] p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-[#f3f4f6] flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-[#374151]" />
              </div>
              <div className="text-[11px] text-[#6b7280] uppercase tracking-wider">Assessment Completion</div>
            </div>
            <div className="text-[32px] text-[#111827] leading-none mb-1">{formatMetric(assessmentCompletion, 0, '%')}</div>
            <div className={`text-[12px] ${assessmentCompletion === null ? 'text-[#9ca3af]' : assessmentCompletion >= 90 ? 'text-[#059669]' : 'text-[#dc2626]'}`}>{assessmentCompletion === null ? 'No past assessments' : 'Target: 90%'}</div>
          </div>

          <div className="bg-white border border-[#d1d5db] p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-[#f3f4f6] flex items-center justify-center">
                <Target className="w-5 h-5 text-[#374151]" />
              </div>
              <div className="text-[11px] text-[#6b7280] uppercase tracking-wider">Engagement Score</div>
            </div>
            <div className="text-[32px] text-[#111827] leading-none mb-1">{formatMetric(engagementScore, 0, '%')}</div>
            <div className={`text-[12px] ${engagementScore === null ? 'text-[#9ca3af]' : engagementScore >= 80 ? 'text-[#059669]' : 'text-[#dc2626]'}`}>{engagementScore === null ? 'No data yet' : 'Target: 80%'}</div>
            <div className="text-[10px] text-[#9ca3af] mt-1">Composite of attendance + assessment completion</div>
          </div>
        </div>

        <div className="bg-white border border-[#d1d5db] p-6 mb-6">
          <h2 className="text-[15px] text-[#111827] mb-4 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-[#d97706]" />
            Risk Analysis
          </h2>
          {riskReasons.length > 0 ? (
            <div className="space-y-3">
              {riskReasons.map((reason, index) => (
                <div key={index} className="flex items-start gap-3">
                  <div className="w-2 h-2 bg-[#dc2626] rounded-full mt-1.5 flex-shrink-0"></div>
                  <p className="text-[13px] text-[#374151]">{reason}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <div className="w-12 h-12 bg-[#d1fae5] rounded-full flex items-center justify-center mx-auto mb-3">
                <TrendingUp className="w-6 h-6 text-[#059669]" />
              </div>
              <p className="text-[13px] text-[#6b7280]">No risk factors identified</p>
              <p className="text-[12px] text-[#9ca3af] mt-1">Student performance is on track</p>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#d1d5db] p-6">
          <h2 className="text-[15px] text-[#111827] mb-4">Actions</h2>
          {actionMessage && (
            <div className="mb-4 px-3 py-2 bg-[#f3f4f6] text-[12px] text-[#374151]">{actionMessage}</div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <button
              onClick={handleToggleFlag}
              disabled={isUpdatingFlag}
              className="px-4 py-3 border border-[#d1d5db] text-[13px] hover:bg-[#f9fafb] flex items-center gap-2 justify-center disabled:opacity-50"
            >
              <AlertTriangle className="w-4 h-4" />
              {isUpdatingFlag ? 'Updating…' : student.manualRiskFlag ? 'Remove Risk Flag' : 'Flag as At Risk'}
            </button>
            <button
              onClick={handleNotifyFaculty}
              disabled={isNotifying}
              className="px-4 py-3 border border-[#d1d5db] text-[13px] hover:bg-[#f9fafb] flex items-center gap-2 justify-center disabled:opacity-50"
            >
              <Bell className="w-4 h-4" />
              {isNotifying ? 'Sending…' : 'Notify Faculty'}
            </button>
            <button
              disabled
              title="No parent contact system exists yet — parent accounts and notifications aren't built."
              className="px-4 py-3 border border-[#e5e7eb] text-[13px] text-[#9ca3af] flex items-center gap-2 justify-center cursor-not-allowed"
            >
              <Bell className="w-4 h-4" />
              Notify Parent
            </button>
            <button
              disabled
              title="Internal notes on a student aren't built yet."
              className="px-4 py-3 border border-[#e5e7eb] text-[13px] text-[#9ca3af] flex items-center gap-2 justify-center cursor-not-allowed"
            >
              <FileText className="w-4 h-4" />
              Add Internal Note
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-[20px] text-[#111827] mb-1">Student Performance & Risk</h1>
        <p className="text-[13px] text-[#6b7280]">Monitor individual student performance and identify at-risk students</p>
      </div>

      <div className="bg-white border border-[#d1d5db] p-4 mb-6 flex items-center gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#6b7280]" />
          <input
            type="text"
            placeholder="Search by name or roll number..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-[#d1d5db] text-[13px] focus:outline-none focus:border-[#374151]"
          />
        </div>
        <select
          value={selectedBatch}
          onChange={(e) => setSelectedBatch(e.target.value)}
          className="px-4 py-2 border border-[#d1d5db] text-[13px] focus:outline-none focus:border-[#374151] min-w-[150px]"
        >
          <option value="all">All Batches</option>
          {batches.map((batch) => (
            <option key={batch.id} value={batch.id}>{batch.name}</option>
          ))}
        </select>
        <select
          value={selectedRisk}
          onChange={(e) => setSelectedRisk(e.target.value)}
          className="px-4 py-2 border border-[#d1d5db] text-[13px] focus:outline-none focus:border-[#374151] min-w-[150px]"
        >
          <option value="all">All Risk Levels</option>
          <option value="High">High Risk</option>
          <option value="Medium">Medium Risk</option>
          <option value="Low">Low Risk</option>
        </select>
      </div>

      <div className="bg-white border border-[#d1d5db] overflow-hidden">
        <table className="w-full">
          <thead className="bg-[#f9fafb] border-b border-[#d1d5db]">
            <tr>
              <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Student</th>
              <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Batch</th>
              <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Attendance</th>
              <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">GPA</th>
              <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Risk Level</th>
              <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider"></th>
            </tr>
          </thead>
          <tbody>
            {filteredProfiles.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[13px] text-[#9ca3af]">
                  No students match these filters.
                </td>
              </tr>
            )}
            {filteredProfiles.map((profile) => (
              <tr key={profile.student.id} className="border-b border-[#e5e7eb] hover:bg-[#f9fafb] cursor-pointer" onClick={() => setSelectedStudentId(profile.student.id)}>
                <td className="px-4 py-3">
                  <p className="text-[13px] text-[#111827]">{profile.student.name}</p>
                  <p className="text-[11px] text-[#6b7280]">{profile.student.rollNo}</p>
                </td>
                <td className="px-4 py-3 text-[13px] text-[#374151]">{profile.batchName}</td>
                <td className="px-4 py-3 text-[13px] text-[#374151]">{formatMetric(profile.attendance, 1, '%')}</td>
                <td className="px-4 py-3 text-[13px] text-[#374151]">{formatMetric(profile.gpa)}</td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-1 text-[11px] border ${
                      profile.riskLevel === 'High'
                        ? 'bg-[#fee2e2] border-[#fca5a5] text-[#dc2626]'
                        : profile.riskLevel === 'Medium'
                        ? 'bg-[#fef3c7] border-[#fcd34d] text-[#d97706]'
                        : 'bg-[#d1fae5] border-[#86efac] text-[#059669]'
                    }`}
                  >
                    {profile.riskLevel}
                  </span>
                </td>
                <td className="px-4 py-3 text-right text-[12px] text-[#3b82f6]">View Details →</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
