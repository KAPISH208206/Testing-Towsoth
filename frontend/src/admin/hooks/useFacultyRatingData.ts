import { useEffect, useMemo, useState } from 'react';
import { adminApi } from '../services/apiClient';

export interface FacultyRatingRow {
  id: string;
  name: string;
  department: string;
  designation: string;
  ratingCount: number;
  teachingEffectiveness: number | null;
  knowledgeLevel: number | null;
  communication: number | null;
  supportiveness: number | null;
  overallRating: number | null;
}

interface ApiResponse<T> { success: boolean; data: T; }

export function useFacultyRatingData() {
  const [allFaculty, setAllFaculty] = useState<FacultyRatingRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [minOverallRating, setMinOverallRating] = useState(1);
  const [sortBy, setSortBy] = useState<'overall' | 'teaching' | 'ratingCount'>('overall');

  useEffect(() => {
    setIsLoading(true);
    adminApi
      .get<ApiResponse<{ faculty: FacultyRatingRow[] }>>('/data/faculty-ratings')
      .then((res) => setAllFaculty(res.data.faculty))
      .catch(() => {
        // Leave the list empty rather than blocking the page.
      })
      .finally(() => setIsLoading(false));
  }, []);

  // Real distinct departments from actual faculty records.
  const departments = useMemo(
    () => Array.from(new Set(allFaculty.map((f) => f.department))).sort(),
    [allFaculty]
  );

  const filteredFaculty = useMemo(() => {
    return allFaculty.filter((faculty) => {
      const matchesSearch =
        faculty.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        faculty.department.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesDepartment = selectedDepartments.length === 0 || selectedDepartments.includes(faculty.department);
      // Faculty with no ratings yet always pass — a missing rating
      // should be visible as "not enough student feedback yet," not
      // hidden by a minimum-score filter.
      const matchesRating = faculty.overallRating === null || faculty.overallRating >= minOverallRating;

      return matchesSearch && matchesDepartment && matchesRating;
    });
  }, [allFaculty, searchTerm, selectedDepartments, minOverallRating]);

  const sortedFaculty = useMemo(() => {
    return [...filteredFaculty].sort((first, second) => {
      if (sortBy === 'ratingCount') return second.ratingCount - first.ratingCount;
      const key = sortBy === 'overall' ? 'overallRating' : 'teachingEffectiveness';
      return (second[key] ?? -1) - (first[key] ?? -1);
    });
  }, [filteredFaculty, sortBy]);

  const activeFiltersCount = selectedDepartments.length + (minOverallRating > 1 ? 1 : 0);

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedDepartments([]);
    setMinOverallRating(1);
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
    minOverallRating,
    setMinOverallRating,
    sortBy,
    setSortBy,
    departments,
    sortedFaculty,
    allFaculty,
    activeFiltersCount,
    resetFilters,
    toggleDepartment,
  };
}
