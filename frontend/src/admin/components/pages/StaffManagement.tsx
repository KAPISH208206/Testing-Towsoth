import { useEffect, useState } from 'react';
import { Search, Download, Plus, MoreVertical, Users, Circle, X } from 'lucide-react';
import { toast } from 'sonner';
import { useStaffManagementData } from '../../hooks/useStaffManagementData';
import { useData } from '../../contexts/DataContext';
import { toCsv } from '../../../services/csv';

type ConfirmDialog = { type: 'deactivate' | 'delete'; id: string; name: string } | null;

export function StaffManagement() {
  const {
    searchTerm,
    setSearchTerm,
    selectedDepartment,
    setSelectedDepartment,
    selectedRole,
    setSelectedRole,
    selectedStatus,
    setSelectedStatus,
    allStaff,
    filteredStaff,
    departments,
    roles,
  } = useStaffManagementData();
  const { createStaff, updateStaffRecord, deleteStaffRecord } = useData();

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDepartment, setNewDepartment] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialog>(null);

  const handleAddStaff = async () => {
    if (!newName.trim() || !newEmail.trim()) return;
    setIsCreating(true);
    try {
      await createStaff({ name: newName.trim(), email: newEmail.trim(), department: newDepartment.trim() || undefined });
      setNewName('');
      setNewEmail('');
      setNewDepartment('');
      setShowAddForm(false);
    } finally {
      setIsCreating(false);
    }
  };

  const handleExport = () => {
    const headers = ['Staff ID', 'Name', 'Email', 'Role', 'Department', 'Status'];
    const rows = filteredStaff.map((s) => [s.staffId, s.name, s.email, s.role, s.department, s.status]);
    const csv = toCsv([headers, ...rows]);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `staff-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleToggleActive = async (staffId: string, name: string, currentStatus: string) => {
    setOpenRowMenuId(null);
    const deactivating = currentStatus === 'Active';
    if (deactivating) {
      setConfirmDialog({ type: 'deactivate', id: staffId, name });
      return;
    }
    await updateStaffRecord(staffId, { status: 'Active' });
  };

  // Close an open row menu with Escape.
  useEffect(() => {
    if (!openRowMenuId) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenRowMenuId(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openRowMenuId]);

  const handleDeleteStaff = async (staffId: string, name: string) => {
    setOpenRowMenuId(null);
    setConfirmDialog({ type: 'delete', id: staffId, name });
  };

  const handleConfirmDialog = async () => {
    if (!confirmDialog) return;
    const { type, id, name } = confirmDialog;
    setConfirmDialog(null);
    if (type === 'deactivate') {
      await updateStaffRecord(id, { status: 'Inactive' });
    } else {
      await deleteStaffRecord(id);
      toast.success(`${name} removed`);
    }
  };

  return (
    <div className="p-6">
      {/* Inline confirm dialog */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm w-full mx-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[15px] font-semibold text-[#1f2937]">
                {confirmDialog.type === 'deactivate' ? 'Deactivate staff member?' : 'Remove staff member?'}
              </h2>
              <button onClick={() => setConfirmDialog(null)} className="p-1 hover:bg-gray-100 rounded">
                <X className="w-4 h-4 text-[#6b7280]" />
              </button>
            </div>
            <p className="text-[13px] text-[#6b7280] mb-5">
              {confirmDialog.type === 'deactivate'
                ? `Deactivate ${confirmDialog.name}? They will not be able to sign in until reactivated.`
                : `Remove ${confirmDialog.name}? This cannot be undone.`}
            </p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setConfirmDialog(null)} className="px-4 py-2 text-[13px] font-medium text-[#374151] bg-[#f3f4f6] hover:bg-[#e5e7eb] rounded">Cancel</button>
              <button onClick={handleConfirmDialog} className={`px-4 py-2 text-[13px] font-medium text-white rounded ${confirmDialog.type === 'delete' ? 'bg-red-600 hover:bg-red-700' : 'bg-amber-600 hover:bg-amber-700'}`}>
                {confirmDialog.type === 'deactivate' ? 'Deactivate' : 'Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h1 className="text-[20px] text-[#111827] mb-1">Staff Management</h1>
            <p className="text-[13px] text-[#6b7280]">
              Manage administrative and operational staff members
            </p>
          </div>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="px-4 py-2 bg-[#111827] text-white text-[13px] hover:bg-[#374151] transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            {showAddForm ? 'Cancel' : 'Add New Staff'}
          </button>
        </div>
        {showAddForm && (
          <div className="bg-white border border-[#d1d5db] p-4 mt-3 space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Full name"
                className="px-3 py-2 border border-[#d1d5db] text-[13px]"
              />
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Email"
                className="px-3 py-2 border border-[#d1d5db] text-[13px]"
              />
              <input
                type="text"
                value={newDepartment}
                onChange={(e) => setNewDepartment(e.target.value)}
                placeholder="Department"
                className="px-3 py-2 border border-[#d1d5db] text-[13px]"
              />
            </div>
            <button
              onClick={handleAddStaff}
              disabled={isCreating || !newName.trim() || !newEmail.trim()}
              className="px-4 py-2 bg-[#111827] text-white text-[13px] hover:bg-[#374151] disabled:opacity-50"
            >
              {isCreating ? 'Creating…' : 'Create Staff Member'}
            </button>
          </div>
        )}
      </div>

      {/* Filters & Actions */}
      <div className="bg-white border border-[#d1d5db] p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#6b7280]" />
            <input
              type="text"
              placeholder="Search staff..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-[#d1d5db] text-[13px] focus:outline-none focus:border-[#374151]"
            />
          </div>

          <select
            value={selectedDepartment}
            onChange={(e) => setSelectedDepartment(e.target.value)}
            className="px-4 py-2 border border-[#d1d5db] text-[13px] focus:outline-none focus:border-[#374151]"
          >
            <option value="all">All Departments</option>
            {departments.filter(d => d !== 'All').map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="px-4 py-2 border border-[#d1d5db] text-[13px] focus:outline-none focus:border-[#374151]"
          >
            <option value="all">All Roles</option>
            {roles.filter(r => r !== 'All').map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-4 py-2 border border-[#d1d5db] text-[13px] focus:outline-none focus:border-[#374151]"
          >
            <option value="all">All Status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        <div className="flex items-center justify-between">
          <p className="text-[13px] text-[#6b7280]">
            Showing {filteredStaff.length} of {allStaff.length} staff members
          </p>
          <button
            onClick={handleExport}
            disabled={filteredStaff.length === 0}
            className="px-4 py-2 border border-[#d1d5db] text-[13px] hover:bg-[#f9fafb] flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4" />
            Export Data
          </button>
        </div>
      </div>

      {/* Staff Table */}
      <div className="bg-white border border-[#d1d5db]">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[#e5e7eb]">
                <th className="text-left text-[11px] text-[#6b7280] uppercase tracking-wider px-5 py-3">
                  Staff Name
                </th>
                <th className="text-left text-[11px] text-[#6b7280] uppercase tracking-wider px-5 py-3">
                  Staff ID
                </th>
                <th className="text-left text-[11px] text-[#6b7280] uppercase tracking-wider px-5 py-3">
                  Role
                </th>
                <th className="text-left text-[11px] text-[#6b7280] uppercase tracking-wider px-5 py-3">
                  Department
                </th>
                <th className="text-center text-[11px] text-[#6b7280] uppercase tracking-wider px-5 py-3">
                  Status
                </th>
                <th className="text-center text-[11px] text-[#6b7280] uppercase tracking-wider px-5 py-3">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredStaff.map((staff) => (
                <tr key={staff.id} className="border-b border-[#e5e7eb] hover:bg-[#f9fafb]">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-[#e5e7eb] rounded-full flex items-center justify-center flex-shrink-0">
                        <Users className="w-5 h-5 text-[#6b7280]" />
                      </div>
                      <div>
                        <div className="text-[13px] text-[#111827]">{staff.name}</div>
                        <div className="text-[11px] text-[#9ca3af]">{staff.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-[13px] text-[#374151]">{staff.staffId}</td>
                  <td className="px-5 py-4 text-[13px] text-[#374151]">{staff.role}</td>
                  <td className="px-5 py-4 text-[13px] text-[#374151]">{staff.department}</td>
                  <td className="px-5 py-4">
                    <div className="flex items-center justify-center gap-2">
                      <Circle
                        className={`w-2 h-2 ${
                          staff.status === 'Active' ? 'fill-[#059669] text-[#059669]' : 'fill-[#dc2626] text-[#dc2626]'
                        }`}
                      />
                      <span className="text-[13px] text-[#374151]">{staff.status}</span>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-center relative">
                    <button
                      onClick={() => setOpenRowMenuId(openRowMenuId === staff.id ? null : staff.id)}
                      aria-label={`Actions for ${staff.name}`}
                      aria-expanded={openRowMenuId === staff.id}
                      className="text-[#6b7280] hover:text-[#111827]"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                    {openRowMenuId === staff.id && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setOpenRowMenuId(null)} />
                        <div className="absolute right-5 top-full mt-1 w-44 bg-white border border-[#d1d5db] shadow-lg z-20 text-left">
                          <button
                            onClick={() => handleToggleActive(staff.id, staff.name, staff.status)}
                            className="w-full px-3 py-2 text-[12px] text-[#374151] hover:bg-[#f9fafb] text-left"
                          >
                            {staff.status === 'Active' ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            onClick={() => handleDeleteStaff(staff.id, staff.name)}
                            className="w-full px-3 py-2 text-[12px] text-[#dc2626] hover:bg-[#fee2e2] text-left"
                          >
                            Remove Staff
                          </button>
                        </div>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
