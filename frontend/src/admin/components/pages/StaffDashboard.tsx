import { Users, UserCheck, Building2, UserX } from 'lucide-react';
import { useStaffDashboardData } from '../../hooks/useStaffDashboardData';

export function StaffDashboard() {
  const { summaryStats, departmentBreakdown, recentActivities } = useStaffDashboardData();

  const cards = [
    { label: 'Total Staff', value: summaryStats.totalStaff, icon: Users, description: 'All staff members' },
    { label: 'Active Staff', value: summaryStats.activeStaff, icon: UserCheck, description: 'Currently active' },
    { label: 'On Leave', value: summaryStats.onLeave, icon: UserX, description: 'Currently on leave' },
    { label: 'Departments', value: summaryStats.departments, icon: Building2, description: 'Operational units' },
  ];

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-[20px] text-[#111827] mb-1">Staff Dashboard</h1>
        <p className="text-[13px] text-[#6b7280]">
          Overview of administrative and operational staff
        </p>
      </div>

      {/* Summary Cards — real */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {cards.map((stat) => (
          <div key={stat.label} className="bg-white border border-[#d1d5db] p-6">
            <div className="w-12 h-12 bg-[#f3f4f6] flex items-center justify-center mb-4">
              <stat.icon className="w-6 h-6 text-[#374151]" />
            </div>
            <div className="text-[32px] text-[#111827] mb-1 leading-none">
              {stat.value}
            </div>
            <div className="text-[12px] text-[#374151] mb-1">{stat.label}</div>
            <div className="text-[11px] text-[#9ca3af]">{stat.description}</div>
          </div>
        ))}
      </div>

      {/* Department Breakdown & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Department Breakdown — real */}
        <div className="lg:col-span-2 bg-white border border-[#d1d5db]">
          <div className="p-5 border-b border-[#e5e7eb]">
            <h2 className="text-[15px] text-[#111827]">Staff by Department</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#e5e7eb]">
                  <th className="text-left text-[11px] text-[#6b7280] uppercase tracking-wider px-5 py-3">
                    Department
                  </th>
                  <th className="text-center text-[11px] text-[#6b7280] uppercase tracking-wider px-5 py-3">
                    Staff Count
                  </th>
                </tr>
              </thead>
              <tbody>
                {departmentBreakdown.length === 0 && (
                  <tr>
                    <td colSpan={2} className="px-5 py-8 text-center text-[13px] text-[#9ca3af]">
                      No staff records yet.
                    </td>
                  </tr>
                )}
                {departmentBreakdown.map((dept) => (
                  <tr key={dept.dept} className="border-b border-[#e5e7eb] hover:bg-[#f9fafb]">
                    <td className="px-5 py-3 text-[13px] text-[#111827]">{dept.dept}</td>
                    <td className="px-5 py-3 text-[13px] text-[#374151] text-center">{dept.staff}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Activities — real, same audit feed as the main Dashboard (Phase 14) */}
        <div className="bg-white border border-[#d1d5db]">
          <div className="p-5 border-b border-[#e5e7eb]">
            <h2 className="text-[15px] text-[#111827]">Recent Activity</h2>
          </div>
          <div className="p-5">
            {recentActivities.length === 0 ? (
              <p className="text-[13px] text-[#9ca3af]">No recent activity yet.</p>
            ) : (
              <div className="space-y-4">
                {recentActivities.map((activity) => (
                  <div key={activity.id} className="flex gap-3">
                    <div className="w-2 h-2 bg-[#111827] rounded-full mt-1.5 flex-shrink-0"></div>
                    <div>
                      <p className="text-[13px] text-[#111827] mb-1">{activity.user} — {activity.action}</p>
                      <p className="text-[11px] text-[#9ca3af]">{new Date(activity.timestamp).toLocaleString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
