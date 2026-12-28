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
  workScheduleMode: "STANDARD" | "FLEXIBLE";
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

export type AttendanceOtReviewStatus = "AUTO" | "VERIFIED" | "ADJUSTED";

export interface AttendanceSessionItem {
  id: string;
  attendanceRecordId: string;
  sessionNumber: number;
  clockInAt: string;
  clockInSite: CompanySiteSummary | null;
  clockOutAt: string | null;
  clockOutSite: CompanySiteSummary | null;
  durationMinutes: number | null;
  status: "OPEN" | "CLOSED";
}

export interface AttendanceOtReviewItem {
  id: string;
  attendanceRecordId: string;
  status: AttendanceOtReviewStatus;
  approvedOt15Minutes: number;
  approvedHolidayBaseMinutes: number;
  approvedHolidayOt3Minutes: number;
  reviewedBy: { id: string; name: string } | null;
  reviewedAt: string | null;
  reviewNote: string | null;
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
    workScheduleMode: "STANDARD" | "FLEXIBLE";
  };
  workDate: string; // YYYY-MM-DD (Asia/Bangkok)
  status: "CHECKED_IN" | "COMPLETED";
  checkInAt: string | null;
  checkInSite: CompanySiteSummary | null;
  checkOutAt: string | null;
  checkOutSite: CompanySiteSummary | null;
  checkInEvidence: AttendanceEvidenceSummary | null;
  checkOutEvidence: AttendanceEvidenceSummary | null;
  sessions?: AttendanceSessionItem[];
  otReview?: AttendanceOtReviewItem | null;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceTodayStatus {
  workDate: string;
  serverTime: string;
  workScheduleMode: "STANDARD" | "FLEXIBLE";
  dayStatus: AttendanceDayStatus;
  primaryAction: AttendancePrimaryAction;
  record: AttendanceRecordItem | null;
  sessions: AttendanceSessionItem[];
  openSession: AttendanceSessionItem | null;
  totalWorkedMinutesToday: number;
  gpsPolicy: {
    warnAccuracyMeters: number;
    maxAccuracyMeters: number;
  };
  otPolicy: {
    flexWeekdayRegularMinutes: number;
    flexSaturdayRegularMinutes: number;
    flexHolidayBaseMinutes: number;
    otRateWeekday: number;
    otRateHolidayBase: number;
    otRateHolidayOvertime: number;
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

export type AttendanceCorrectionType =
  | "MISSING_CHECK_IN"
  | "MISSING_CHECK_OUT"
  | "EDIT_TIME";

export type AttendanceCorrectionStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";

export interface AttendanceCorrectionRequestItem {
  id: string;
  userId: string;
  employee: {
    userId: string;
    name: string;
    username: string | null;
    employeeCode: string | null;
    departmentName: string | null;
  };
  attendanceRecordId: string | null;
  workDate: string; // YYYY-MM-DD
  correctionType: AttendanceCorrectionType;
  requestedCheckInAt: string | null;
  requestedCheckOutAt: string | null;
  requestedSite: CompanySiteSummary | null;
  originalCheckInAt: string | null;
  originalCheckOutAt: string | null;
  reason: string;
  status: AttendanceCorrectionStatus;
  reviewedBy: { id: string; name: string } | null;
  reviewedAt: string | null;
  reviewComment: string | null;
  createdAt: string;
  updatedAt: string;
}

// =============================================================================
// Phase 6: Leave Management Module Types
// =============================================================================

export type LeaveRequestStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
export type BlackoutEnforcementMode = "WARN" | "BLOCK";

export interface CompanyHolidayItem {
  id: string;
  holidayDate: string;
  nameTh: string;
  nameEn: string;
  year: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LeaveTypeItem {
  id: string;
  code: string;
  nameTh: string;
  nameEn: string;
  description: string | null;
  isActive: boolean;
  isPaid: boolean;
  deductsBalance: boolean;
  allowFullDay: boolean;
  allowHalfDay: boolean;
  allowHourly: boolean;
  minNoticeDays: number;
  allowAdvanceLeave: boolean;
  maxAdvanceDays: number | null;
  allowRetroactive: boolean;
  maxRetroactiveDays: number | null;
  requiresAttachment: boolean;
  attachmentRequiredAfterDays: number | null;
  requiresHandoverPerson: boolean;
  maxCarryOverDays: number | null;
  colorTag: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeaveBalanceItem {
  id: string;
  userId: string;
  employee: {
    userId: string;
    name: string;
    username: string | null;
    employeeCode: string | null;
    departmentId: string | null;
    departmentName: string | null;
  };
  leaveType: {
    id: string;
    code: string;
    nameTh: string;
    nameEn: string;
    colorTag: string;
    deductsBalance: boolean;
  };
  year: number;
  entitledDays: number;
  pendingDays: number;
  usedDays: number;
  remainingDays: number;
  entitledMinutes: number;
  pendingMinutes: number;
  usedMinutes: number;
  remainingMinutes: number;
  updatedAt: string;
}

export interface LeaveBalanceAdjustmentItem {
  id: string;
  balanceId: string;
  userId: string;
  leaveTypeId: string;
  year: number;
  deltaDays: number;
  deltaMinutes: number;
  reason: string;
  actorName: string | null;
  createdAt: string;
}

export interface LeaveBlackoutPeriodItem {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  departmentId: string | null;
  departmentName: string | null;
  restrictedLeaveTypeIds: string[];
  enforcementMode: BlackoutEnforcementMode;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LeaveAttachmentItem {
  id: string;
  leaveRequestId: string;
  storageObjectId: string;
  originalFileName: string;
  mimeType: string;
  byteSize: number;
  createdAt: string;
}

export interface ApprovalActionItem {
  id: string;
  requestType: string;
  requestId: string;
  stepOrder: number;
  approverId: string | null;
  approverName: string | null;
  decision: string;
  comment: string | null;
  actedAt: string;
}

export interface LeaveRequestItem {
  id: string;
  userId: string;
  employee: {
    userId: string;
    name: string;
    username: string | null;
    employeeCode: string | null;
    departmentId: string | null;
    departmentName: string | null;
  };
  leaveType: {
    id: string;
    code: string;
    nameTh: string;
    nameEn: string;
    colorTag: string;
    isPaid: boolean;
    deductsBalance: boolean;
  };
  year: number;
  durationType: "FULL_DAY" | "HALF_DAY" | "HOURLY";
  startDate: string;
  endDate: string;
  halfDayPeriod: "MORNING" | "AFTERNOON" | null;
  startTime: string | null;
  endTime: string | null;
  totalDays: number;
  totalMinutes: number;
  reason: string;
  handoverEmployee: {
    userId: string;
    name: string;
    employeeCode: string | null;
  } | null;
  handoverNotes: string | null;
  blackoutAcknowledged: boolean;
  status: LeaveRequestStatus;
  decidedByName: string | null;
  decidedAt: string | null;
  decisionComment: string | null;
  cancelledAt: string | null;
  attachments: LeaveAttachmentItem[];
  approvalHistory: ApprovalActionItem[];
  createdAt: string;
  updatedAt: string;
}

export interface LeaveDurationPreviewResult {
  totalDays: number;
  totalMinutes: number;
  workdaysCount: number;
  excludedDaysCount: number;
  breakdown: Array<{
    date: string;
    dayType: "WEEKDAY" | "SATURDAY" | "SUNDAY";
    counted: boolean;
    days: number;
    minutes: number;
    excludedReason: "SUNDAY" | "HOLIDAY" | null;
    holidayName?: string | null;
  }>;
  blackoutWarnings: Array<{
    id: string;
    name: string;
    startDate: string;
    endDate: string;
    enforcementMode: BlackoutEnforcementMode;
  }>;
  attachmentRequired: boolean;
  handoverRequired: boolean;
  balanceImpact: {
    deductsBalance: boolean;
    currentRemainingDays: number | null;
    projectedRemainingDays: number | null;
    sufficient: boolean;
  };
}

export interface ApprovedLeaveDayOverlay {
  date: string;
  requestId: string;
  leaveTypeCode: string;
  leaveTypeNameTh: string;
  leaveTypeNameEn: string;
  colorTag: string;
  durationType: "FULL_DAY" | "HALF_DAY" | "HOURLY";
  halfDayPeriod: "MORNING" | "AFTERNOON" | null;
  totalDays: number;
}

export interface LeaveReportEmployeeRow {
  userId: string;
  employeeCode: string | null;
  name: string;
  username: string | null;
  departmentId: string | null;
  departmentName: string | null;
  sickDays: number;
  personalDays: number;
  annualDays: number;
  otherPaidDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  unpaidLeaveMinutes: number;
  totalApprovedDays: number;
  pendingCount: number;
  pendingDays: number;
}

export interface LeaveReportTransactionRow {
  id: string;
  userId: string;
  employeeCode: string | null;
  employeeName: string;
  departmentName: string | null;
  leaveTypeCode: string;
  leaveTypeNameTh: string;
  leaveTypeNameEn: string;
  isPaid: boolean;
  durationType: "FULL_DAY" | "HALF_DAY" | "HOURLY";
  startDate: string;
  endDate: string;
  totalDays: number;
  proratedDays: number;
  proratedMinutes: number;
  isProrated: boolean;
  status: LeaveRequestStatus;
  reason: string;
  handoverName: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
  attachmentCount: number;
}

export interface LeaveReportSummaryData {
  period: {
    from: string;
    to: string;
    year: number;
  };
  kpis: {
    totalApprovedDays: number;
    paidLeaveDays: number;
    unpaidLeaveDays: number;
    unpaidLeaveMinutes: number;
    pendingRequestsCount: number;
    pendingDaysCount: number;
    employeesWithLeave: number;
  };
  byDepartment: Array<{
    departmentName: string;
    paidLeaveDays: number;
    unpaidLeaveDays: number;
    totalApprovedDays: number;
    pendingCount: number;
  }>;
  byLeaveType: Array<{
    code: string;
    nameTh: string;
    nameEn: string;
    colorTag: string;
    isPaid: boolean;
    totalDays: number;
    requestCount: number;
  }>;
  employees: LeaveReportEmployeeRow[];
  transactions: LeaveReportTransactionRow[];
  balances: LeaveBalanceItem[];
}

export interface PayrollMasterRow {
  userId: string;
  employeeCode: string | null;
  name: string;
  departmentName: string | null;
  workedDays: number;
  completedDays: number;
  missingCheckoutDays: number;
  lateCount: number;
  totalLateMinutes: number;
  totalEarlyLeaveMinutes: number;
  regularHours: number;
  otMinutes: number;
  otHours: number;
  sickDays: number;
  personalDays: number;
  annualDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  unpaidLeaveMinutes: number;
  pendingLeaveCount: number;
  pendingLeaveDays: number;
  nongKhaiDays: number;
  nakhonPhanomDays: number;
  laemChabangDays: number;
  otherSiteDays: number;
}

// =============================================================================
// Field Tracker (Off-site Work & Route Map) Module Types
// =============================================================================

export type FieldJobStatus = "ONGOING" | "COMPLETED";
export type FieldCheckInType = "START" | "CHECKPOINT" | "END";
export type FieldRoutePreference = "fastest" | "shortest";

export interface FieldJobTypeDto {
  id: string;
  name: string;
  color: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FieldCheckInDto {
  id: string;
  jobId: string;
  userId: string;
  jobTypeId: string | null;
  jobType: {
    id: string;
    name: string;
    color: string;
  } | null;
  type: FieldCheckInType;
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  isLowAccuracy: boolean;
  detectedSite: {
    id: string;
    code: string;
    nameTh: string;
    nameEn: string;
  } | null;
  distanceMeters: number | null;
  storageObjectId: string;
  note: string;
  checkedAt: string;
}

export interface FieldJobDto {
  id: string;
  userId: string;
  employee: {
    userId: string;
    name: string;
    username: string | null;
    employeeCode: string | null;
    departmentId: string | null;
    departmentName: string | null;
  };
  workDate: string;
  status: FieldJobStatus;
  startedAt: string;
  endedAt: string | null;
  isForceEnded: boolean;
  forceEndReason: string | null;
  note: string;
  checkIns: FieldCheckInDto[];
  createdAt: string;
  updatedAt: string;
}

export interface FieldRouteGeometryResult {
  fallback: boolean;
  /** Array of [latitude, longitude] pairs for Leaflet Polyline */
  coordinates: Array<[number, number]>;
  distanceMeters: number | null;
  durationSeconds: number | null;
}


