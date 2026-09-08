import { useMemo, useState } from 'react';
import { useData } from '../contexts/DataContext';

export interface StaffRow {
  id: string;
  name: string;
  staffId: string;
  role: string;
  department: string;
  status: 'Active' | 'On Leave' | 'Inactive';
  email: string;
}

export function useStaffManagementData() {
  const { staff } = useData();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [selectedRole, setSelectedRole] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  // Real staff data — role/status fields map 1:1 to the real Staff
  // model; "employmentType" and "attendance" were dropped rather than
  // faked (staff attendance and employment-type aren't tracked anywhere
  // in this system — AttendanceRecord is scoped to student batches only).
  const allStaff: StaffRow[] = useMemo(
    () =>
      staff.map((s) => ({
        id: s.id,
        name: s.name,
        staffId: s.employeeId,
        role: s.role,
        department: s.department,
        status: s.status,
        email: s.email,
      })),
    [staff]
  );

  // Real distinct values from actual staff records, not a fixed guessed
  // list — adapts automatically as staff with new departments/roles are
  // added.
  const departments = useMemo(
    () => ['All', ...Array.from(new Set(staff.map((s) => s.department))).sort()],
    [staff]
  );
  const roles = useMemo(
    () => ['All', ...Array.from(new Set(staff.map((s) => s.role))).sort()],
    [staff]
  );

  const filteredStaff = useMemo(() => {
    return allStaff.filter((s) => {
      const matchesSearch =
        s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.staffId.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.department.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.role.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesDepartment = selectedDepartment === 'all' || s.department === selectedDepartment;
      const matchesRole = selectedRole === 'all' || s.role === selectedRole;
      const matchesStatus = selectedStatus === 'all' || s.status === selectedStatus;

      return matchesSearch && matchesDepartment && matchesRole && matchesStatus;
    });
  }, [allStaff, searchTerm, selectedDepartment, selectedRole, selectedStatus]);

  return {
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
  };
}
