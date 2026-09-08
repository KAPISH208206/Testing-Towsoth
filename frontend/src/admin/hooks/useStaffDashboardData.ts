import { useMemo } from 'react';
import { useData } from '../contexts/DataContext';

export function useStaffDashboardData() {
  const { staff, recentActivity } = useData();

  // Real counts from real staff records. "Task Completion Rate" and the
  // operational metrics (attendance rate, response time, "AI
  // Operational Insights") that used to live here were removed rather
  // than faked — none of that is tracked anywhere in this system for
  // staff (no staff task/attendance system exists, unlike students').
  const summaryStats = useMemo(() => {
    const departments = new Set(staff.map((s) => s.department)).size;
    return {
      totalStaff: staff.length,
      activeStaff: staff.filter((s) => s.status === 'Active').length,
      onLeave: staff.filter((s) => s.status === 'On Leave').length,
      departments,
    };
  }, [staff]);

  const departmentBreakdown = useMemo(() => {
    const byDept = new Map<string, number>();
    for (const s of staff) {
      byDept.set(s.department, (byDept.get(s.department) || 0) + 1);
    }
    return Array.from(byDept.entries()).map(([dept, count]) => ({ dept, staff: count }));
  }, [staff]);

  return {
    summaryStats,
    departmentBreakdown,
    recentActivities: recentActivity.slice(0, 8),
  };
}
