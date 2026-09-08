import { Shield, FileText } from 'lucide-react';
import { FeatureControlHub } from '../admin/FeatureControlHub';
import { AdminModeAuditLog } from '../admin/AdminModeAuditLog';
import { useData } from '../../contexts/DataContext';

export function SystemControl() {
  const { students, faculty, staff, recentActivity } = useData();

  const totalUsers = students.length + faculty.length + staff.length;

  const roleBreakdown = [
    { role: 'Faculty', users: faculty.length },
    { role: 'Student', users: students.length },
    { role: 'Staff', users: staff.length },
  ];

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-[20px] text-[#111827] mb-1">System Control</h1>
        <p className="text-[13px] text-[#6b7280]">Manage roles, feature access, and view recent platform activity</p>
      </div>

      {/* Admin Mode Audit Log */}
      <div className="mb-6">
        <AdminModeAuditLog />
      </div>

      {/* Feature Control Hub */}
      <div className="mb-6">
        <FeatureControlHub />
      </div>

      {/* Quick Stats — real counts from real data */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Total Users</p>
          <p className="text-[28px] text-[#111827]">{totalUsers.toLocaleString()}</p>
        </div>
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Students</p>
          <p className="text-[28px] text-[#111827]">{students.length.toLocaleString()}</p>
        </div>
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Faculty & Staff</p>
          <p className="text-[28px] text-[#111827]">{(faculty.length + staff.length).toLocaleString()}</p>
        </div>
      </div>

      {/* Roles */}
      <div className="bg-white border border-[#d1d5db] p-6 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <Shield className="w-5 h-5 text-[#374151]" />
          <h2 className="text-[15px] text-[#111827]">Users by Role</h2>
        </div>
        <div className="space-y-2">
          {roleBreakdown.map((item) => (
            <div key={item.role} className="flex items-center justify-between p-3 border border-[#e5e7eb]">
              <p className="text-[13px] text-[#111827]">{item.role}</p>
              <span className="text-[13px] text-[#374151]">{item.users.toLocaleString()} users</span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-[#9ca3af] mt-3">
          Custom role definitions and granular permissions aren't configurable yet — every user in a role currently has the same standard access.
        </p>
      </div>

      {/* Recent Audit Logs — real, same data source as the Dashboard's
          Recent Activity widget (Phase 14) */}
      <div className="bg-white border border-[#d1d5db] p-6">
        <div className="flex items-center gap-2 mb-4">
          <FileText className="w-5 h-5 text-[#374151]" />
          <h2 className="text-[15px] text-[#111827]">Recent Activity</h2>
        </div>
        {recentActivity.length === 0 ? (
          <p className="text-[13px] text-[#9ca3af] py-6 text-center">No recent activity yet.</p>
        ) : (
          <table className="w-full">
            <thead className="bg-[#f9fafb] border-b border-[#d1d5db]">
              <tr>
                <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Timestamp</th>
                <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">User</th>
                <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Action</th>
                <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Resource</th>
              </tr>
            </thead>
            <tbody>
              {recentActivity.slice(0, 10).map((log) => (
                <tr key={log.id} className="border-b border-[#e5e7eb]">
                  <td className="px-4 py-3 text-[12px] text-[#6b7280]">{new Date(log.timestamp).toLocaleString()}</td>
                  <td className="px-4 py-3 text-[13px] text-[#374151]">{log.user}</td>
                  <td className="px-4 py-3 text-[13px] text-[#374151]">{log.action}</td>
                  <td className="px-4 py-3 text-[13px] text-[#6b7280]">{log.resource}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* NOTE: "Data Policies" and "External Integrations" sections were
          removed from this page. Both previously displayed fabricated
          claims (AES-256 encryption "Active", daily 2am backups,
          "Connected" Google Workspace/Azure AD/Zoom/Payment Gateway
          integrations) with no real system behind any of it — no
          encryption-config tracking, no backup system, and no SSO/
          payment integration exists anywhere in this codebase. An admin
          reading this page could reasonably have believed these
          protections were actually in place. Real versions of either
          section would need actual backing systems built first (a real
          data-retention/backup configuration, or a real OAuth/SSO
          integration flow) — this isn't a wiring gap, it's unbuilt
          infrastructure. Removed rather than left presenting false
          security/compliance claims. */}
    </div>
  );
}
