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
}

export interface UsersStats {
  total: number;
  active: number;
  suspended: number;
  inactive: number;
}
