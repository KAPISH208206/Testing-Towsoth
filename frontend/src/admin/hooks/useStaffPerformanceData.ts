import { useEffect, useMemo, useState } from 'react';
import { adminApi } from '../services/apiClient';

export interface StaffPerformanceRow {
  id: string;
  name: string;
  staffId: string;
  role: string;
  department: string;
  hasReview: boolean;
  productivity: number | null;
  punctuality: number | null;
  teamwork: number | null;
  initiative: number | null;
  overallScore: number | null;
  period: string | null;
}

interface ApiResponse<T> { success: boolean; data: T; }

export function useStaffPerformanceData() {
  const [allStaff, setAllStaff] = useState<StaffPerformanceRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [minOverallScore, setMinOverallScore] = useState(1);
  const [sortBy, setSortBy] = useState<'overall' | 'productivity' | 'punctuality'>('overall');

  const loadStaffPerformance = () => {
    setIsLoading(true);
    adminApi
      .get<ApiResponse<{ staff: StaffPerformanceRow[] }>>('/data/staff-performance')
      .then((res) => setAllStaff(res.data.staff))
      .catch(() => {
        // Leave the list empty rather than blocking the page.
      })
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    loadStaffPerformance();
  }, []);

  const submitReview = async (
    staffMemberId: string,
    input: { period: string; productivity: number; punctuality: number; teamwork: number; initiative: number; comments?: string }
  ) => {
    await adminApi.post(`/data/staff/${staffMemberId}/performance-reviews`, input);
    loadStaffPerformance();
  };

  // Real distinct departments from actual staff records, not a fixed
  // guessed list.
  const departments = useMemo(
    () => Array.from(new Set(allStaff.map((s) => s.department))).sort(),
    [allStaff]
  );

  const filteredStaff = useMemo(() => {
    return allStaff.filter((staff) => {
      const matchesSearch =
        staff.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        staff.staffId.toLowerCase().includes(searchTerm.toLowerCase()) ||
        staff.department.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesDepartment = selectedDepartments.length === 0 || selectedDepartments.includes(staff.department);
      // Staff with no review yet always pass the score filter — a
      // missing review shouldn't be hidden by a "minimum score" filter,
      // it should be visible as needing one.
      const matchesScore = staff.overallScore === null || staff.overallScore >= minOverallScore;

      return matchesSearch && matchesDepartment && matchesScore;
    });
  }, [allStaff, searchTerm, selectedDepartments, minOverallScore]);

  const sortedStaff = useMemo(() => {
    return [...filteredStaff].sort((first, second) => {
      const a = first[sortBy === 'overall' ? 'overallScore' : sortBy] ?? -1;
      const b = second[sortBy === 'overall' ? 'overallScore' : sortBy] ?? -1;
      return b - a;
    });
  }, [filteredStaff, sortBy]);

  const activeFiltersCount = selectedDepartments.length + (minOverallScore > 1 ? 1 : 0);

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedDepartments([]);
    setMinOverallScore(1);
    setSortBy('overall');
  };

  const toggleDepartment = (department: string) => {
    setSelectedDepartments((previous) =>
      previous.includes(department) ? previous.filter((value) => value !== department) : [...previous, department]
    );
  };

  return {
    isLoading,
    searchTerm,
    setSearchTerm,
    showFilters,
    setShowFilters,
    selectedDepartments,
    minOverallScore,
    setMinOverallScore,
    sortBy,
    setSortBy,
    departments,
    sortedStaff,
    allStaff,
    activeFiltersCount,
    resetFilters,
    toggleDepartment,
    submitReview,
  };
}
