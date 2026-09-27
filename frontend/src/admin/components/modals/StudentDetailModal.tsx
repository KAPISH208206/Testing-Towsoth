import { X, User, Mail, GraduationCap, TrendingUp, TrendingDown } from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { formatMetric } from '../../utils/calculations';
import { useEscapeKey } from '../../hooks/useEscapeKey';

interface StudentDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentId: string;
}

export function StudentDetailModal({ isOpen, onClose, studentId }: StudentDetailModalProps) {
  const {
    getStudentById,
    getBatchById,
    getStreamById,
    getStudentAttendance,
    getStudentGPA,
    getStudentRiskLevel,
    getStudentTrend,
  } = useData();

  useEscapeKey(isOpen, onClose);
  if (!isOpen) return null;

  const student = getStudentById(studentId);
  if (!student) {
    return (
      <>
        <div className="fixed inset-0 bg-black/50 z-[100]" onClick={onClose} />
        <div className="fixed inset-0 z-[101] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md p-6 text-center">
            <p className="text-[13px] text-[#6b7280] mb-4">This student record could not be found.</p>
            <button onClick={onClose} className="px-4 py-2 border border-[#d1d5db] text-[13px] hover:bg-[#f9fafb]">
              Close
            </button>
          </div>
        </div>
      </>
    );
  }

  const batch = getBatchById(student.batchId);
  const stream = getStreamById(student.streamId);
  const attendance = getStudentAttendance(student.id);
  const gpa = getStudentGPA(student.id);
  const risk = getStudentRiskLevel(student.id);
  const trend = getStudentTrend(student.id);

  const riskColor =
    risk === 'High' ? 'bg-[#fee2e2] border-[#fca5a5] text-[#dc2626]'
    : risk === 'Medium' ? 'bg-[#fef3c7] border-[#fcd34d] text-[#d97706]'
    : 'bg-[#d1fae5] border-[#86efac] text-[#059669]';

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-[100] backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-0 z-[101] flex items-center justify-center p-4">
        <div className="bg-white w-full max-w-lg max-h-[90vh] overflow-auto shadow-2xl" onClick={(e) => e.stopPropagation()}>
          <div className="sticky top-0 bg-white border-b border-[#e5e7eb] px-6 py-4 flex items-center justify-between z-10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-[#f3f4f6] flex items-center justify-center">
                <User className="w-5 h-5 text-[#6b7280]" />
              </div>
              <div>
                <h2 className="text-[15px] text-[#111827]">{student.name}</h2>
                <p className="text-[11px] text-[#6b7280]">{student.rollNo}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-[#f3f4f6] transition-colors" aria-label="Close">
              <X className="w-5 h-5 text-[#6b7280]" />
            </button>
          </div>

          <div className="p-6 space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] text-[#9ca3af] uppercase tracking-wider mb-1">Email</label>
                <p className="text-[13px] text-[#111827] flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#9ca3af]" /> {student.email}
                </p>
              </div>
              <div>
                <label className="block text-[11px] text-[#9ca3af] uppercase tracking-wider mb-1">Status</label>
                <p className="text-[13px] text-[#111827]">{student.status}</p>
              </div>
              <div>
                <label className="block text-[11px] text-[#9ca3af] uppercase tracking-wider mb-1">Stream</label>
                <p className="text-[13px] text-[#111827] flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5 text-[#9ca3af]" /> {stream?.name || 'Unknown'}
                </p>
              </div>
              <div>
                <label className="block text-[11px] text-[#9ca3af] uppercase tracking-wider mb-1">Batch</label>
                <p className="text-[13px] text-[#111827]">{batch?.name || 'Unknown'}</p>
              </div>
              <div>
                <label className="block text-[11px] text-[#9ca3af] uppercase tracking-wider mb-1">Enrolled</label>
                <p className="text-[13px] text-[#111827]">{student.enrollmentDate}</p>
              </div>
            </div>

            <div className="border-t border-[#e5e7eb] pt-5 grid grid-cols-3 gap-3">
              <div className="border border-[#e5e7eb] p-3 text-center">
                <p className="text-[11px] text-[#6b7280] mb-1">Attendance</p>
                <p className="text-[18px] text-[#111827]">{formatMetric(attendance, 1, '%')}</p>
              </div>
              <div className="border border-[#e5e7eb] p-3 text-center">
                <p className="text-[11px] text-[#6b7280] mb-1">GPA</p>
                <p className="text-[18px] text-[#111827] flex items-center justify-center gap-1">
                  {formatMetric(gpa)}
                  {trend === 'up' && <TrendingUp className="w-3.5 h-3.5 text-[#059669]" />}
                  {trend === 'down' && <TrendingDown className="w-3.5 h-3.5 text-[#dc2626]" />}
                </p>
              </div>
              <div className="border border-[#e5e7eb] p-3 text-center">
                <p className="text-[11px] text-[#6b7280] mb-1">Risk Level</p>
                <span className={`inline-block px-2 py-0.5 text-[11px] border ${riskColor}`}>{risk}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
