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

  const [selectedUser, setSelectedUser] = useState<UserData | null>(null);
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

      return matchesSearch && matchesStatus && matchesRole;
    });
  }, [filters.roleFilter, filters.searchTerm, filters.statusFilter, users]);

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
    suspendUser,
    activateUser,
    forceLogout,
    resetUserPassword,
    reloadUsers: refetch,
  };
}
