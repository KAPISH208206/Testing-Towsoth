import type { InstitutionType } from "../../services/institutionTypes";

export type InstitutionStatus = "active" | "suspended" | "archived";

export interface InstitutionBranding {
  displayName?: string;
  primaryColor?: string;
  secondaryColor?: string;
  logoUrl?: string;
}

export interface Institution {
  id: string;
  name: string;
  type: string;
  country: string;
  timezone?: string;
  academicSession?: string;
  branding?: InstitutionBranding;
  plan: string;
  featuresEnabled: string[];
  activeUsers: number;
  storageUsage: number;
  status: InstitutionStatus;
  createdDate: string;
  lastModified: string;
  modifiedBy: string;
  adminEmail?: string;
  autoStructureEnabled?: boolean;
  primaryAdmin?: {
    name: string;
    email: string;
    userId?: string;
    activationStatus?: "pending" | "active";
    isActive?: boolean;
  } | null;
}

export interface NewInstitutionData {
  name: string;
  type?: InstitutionType;
  country: string;
  timezone: string;
  academicSession: string;
  branding?: InstitutionBranding;
  planId: string | null;
  featuresEnabled: string[];
  autoStructureEnabled: boolean;
  adminName: string;
  adminEmail: string;
}

export type UserStatus = "active" | "inactive" | "suspended";

export type UserActivityLevel = "high" | "medium" | "low";

export interface User {
  id: string;
  name: string;
  email: string;
  institution: string;
  institutionId: string | null;
  role: string;
  status: UserStatus;
  lastLogin: string | null;
  activityLevel: UserActivityLevel;
  createdDate: string;
}

export interface Plan {
  id: string;
  name: string;
  tier: "starter" | "pro" | "enterprise";
  price: number;
  userLimit: number;
  storageLimit: number;
  features: string[];
  status: "active" | "deprecated";
}

export interface AuditLog {
  id: string;
  timestamp: string;
  user: string;
  action: string;
  resource: string;
  details: string;
  ipAddress: string;
  status: "success" | "warning" | "error";
}

export type ToastType = "success" | "error" | "warning" | "info";

export interface ToastNotification {
  id: string;
  type: ToastType;
  title: string;
  message: string;
  duration?: number;
}

export type AppEnvironment = "production" | "development";
