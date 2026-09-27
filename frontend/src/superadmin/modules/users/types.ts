import type { User } from "../../types/domain";

export type UserStatus = "active" | "inactive" | "suspended";

export type UserActivityLevel = "high" | "medium" | "low";

// UserData is now just an alias for the real domain User type.
// This module used to have its own separate (near-identical) shape,
// fetched from a local mock service instead of the real backend —
// that duplication has been collapsed so there is exactly one
// "Users" data source across the whole Super Admin panel.
export type UserData = User;

export interface UsersFilters {
  searchTerm: string;
  statusFilter: "all" | UserStatus;
  roleFilter: "all" | string;
  institutionFilter: "all" | string;
}

export interface UsersStats {
  total: number;
  active: number;
  suspended: number;
  inactive: number;
}

// Account types the backend returns (roles are separate account collections).
export const ROLE_OPTIONS: { value: string; label: string }[] = [
  { value: "student", label: "Student" },
  { value: "faculty", label: "Faculty" },
  { value: "admin", label: "Admin" },
  { value: "super_admin", label: "Super Admin" },
];

export const roleLabel = (role: string) => ROLE_OPTIONS.find((r) => r.value === role)?.label ?? role;
