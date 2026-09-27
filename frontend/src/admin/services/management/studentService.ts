import type { DataContextType } from '../../contexts/DataContext';
import type { StudentSummaryStats } from '../../types/management';
import { averageOf } from '../../utils/calculations';

export const buildStudentSummaryStats = (data: DataContextType): StudentSummaryStats => {
  const totalStudents = data.students.length;
  const activeStudents = data.students.filter((student) => student.status === 'Active').length;

  // Averaged over students that have marked attendance / graded work.
  const averageAttendance = averageOf(data.students.map((student) => data.getStudentAttendance(student.id)));
  const averageGpa = averageOf(data.students.map((student) => data.getStudentGPA(student.id)));

  const atRiskStudents = data.students.filter((student) => {
    const riskLevel = data.getStudentRiskLevel(student.id);
    return riskLevel === 'High' || riskLevel === 'Medium';
  }).length;

  return {
    totalStudents,
    activeStudents,
    averageAttendance,
    averageGpa,
    atRiskStudents,
  };
};
