import { useCallback, useMemo, useState } from "react";
import { useApp } from "../../../contexts/AppContext";
import type { UserData, UsersFilters, UsersStats } from "../types";

interface UseUsersManagementResult {
  users: UserData[];
  filteredUsers: UserData[];
  selectedUser: UserData | null;
  filters: UsersFilters;
  stats: UsersStats;
  isLoading: boolean;
  error: string | null;
  setSelectedUser: (user: UserData | null) => void;
  setSearchTerm: (value: string) => void;
  setStatusFilter: (value: UsersFilters["statusFilter"]) => void;
  setRoleFilter: (value: UsersFilters["roleFilter"]) => void;
  setInstitutionFilter: (value: UsersFilters["institutionFilter"]) => void;
  institutionOptions: string[];
  // suspendUser/activateUser/forceLogout/resetUserPassword now call the
  // real backend (see AppContext) instead of mutating local mock state.
  suspendUser: (id: string, reason: string) => Promise<void>;
  activateUser: (id: string) => Promise<void>;
  forceLogout: (id: string) => Promise<void>;
  resetUserPassword: (id: string) => Promise<void>;
  reloadUsers: () => Promise<void>;
}

const DEFAULT_FILTERS: UsersFilters = {
  searchTerm: "",
  statusFilter: "all",
  roleFilter: "all",
  institutionFilter: "all",
};

/**
 * useUsersManagement
 *
 * Previously this hook had its OWN independent data source — a local
 * mock `usersService.getUsers()` call, completely disconnected from the
 * real platform user list in AppContext. That meant the Super Admin
 * "Users" screen could show different data than other parts of the app
 * that also read users. This has been collapsed onto AppContext's
 * `users` (the real, backend-fetched list) so there is exactly one
 * source of truth — this hook now only owns local UI state
 * (selection + filters), not the underlying data.
 */
export function useUsersManagement(): UseUsersManagementResult {
  const { users, isLoading, error, refetch, suspendUser, activateUser, forceLogout, resetUserPassword } = useApp();

  // Selection is kept by id so the open detail view reflects live changes
  // (e.g. status right after Suspend / Reactivate).
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const selectedUser = useMemo(() => users.find((u) => u.id === selectedUserId) ?? null, [users, selectedUserId]);
  const setSelectedUser = useCallback((user: UserData | null) => setSelectedUserId(user?.id ?? null), []);
  const [filters, setFilters] = useState<UsersFilters>(DEFAULT_FILTERS);

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const normalizedSearch = filters.searchTerm.toLowerCase();
      const matchesSearch =
        user.name.toLowerCase().includes(normalizedSearch) ||
        user.email.toLowerCase().includes(normalizedSearch) ||
        user.institution.toLowerCase().includes(normalizedSearch);

      const matchesStatus = filters.statusFilter === "all" || user.status === filters.statusFilter;
      const matchesRole = filters.roleFilter === "all" || user.role === filters.roleFilter;
      const matchesInstitution = filters.institutionFilter === "all" || user.institution === filters.institutionFilter;

      return matchesSearch && matchesStatus && matchesRole && matchesInstitution;
    });
  }, [filters, users]);

  const institutionOptions = useMemo(
    () => [...new Set(users.map((u) => u.institution).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [users]
  );

  const stats = useMemo<UsersStats>(() => {
    return {
      total: users.length,
      active: users.filter((user) => user.status === "active").length,
      suspended: users.filter((user) => user.status === "suspended").length,
      inactive: users.filter((user) => user.status === "inactive").length,
    };
  }, [users]);

  const setSearchTerm = useCallback((value: string) => {
    setFilters((prev) => ({ ...prev, searchTerm: value }));
  }, []);

  const setStatusFilter = useCallback((value: UsersFilters["statusFilter"]) => {
    setFilters((prev) => ({ ...prev, statusFilter: value }));
  }, []);

  const setRoleFilter = useCallback((value: UsersFilters["roleFilter"]) => {
    setFilters((prev) => ({ ...prev, roleFilter: value }));
  }, []);

  const setInstitutionFilter = useCallback((value: UsersFilters["institutionFilter"]) => {
    setFilters((prev) => ({ ...prev, institutionFilter: value }));
  }, []);

  return {
    users,
    filteredUsers,
    selectedUser,
    filters,
    stats,
    isLoading,
    error,
    setSelectedUser,
    setSearchTerm,
    setStatusFilter,
    setRoleFilter,
    setInstitutionFilter,
    institutionOptions,
    suspendUser,
    activateUser,
    forceLogout,
    resetUserPassword,
    reloadUsers: refetch,
  };
}
