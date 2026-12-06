import type { ErrorCode } from "./errors";
import type { DataScope, PermissionKey } from "./permissions";

export const EMPLOYMENT_STATUSES = [
  "ACTIVE",
  "PROBATION",
  "ON_LEAVE",
  "RESIGNED",
  "TERMINATED",
] as const;

export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: ErrorCode;
    message: string;
    details?: ApiErrorDetail[];
    requestId?: string;
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  success: true;
  data: T[];
  meta: PaginationMeta;
}

export interface HealthCheckData {
  status: "ok" | "degraded";
  service: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
  database: {
    status: "connected" | "disconnected";
    latencyMs?: number;
  };
}

export interface RoleSummary {
  id: string;
  code: string;
  name: string;
}

export interface AuthUserProfile {
  id: string;
  username: string | null;
  displayUsername: string | null;
  name: string;
  email: string;
  image: string | null;
  isActive: boolean;
  roles: RoleSummary[];
  permissions: PermissionKey[];
  employeeProfile?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    nickname: string | null;
    phone: string | null;
    employmentStatus: EmploymentStatus;
    hireDate: string;
    resignedAt: string | null;
    profileImageUrl: string | null;
    department: { id: string; code: string; name: string };
    position: { id: string; code: string; name: string };
  } | null;
}

export interface DepartmentItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  employeeCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PositionItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  employeeCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeMemberItem {
  id: string;
  userId: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  nickname: string | null;
  username: string | null;
  displayUsername: string | null;
  email: string;
  phone: string | null;
  department: {
    id: string;
    code: string;
    name: string;
  };
  position: {
    id: string;
    code: string;
    name: string;
  };
  employmentStatus: EmploymentStatus;
  hireDate: string;
  resignedAt: string | null;
  profileImageUrl: string | null;
  isActive: boolean;
  roles: RoleSummary[];
  createdAt: string;
  updatedAt: string;
}

export interface AuthMeData {
  user: AuthUserProfile;
  session: {
    id: string;
    expiresAt: string;
  };
}

export interface UserSessionItem {
  id: string;
  expiresAt: string;
  createdAt: string;
  ipAddress: string | null;
  userAgent: string | null;
  isCurrent: boolean;
}

export interface AdminAccountItem {
  id: string;
  username: string | null;
  displayUsername: string | null;
  name: string;
  email: string;
  isActive: boolean;
  roles: RoleSummary[];
  createdAt: string;
  updatedAt: string;
}

export type PermissionEffect = "ALLOW" | "DENY";

export interface PermissionCatalogItem {
  id: string;
  key: PermissionKey;
  module: string;
  name: string;
  description: string | null;
  defaultScope: DataScope;
}

export interface RolePermissionAssignment {
  permissionId: string;
  key: PermissionKey;
  module: string;
  name: string;
  scope: DataScope;
}

export interface RoleItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  userCount: number;
  permissionCount: number;
  permissions: RolePermissionAssignment[];
  createdAt: string;
  updatedAt: string;
}

export interface UserPermissionOverrideItem {
  permissionId: string;
  key: PermissionKey;
  module: string;
  name: string;
  effect: PermissionEffect;
  scope: DataScope;
}

export interface UserAccessDetail {
  userId: string;
  username: string | null;
  name: string;
  isActive: boolean;
  roles: RoleSummary[];
  overrides: UserPermissionOverrideItem[];
  effectivePermissions: PermissionKey[];
}

export interface AuditLogItem {
  id: string;
  actor: {
    id: string;
    username: string | null;
    name: string;
  } | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  summary: string;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  isRead: boolean;
  readAt: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface NotificationListData {
  items: NotificationItem[];
  unreadCount: number;
}

export interface SystemSettingsData {
  companyName: string;
  timezone: string;
  dateFormat: string;
  notificationsEnabled: boolean;
  updatedAt: string | null;
}

export interface DashboardSummaryData {
  companyName: string;
  employees: {
    total: number;
    active: number;
    probation: number;
    onLeave: number;
    offboarded: number;
  };
  departments: {
    total: number;
    active: number;
    breakdown: Array<{
      id: string;
      code: string;
      name: string;
      employeeCount: number;
    }>;
  };
  positions: {
    total: number;
    active: number;
  };
  accounts: {
    total: number;
    active: number;
    activeSessions: number;
  };
  roles: {
    total: number;
  };
  unreadNotifications: number;
  recentAuditLogs: AuditLogItem[] | null;
}

