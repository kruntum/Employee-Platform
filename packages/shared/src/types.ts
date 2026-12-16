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

// ---- Error Reporting / Error Cost Analysis ----

export const EXPORT_JOB_SOURCES = [
  "MANUAL",
  "IMPORT_CSV",
  "IMPORT_EXCEL",
] as const;
export type ExportJobSource = (typeof EXPORT_JOB_SOURCES)[number];

export const EXPORT_JOB_COMPLETENESS_VALUES = [
  "COMPLETE",
  "PARTIAL_LEGACY",
  "ERROR_ONLY_PLACEHOLDER",
] as const;
export type ExportJobCompleteness =
  (typeof EXPORT_JOB_COMPLETENESS_VALUES)[number];

export const RESPONSIBLE_PARTY_TYPES = [
  "COMPANY_CUSTOMS",
  "OTHER_DEPARTMENT",
  "CUSTOMER",
  "EXTERNAL_CUSTOMS",
  "OTHER",
] as const;
export type ResponsiblePartyType = (typeof RESPONSIBLE_PARTY_TYPES)[number];

export const ERROR_REPORT_STATUSES = [
  "OPEN",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
] as const;
export type ErrorReportStatus = (typeof ERROR_REPORT_STATUSES)[number];

export interface ErrorLookupOption {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
}

export interface ExportJobItem {
  id: string;
  jobCode: string;
  exportDate: string;
  invoiceNo: string;
  containerNo: string | null;
  shipmentRef: string | null;
  documentType: { id: string; code: string; name: string } | null;
  operatorDepartment: { id: string; code: string; name: string } | null;
  operatorEmployee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    nickname: string | null;
  } | null;
  operatorPosition: { id: string; code: string; name: string } | null;
  source: ExportJobSource;
  dataCompleteness: ExportJobCompleteness;
  errorReportCount: number;
  rawImportData?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface ErrorCostItem {
  id: string;
  errorReportId: string;
  costType: { id: string; code: string; name: string };
  amount: string | null; // numeric string or null when unknown (never auto-zeroed)
  currency: string;
  incurredDate: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CurrencyCostTotal {
  currency: string;
  totalAmount: number;
  knownCostCount: number;
  unknownCostCount: number;
}

export interface ErrorReportItem {
  id: string;
  exportJob: {
    id: string;
    jobCode: string;
    exportDate: string;
    invoiceNo: string;
    containerNo: string | null;
    shipmentRef: string | null;
    dataCompleteness: ExportJobCompleteness;
    operatorDepartment: { id: string; code: string; name: string } | null;
    operatorEmployee: {
      id: string;
      employeeCode: string;
      firstName: string;
      lastName: string;
      nickname: string | null;
    } | null;
    operatorPosition: { id: string; code: string; name: string } | null;
  };
  reportedDate: string;
  reporterEmployee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    nickname: string | null;
  } | null;
  reporterExternalName: string | null;
  responsiblePartyType: ResponsiblePartyType;
  responsibleDepartment: { id: string; code: string; name: string } | null;
  responsibleEmployee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    nickname: string | null;
  } | null;
  responsiblePosition: { id: string; code: string; name: string } | null;
  responsibleExternalName: string | null;
  documentType: { id: string; code: string; name: string };
  errorSummary: string;
  errorDescription: string | null;
  correctiveAction: string | null;
  status: ErrorReportStatus;
  costs: ErrorCostItem[];
  costTotals: CurrencyCostTotal[];
  hasUnknownCost: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DuplicateCheckResult {
  hasDuplicates: boolean;
  matches: Array<{
    id: string;
    reportedDate: string;
    invoiceNo: string;
    containerNo: string | null;
    errorSummary: string;
    status: ErrorReportStatus;
  }>;
}

export interface ErrorAnalyticsBreakdownRow {
  key: string;
  label: string;
  code?: string | null;
  errorReportCount: number;
  affectedJobCount: number;
  totalExportJobCount?: number | null;
  errorRatePercent?: number | null;
  costsByCurrency: Array<{
    currency: string;
    totalAmount: number;
    avgPerAffectedJob: number | null;
    unknownCostCount: number;
  }>;
}

export interface ErrorAnalyticsSummary {
  errorReportCount: number;
  affectedJobCount: number;
  totalExportJobCount: number;
  placeholderJobCount: number;
  denominatorStatus: "COMPLETE" | "PARTIAL_DATA" | "MISSING_EXPORT_JOBS";
  errorRatePercent: number | null;
  costsByCurrency: Array<{
    currency: string;
    totalAmount: number;
    avgPerAffectedJob: number | null;
    knownCostCount: number;
    unknownCostCount: number;
  }>;
  byResponsibleParty: ErrorAnalyticsBreakdownRow[];
  byDepartment: ErrorAnalyticsBreakdownRow[];
  byEmployee: ErrorAnalyticsBreakdownRow[];
  byPosition: ErrorAnalyticsBreakdownRow[];
  byDocumentType: ErrorAnalyticsBreakdownRow[];
}

export interface ImportPreviewRowResult {
  rowIndex: number;
  status: "READY" | "UPDATE" | "DUPLICATE" | "ERROR";
  errors: string[];
  warnings: string[];
  matchedEmployee?: { id: string; employeeCode: string; name: string } | null;
  matchedDepartment?: { id: string; code: string; name: string } | null;
  matchedDocumentType?: { id: string; code: string; name: string } | null;
  raw: Record<string, unknown>;
}

export interface ImportPreviewResponse {
  mode: "EXPORT_JOBS" | "ERROR_REPORTS";
  totalRows: number;
  readyCount: number;
  updateCount: number;
  duplicateCount: number;
  errorCount: number;
  rows: ImportPreviewRowResult[];
}

export interface ImportCommitResponse {
  mode: "EXPORT_JOBS" | "ERROR_REPORTS";
  insertedCount: number;
  updatedCount: number;
  skippedDuplicateCount: number;
  skippedErrorCount: number;
  placeholderJobsCreated: number;
}

// =============================================================================
// Smart Attendance, Geofences & Private Object Storage Types
// =============================================================================

export type AttendanceEventType = "CHECK_IN" | "CHECK_OUT";
export type AttendanceDayStatus = "NOT_CHECKED_IN" | "CHECKED_IN" | "COMPLETED";
export type AttendancePrimaryAction = "CHECK_IN" | "CHECK_OUT" | "COMPLETED";

export interface CompanySiteSummary {
  id: string;
  code: string;
  nameTh: string;
  nameEn: string;
  address: string | null;
  isActive: boolean;
}

export interface SiteGeofenceItem {
  id: string;
  siteId: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  priority: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CompanySiteWithGeofences extends CompanySiteSummary {
  geofences: SiteGeofenceItem[];
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceEvidenceSummary {
  id: string;
  eventType: AttendanceEventType;
  storageObjectId: string;
  mimeType: string;
  byteSize: number;
  width: number | null;
  height: number | null;
  sha256: string;
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  distanceMeters: number;
  detectedSite: CompanySiteSummary;
  matchedGeofenceName: string;
  validationResult: string;
  isSuspicious: boolean;
  suspiciousReason: string | null;
  serverTimestamp: string;
}

export interface AttendanceRecordItem {
  id: string;
  userId: string;
  employee: {
    userId: string;
    name: string;
    username: string | null;
    employeeCode: string | null;
    departmentName: string | null;
  };
  workDate: string; // YYYY-MM-DD (Asia/Bangkok)
  status: "CHECKED_IN" | "COMPLETED";
  checkInAt: string | null;
  checkInSite: CompanySiteSummary | null;
  checkOutAt: string | null;
  checkOutSite: CompanySiteSummary | null;
  checkInEvidence: AttendanceEvidenceSummary | null;
  checkOutEvidence: AttendanceEvidenceSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceTodayStatus {
  workDate: string;
  serverTime: string;
  dayStatus: AttendanceDayStatus;
  primaryAction: AttendancePrimaryAction;
  record: AttendanceRecordItem | null;
  gpsPolicy: {
    warnAccuracyMeters: number;
    maxAccuracyMeters: number;
  };
}

export interface AttendanceSubmitResult {
  eventType: AttendanceEventType;
  idempotentReplay: boolean;
  detectedSite: CompanySiteSummary;
  distanceMeters: number;
  serverTimestamp: string;
  isSuspicious: boolean;
  suspiciousReason: string | null;
  record: AttendanceRecordItem;
}

export interface AttendanceValidationEventItem {
  id: string;
  userId: string | null;
  userName: string | null;
  eventType: AttendanceEventType;
  result: string;
  latitude: number | null;
  longitude: number | null;
  accuracyMeters: number | null;
  matchedSiteNameTh: string | null;
  matchedSiteNameEn: string | null;
  distanceMeters: number | null;
  reason: string | null;
  ipAddress: string | null;
  createdAt: string;
}

