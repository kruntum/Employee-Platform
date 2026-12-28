import type {
  AdminAccountItem,
  ApiErrorResponse,
  ApiSuccessResponse,
  ApprovedLeaveDayOverlay,
  AttendanceCorrectionRequestItem,
  AttendanceCorrectionStatus,
  AttendanceCorrectionType,
  AttendanceOtReviewItem,
  AttendanceRecordItem,
  AttendanceSubmitResult,
  AttendanceTodayStatus,
  AttendanceValidationEventItem,
  AuditLogItem,
  AuthMeData,
  CompanyHolidayItem,
  CompanySiteSummary,
  CompanySiteWithGeofences,
  OtPolicyConfig,
  WorkScheduleMode,
  LeaveAttachmentItem,
  LeaveBalanceAdjustmentItem,
  LeaveBalanceItem,
  LeaveBlackoutPeriodItem,
  LeaveDurationPreviewResult,
  LeaveRequestItem,
  LeaveRequestStatus,
  LeaveTypeItem,
  LeaveReportSummaryData,
  PayrollMasterRow,
  DashboardSummaryData,
  DataScope,
  DepartmentItem,
  DuplicateCheckResult,
  EmployeeMemberItem,
  EmploymentStatus,
  ErrorAnalyticsSummary,
  ErrorCode,
  ErrorLookupOption,
  ErrorReportItem,
  ErrorReportStatus,
  ExportJobCompleteness,
  ExportJobItem,
  ExportJobSource,
  FieldCheckInDto,
  FieldJobDto,
  FieldJobTypeDto,
  FieldRouteGeometryResult,
  FieldRoutePreference,
  HealthCheckData,
  ImportCommitResponse,
  ImportPreviewResponse,
  NotificationListData,
  PaginatedResponse,
  PermissionCatalogItem,
  PermissionEffect,
  PositionItem,
  ResponsiblePartyType,
  RoleItem,
  SystemSettingsData,
  UserAccessDetail,
  UserSessionItem,
} from "@employee-platform/shared";

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: ErrorCode;
  public readonly details?: Array<{ field?: string; message: string }>;
  public readonly requestId?: string;

  constructor(params: {
    status: number;
    code: ErrorCode;
    message: string;
    details?: Array<{ field?: string; message: string }>;
    requestId?: string;
  }) {
    super(params.message);
    this.name = "ApiClientError";
    this.status = params.status;
    this.code = params.code;
    this.details = params.details;
    this.requestId = params.requestId;
  }
}

export interface ApiClientOptions {
  baseUrl?: string;
}

export function createApiClient(options: ApiClientOptions = {}) {
  const baseUrl = (options.baseUrl ?? "").replace(/\/$/, "");

  async function request<T>(
    path: string,
    init: RequestInit = {}
  ): Promise<ApiSuccessResponse<T>> {
    const headers = new Headers(init.headers);
    if (!headers.has("Accept")) {
      headers.set("Accept", "application/json");
    }
    if (
      init.body &&
      !(init.body instanceof FormData) &&
      !headers.has("Content-Type")
    ) {
      headers.set("Content-Type", "application/json");
    }

    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });

    const contentType = response.headers.get("content-type") ?? "";
    const isJson = contentType.includes("application/json");
    const payload = isJson ? ((await response.json()) as unknown) : null;

    if (!response.ok) {
      const errorPayload = payload as Partial<ApiErrorResponse> | null;
      throw new ApiClientError({
        status: response.status,
        code: errorPayload?.error?.code ?? "INTERNAL_ERROR",
        message:
          errorPayload?.error?.message ??
          `Request failed with status ${response.status}`,
        details: errorPayload?.error?.details,
        requestId: errorPayload?.error?.requestId,
      });
    }

    return payload as ApiSuccessResponse<T>;
  }

  async function requestPaginated<T>(
    path: string,
    init: RequestInit = {}
  ): Promise<PaginatedResponse<T>> {
    const res = await request<T[]>(path, init);
    return res as unknown as PaginatedResponse<T>;
  }

  return {
    request,
    requestPaginated,
    health: {
      check: () => request<HealthCheckData>("/api/health"),
    },
    me: {
      get: () => request<AuthMeData>("/api/me"),
      listSessions: () => request<UserSessionItem[]>("/api/me/sessions"),
      revokeSession: (sessionId: string) =>
        request<{ revoked: boolean }>(`/api/me/sessions/${encodeURIComponent(sessionId)}`, {
          method: "DELETE",
        }),
    },
    adminAccounts: {
      list: (params?: { page?: number; pageSize?: number; search?: string }) => {
        const qs = new URLSearchParams();
        if (params?.page) qs.set("page", String(params.page));
        if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
        if (params?.search) qs.set("search", params.search);
        const query = qs.toString();
        return requestPaginated<AdminAccountItem>(
          `/api/admin/accounts${query ? `?${query}` : ""}`
        );
      },
      create: (body: {
        username: string;
        name: string;
        email: string;
        password: string;
        roleCodes: string[];
      }) =>
        request<AdminAccountItem>("/api/admin/accounts", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      update: (
        id: string,
        body: {
          username?: string;
          name?: string;
          email?: string;
          isActive?: boolean;
          password?: string;
        }
      ) =>
        request<AdminAccountItem>(`/api/admin/accounts/${encodeURIComponent(id)}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      revokeSessions: (id: string) =>
        request<{ revokedCount: number }>(
          `/api/admin/accounts/${encodeURIComponent(id)}/revoke-sessions`,
          { method: "POST" }
        ),
    },
    departments: {
      list: (params?: {
        page?: number;
        pageSize?: number;
        search?: string;
        isActive?: boolean;
      }) => {
        const qs = new URLSearchParams();
        if (params?.page) qs.set("page", String(params.page));
        if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
        if (params?.search) qs.set("search", params.search);
        if (params?.isActive !== undefined)
          qs.set("isActive", String(params.isActive));
        const query = qs.toString();
        return requestPaginated<DepartmentItem>(
          `/api/departments${query ? `?${query}` : ""}`
        );
      },
      get: (id: string) =>
        request<DepartmentItem>(`/api/departments/${encodeURIComponent(id)}`),
      create: (body: {
        code: string;
        name: string;
        description?: string | null;
        isActive?: boolean;
      }) =>
        request<DepartmentItem>("/api/departments", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      update: (
        id: string,
        body: {
          code?: string;
          name?: string;
          description?: string | null;
          isActive?: boolean;
        }
      ) =>
        request<DepartmentItem>(`/api/departments/${encodeURIComponent(id)}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      delete: (id: string) =>
        request<{ deleted: boolean }>(
          `/api/departments/${encodeURIComponent(id)}`,
          { method: "DELETE" }
        ),
    },
    positions: {
      list: (params?: {
        page?: number;
        pageSize?: number;
        search?: string;
        isActive?: boolean;
      }) => {
        const qs = new URLSearchParams();
        if (params?.page) qs.set("page", String(params.page));
        if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
        if (params?.search) qs.set("search", params.search);
        if (params?.isActive !== undefined)
          qs.set("isActive", String(params.isActive));
        const query = qs.toString();
        return requestPaginated<PositionItem>(
          `/api/positions${query ? `?${query}` : ""}`
        );
      },
      get: (id: string) =>
        request<PositionItem>(`/api/positions/${encodeURIComponent(id)}`),
      create: (body: {
        code: string;
        name: string;
        description?: string | null;
        isActive?: boolean;
      }) =>
        request<PositionItem>("/api/positions", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      update: (
        id: string,
        body: {
          code?: string;
          name?: string;
          description?: string | null;
          isActive?: boolean;
        }
      ) =>
        request<PositionItem>(`/api/positions/${encodeURIComponent(id)}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      delete: (id: string) =>
        request<{ deleted: boolean }>(
          `/api/positions/${encodeURIComponent(id)}`,
          { method: "DELETE" }
        ),
    },
    members: {
      list: (params?: {
        page?: number;
        pageSize?: number;
        search?: string;
        departmentId?: string;
        positionId?: string;
        employmentStatus?: EmploymentStatus;
        isActive?: boolean;
      }) => {
        const qs = new URLSearchParams();
        if (params?.page) qs.set("page", String(params.page));
        if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
        if (params?.search) qs.set("search", params.search);
        if (params?.departmentId) qs.set("departmentId", params.departmentId);
        if (params?.positionId) qs.set("positionId", params.positionId);
        if (params?.employmentStatus)
          qs.set("employmentStatus", params.employmentStatus);
        if (params?.isActive !== undefined)
          qs.set("isActive", String(params.isActive));
        const query = qs.toString();
        return requestPaginated<EmployeeMemberItem>(
          `/api/members${query ? `?${query}` : ""}`
        );
      },
      get: (id: string) =>
        request<EmployeeMemberItem>(`/api/members/${encodeURIComponent(id)}`),
      create: (body: {
        employeeCode: string;
        firstName: string;
        lastName: string;
        nickname?: string | null;
        username: string;
        email: string;
        phone?: string | null;
        password: string;
        departmentId: string;
        positionId: string;
        employmentStatus?: EmploymentStatus;
        workScheduleMode?: WorkScheduleMode;
        hireDate: string;
        profileImageUrl?: string | null;
        roleCodes?: string[];
      }) =>
        request<EmployeeMemberItem>("/api/members", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      update: (
        id: string,
        body: {
          employeeCode?: string;
          firstName?: string;
          lastName?: string;
          nickname?: string | null;
          username?: string;
          email?: string;
          phone?: string | null;
          password?: string;
          departmentId?: string;
          positionId?: string;
          employmentStatus?: EmploymentStatus;
          workScheduleMode?: WorkScheduleMode;
          hireDate?: string;
          resignedAt?: string | null;
          profileImageUrl?: string | null;
          isActive?: boolean;
        }
      ) =>
        request<EmployeeMemberItem>(`/api/members/${encodeURIComponent(id)}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      offboard: (
        id: string,
        body: {
          employmentStatus: "RESIGNED" | "TERMINATED";
          resignedAt: string;
          disableLogin: boolean;
          reason?: string;
        }
      ) =>
        request<EmployeeMemberItem>(
          `/api/members/${encodeURIComponent(id)}/offboard`,
          {
            method: "POST",
            body: JSON.stringify(body),
          }
        ),
    },
    permissions: {
      list: () => request<PermissionCatalogItem[]>("/api/permissions"),
    },
    roles: {
      list: () => request<RoleItem[]>("/api/roles"),
      get: (id: string) =>
        request<RoleItem>(`/api/roles/${encodeURIComponent(id)}`),
      create: (body: {
        code: string;
        name: string;
        description?: string | null;
        permissions?: Array<{ permissionKey: string; scope?: DataScope }>;
      }) =>
        request<RoleItem>("/api/roles", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      update: (
        id: string,
        body: { name?: string; description?: string | null }
      ) =>
        request<RoleItem>(`/api/roles/${encodeURIComponent(id)}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      delete: (id: string) =>
        request<{ deleted: boolean }>(`/api/roles/${encodeURIComponent(id)}`, {
          method: "DELETE",
        }),
      setPermissions: (
        id: string,
        permissions: Array<{ permissionKey: string; scope: DataScope }>
      ) =>
        request<RoleItem>(
          `/api/roles/${encodeURIComponent(id)}/permissions`,
          {
            method: "PUT",
            body: JSON.stringify({ permissions }),
          }
        ),
      getUserAccess: (userId: string) =>
        request<UserAccessDetail>(
          `/api/roles/users/${encodeURIComponent(userId)}/access`
        ),
      setUserRoles: (userId: string, roleIds: string[]) =>
        request<UserAccessDetail>(
          `/api/roles/users/${encodeURIComponent(userId)}/roles`,
          {
            method: "PUT",
            body: JSON.stringify({ roleIds }),
          }
        ),
      setUserPermissions: (
        userId: string,
        overrides: Array<{
          permissionKey: string;
          effect: PermissionEffect;
          scope: DataScope;
        }>
      ) =>
        request<UserAccessDetail>(
          `/api/roles/users/${encodeURIComponent(userId)}/permissions`,
          {
            method: "PUT",
            body: JSON.stringify({ overrides }),
          }
        ),
    },
    auditLogs: {
      list: (params?: {
        page?: number;
        pageSize?: number;
        search?: string;
        action?: string;
        resourceType?: string;
        from?: string;
        to?: string;
      }) => {
        const qs = new URLSearchParams();
        if (params?.page) qs.set("page", String(params.page));
        if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
        if (params?.search) qs.set("search", params.search);
        if (params?.action) qs.set("action", params.action);
        if (params?.resourceType) qs.set("resourceType", params.resourceType);
        if (params?.from) qs.set("from", params.from);
        if (params?.to) qs.set("to", params.to);
        const query = qs.toString();
        return requestPaginated<AuditLogItem>(
          `/api/audit-logs${query ? `?${query}` : ""}`
        );
      },
    },
    notifications: {
      list: (limit?: number) =>
        request<NotificationListData>(
          `/api/notifications${limit ? `?limit=${limit}` : ""}`
        ),
      markRead: (id: string) =>
        request<{ updated: boolean }>(
          `/api/notifications/${encodeURIComponent(id)}/read`,
          { method: "PATCH" }
        ),
      markAllRead: () =>
        request<{ updatedCount: number }>("/api/notifications/read-all", {
          method: "POST",
        }),
      broadcast: (body: {
        title: string;
        body: string;
        type?: "info" | "warning" | "announcement";
        link?: string | null;
      }) =>
        request<{ sentCount: number }>("/api/notifications/broadcast", {
          method: "POST",
          body: JSON.stringify(body),
        }),
    },
    settings: {
      get: () => request<SystemSettingsData>("/api/settings"),
      update: (body: {
        companyName: string;
        timezone: string;
        dateFormat: "YYYY-MM-DD" | "DD/MM/YYYY" | "MM/DD/YYYY";
        notificationsEnabled: boolean;
      }) =>
        request<SystemSettingsData>("/api/settings", {
          method: "PUT",
          body: JSON.stringify(body),
        }),
    },
    dashboard: {
      summary: () => request<DashboardSummaryData>("/api/dashboard/summary"),
    },
    errorReporting: {
      listDocumentTypes: () =>
        request<ErrorLookupOption[]>("/api/error-reports/document-types"),
      createDocumentType: (body: {
        code: string;
        name: string;
        description?: string | null;
        isActive?: boolean;
      }) =>
        request<ErrorLookupOption>("/api/error-reports/document-types", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      updateDocumentType: (
        id: string,
        body: Partial<{
          code: string;
          name: string;
          description: string | null;
          isActive: boolean;
        }>
      ) =>
        request<ErrorLookupOption>(
          `/api/error-reports/document-types/${encodeURIComponent(id)}`,
          {
            method: "PATCH",
            body: JSON.stringify(body),
          }
        ),
      listCostTypes: () =>
        request<ErrorLookupOption[]>("/api/error-reports/cost-types"),
      createCostType: (body: {
        code: string;
        name: string;
        description?: string | null;
        isActive?: boolean;
      }) =>
        request<ErrorLookupOption>("/api/error-reports/cost-types", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      updateCostType: (
        id: string,
        body: Partial<{
          code: string;
          name: string;
          description: string | null;
          isActive: boolean;
        }>
      ) =>
        request<ErrorLookupOption>(
          `/api/error-reports/cost-types/${encodeURIComponent(id)}`,
          {
            method: "PATCH",
            body: JSON.stringify(body),
          }
        ),
      listExportJobs: (params?: {
        page?: number;
        pageSize?: number;
        search?: string;
        from?: string;
        to?: string;
        departmentId?: string;
        employeeId?: string;
        documentTypeId?: string;
        dataCompleteness?: ExportJobCompleteness;
      }) => {
        const qs = new URLSearchParams();
        if (params?.page) qs.set("page", String(params.page));
        if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
        if (params?.search) qs.set("search", params.search);
        if (params?.from) qs.set("from", params.from);
        if (params?.to) qs.set("to", params.to);
        if (params?.departmentId) qs.set("departmentId", params.departmentId);
        if (params?.employeeId) qs.set("employeeId", params.employeeId);
        if (params?.documentTypeId) qs.set("documentTypeId", params.documentTypeId);
        if (params?.dataCompleteness)
          qs.set("dataCompleteness", params.dataCompleteness);
        const query = qs.toString();
        return requestPaginated<ExportJobItem>(
          `/api/error-reports/export-jobs${query ? `?${query}` : ""}`
        );
      },
      createExportJob: (body: {
        jobCode: string;
        exportDate: string;
        invoiceNo: string;
        containerNo?: string | null;
        shipmentRef?: string | null;
        documentTypeId?: string | null;
        operatorDepartmentId?: string | null;
        operatorEmployeeId?: string | null;
        operatorPositionId?: string | null;
        source?: ExportJobSource;
        dataCompleteness?: ExportJobCompleteness;
      }) =>
        request<ExportJobItem>("/api/error-reports/export-jobs", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      updateExportJob: (
        id: string,
        body: Partial<{
          jobCode: string;
          exportDate: string;
          invoiceNo: string;
          containerNo: string | null;
          shipmentRef: string | null;
          documentTypeId: string | null;
          operatorDepartmentId: string | null;
          operatorEmployeeId: string | null;
          operatorPositionId: string | null;
          dataCompleteness: ExportJobCompleteness;
        }>
      ) =>
        request<ExportJobItem>(
          `/api/error-reports/export-jobs/${encodeURIComponent(id)}`,
          {
            method: "PATCH",
            body: JSON.stringify(body),
          }
        ),
      listReports: (params?: {
        page?: number;
        pageSize?: number;
        search?: string;
        year?: number;
        from?: string;
        to?: string;
        departmentId?: string;
        employeeId?: string;
        positionId?: string;
        documentTypeId?: string;
        responsiblePartyType?: ResponsiblePartyType;
        status?: ErrorReportStatus;
        sortBy?: string;
        sortOrder?: "asc" | "desc";
      }) => {
        const qs = new URLSearchParams();
        if (params?.page) qs.set("page", String(params.page));
        if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
        if (params?.search) qs.set("search", params.search);
        if (params?.year) qs.set("year", String(params.year));
        if (params?.from) qs.set("from", params.from);
        if (params?.to) qs.set("to", params.to);
        if (params?.departmentId) qs.set("departmentId", params.departmentId);
        if (params?.employeeId) qs.set("employeeId", params.employeeId);
        if (params?.positionId) qs.set("positionId", params.positionId);
        if (params?.documentTypeId) qs.set("documentTypeId", params.documentTypeId);
        if (params?.responsiblePartyType)
          qs.set("responsiblePartyType", params.responsiblePartyType);
        if (params?.status) qs.set("status", params.status);
        if (params?.sortBy) qs.set("sortBy", params.sortBy);
        if (params?.sortOrder) qs.set("sortOrder", params.sortOrder);
        const query = qs.toString();
        return requestPaginated<ErrorReportItem>(
          `/api/error-reports${query ? `?${query}` : ""}`
        );
      },
      getReport: (id: string) =>
        request<ErrorReportItem>(
          `/api/error-reports/${encodeURIComponent(id)}`
        ),
      checkDuplicate: (params: {
        invoiceNo: string;
        containerNo?: string;
        excludeId?: string;
      }) => {
        const qs = new URLSearchParams({ invoiceNo: params.invoiceNo });
        if (params.containerNo) qs.set("containerNo", params.containerNo);
        if (params.excludeId) qs.set("excludeId", params.excludeId);
        return request<DuplicateCheckResult>(
          `/api/error-reports/check-duplicate?${qs.toString()}`
        );
      },
      createReport: (body: {
        exportJobId?: string;
        invoiceNo?: string;
        containerNo?: string | null;
        exportDate?: string | null;
        operatorDepartmentId?: string | null;
        operatorEmployeeId?: string | null;
        reportedDate: string;
        reporterEmployeeId?: string | null;
        reporterExternalName?: string | null;
        responsiblePartyType: ResponsiblePartyType;
        responsibleDepartmentId?: string | null;
        responsibleEmployeeId?: string | null;
        responsibleExternalName?: string | null;
        documentTypeId: string;
        errorSummary: string;
        errorDescription?: string | null;
        correctiveAction?: string | null;
        status?: ErrorReportStatus;
        costs?: Array<{
          costTypeId: string;
          amount?: number | string | null;
          currency?: string;
          incurredDate?: string | null;
          note?: string | null;
        }>;
      }) =>
        request<ErrorReportItem>("/api/error-reports", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      updateReport: (
        id: string,
        body: Partial<{
          exportJobId: string;
          reportedDate: string;
          reporterEmployeeId: string | null;
          reporterExternalName: string | null;
          responsiblePartyType: ResponsiblePartyType;
          responsibleDepartmentId: string | null;
          responsibleEmployeeId: string | null;
          responsibleExternalName: string | null;
          documentTypeId: string;
          errorSummary: string;
          errorDescription: string | null;
          correctiveAction: string | null;
          status: ErrorReportStatus;
          costs: Array<{
            id?: string;
            costTypeId: string;
            amount?: number | string | null;
            currency?: string;
            incurredDate?: string | null;
            note?: string | null;
          }>;
        }>
      ) =>
        request<ErrorReportItem>(
          `/api/error-reports/${encodeURIComponent(id)}`,
          {
            method: "PATCH",
            body: JSON.stringify(body),
          }
        ),
      deleteReport: (id: string) =>
        request<{ deleted: boolean }>(
          `/api/error-reports/${encodeURIComponent(id)}`,
          { method: "DELETE" }
        ),
      getAnalytics: (params?: {
        year?: number;
        from?: string;
        to?: string;
        departmentId?: string;
        employeeId?: string;
        positionId?: string;
        documentTypeId?: string;
        responsiblePartyType?: ResponsiblePartyType;
      }) => {
        const qs = new URLSearchParams();
        if (params?.year) qs.set("year", String(params.year));
        if (params?.from) qs.set("from", params.from);
        if (params?.to) qs.set("to", params.to);
        if (params?.departmentId) qs.set("departmentId", params.departmentId);
        if (params?.employeeId) qs.set("employeeId", params.employeeId);
        if (params?.positionId) qs.set("positionId", params.positionId);
        if (params?.documentTypeId) qs.set("documentTypeId", params.documentTypeId);
        if (params?.responsiblePartyType)
          qs.set("responsiblePartyType", params.responsiblePartyType);
        const query = qs.toString();
        return request<ErrorAnalyticsSummary>(
          `/api/error-reports/analytics${query ? `?${query}` : ""}`
        );
      },
      previewImport: (body: unknown) =>
        request<ImportPreviewResponse>("/api/error-reports/import/preview", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      commitImport: (body: unknown) =>
        request<ImportCommitResponse>("/api/error-reports/import/commit", {
          method: "POST",
          body: JSON.stringify(body),
        }),
    },
    attendance: {
      getToday: () => request<AttendanceTodayStatus>("/api/attendance/today"),
      checkIn: (formData: FormData, idempotencyKey: string) =>
        request<AttendanceSubmitResult>("/api/attendance/check-in", {
          method: "POST",
          headers: { "Idempotency-Key": idempotencyKey },
          body: formData,
        }),
      checkOut: (formData: FormData, idempotencyKey: string) =>
        request<AttendanceSubmitResult>("/api/attendance/check-out", {
          method: "POST",
          headers: { "Idempotency-Key": idempotencyKey },
          body: formData,
        }),
      listMyHistory: (params?: {
        page?: number;
        pageSize?: number;
        from?: string;
        to?: string;
      }) => {
        const qs = new URLSearchParams();
        if (params?.page) qs.set("page", String(params.page));
        if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
        if (params?.from) qs.set("from", params.from);
        if (params?.to) qs.set("to", params.to);
        const query = qs.toString();
        return requestPaginated<AttendanceRecordItem>(
          `/api/attendance/me${query ? `?${query}` : ""}`
        );
      },
      listAll: (params?: {
        page?: number;
        pageSize?: number;
        from?: string;
        to?: string;
        siteId?: string;
        userId?: string;
        search?: string;
      }) => {
        const qs = new URLSearchParams();
        if (params?.page) qs.set("page", String(params.page));
        if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
        if (params?.from) qs.set("from", params.from);
        if (params?.to) qs.set("to", params.to);
        if (params?.siteId) qs.set("siteId", params.siteId);
        if (params?.userId) qs.set("userId", params.userId);
        if (params?.search) qs.set("search", params.search);
        const query = qs.toString();
        return requestPaginated<AttendanceRecordItem>(
          `/api/attendance/admin/records${query ? `?${query}` : ""}`
        );
      },
      listValidationEvents: (params?: { page?: number; pageSize?: number }) => {
        const qs = new URLSearchParams();
        if (params?.page) qs.set("page", String(params.page));
        if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
        const query = qs.toString();
        return requestPaginated<AttendanceValidationEventItem>(
          `/api/attendance/admin/validation-events${query ? `?${query}` : ""}`
        );
      },
      listSites: () =>
        request<CompanySiteWithGeofences[]>("/api/attendance/sites"),
      createSite: (body: {
        code: string;
        nameTh: string;
        nameEn: string;
        address?: string | null;
        isActive?: boolean;
      }) =>
        request<CompanySiteWithGeofences>("/api/attendance/sites", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      updateSite: (
        id: string,
        body: {
          nameTh?: string;
          nameEn?: string;
          address?: string | null;
          isActive?: boolean;
        }
      ) =>
        request<CompanySiteWithGeofences>(
          `/api/attendance/sites/${encodeURIComponent(id)}`,
          {
            method: "PATCH",
            body: JSON.stringify(body),
          }
        ),
      createGeofence: (body: {
        siteId: string;
        name: string;
        latitude: number;
        longitude: number;
        radiusMeters: number;
        priority?: number;
        isActive?: boolean;
      }) =>
        request<CompanySiteWithGeofences>("/api/attendance/geofences", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      updateGeofence: (
        id: string,
        body: {
          name?: string;
          latitude?: number;
          longitude?: number;
          radiusMeters?: number;
          priority?: number;
          isActive?: boolean;
        }
      ) =>
        request<CompanySiteWithGeofences>(
          `/api/attendance/geofences/${encodeURIComponent(id)}`,
          {
            method: "PATCH",
            body: JSON.stringify(body),
          }
        ),
      getEvidenceContentUrl: (storageObjectId: string) =>
        `${baseUrl}/api/storage/objects/${encodeURIComponent(storageObjectId)}/content`,
      listSiteOptions: () =>
        request<CompanySiteSummary[]>("/api/attendance/sites/options"),
      listMyCorrections: (params?: {
        page?: number;
        pageSize?: number;
        status?: AttendanceCorrectionStatus;
      }) => {
        const qs = new URLSearchParams();
        if (params?.page) qs.set("page", String(params.page));
        if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
        if (params?.status) qs.set("status", params.status);
        const query = qs.toString();
        return requestPaginated<AttendanceCorrectionRequestItem>(
          `/api/attendance/corrections/me${query ? `?${query}` : ""}`
        );
      },
      listAllCorrections: (params?: {
        page?: number;
        pageSize?: number;
        status?: AttendanceCorrectionStatus;
        userId?: string;
        from?: string;
        to?: string;
      }) => {
        const qs = new URLSearchParams();
        if (params?.page) qs.set("page", String(params.page));
        if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
        if (params?.status) qs.set("status", params.status);
        if (params?.userId) qs.set("userId", params.userId);
        if (params?.from) qs.set("from", params.from);
        if (params?.to) qs.set("to", params.to);
        const query = qs.toString();
        return requestPaginated<AttendanceCorrectionRequestItem>(
          `/api/attendance/corrections${query ? `?${query}` : ""}`
        );
      },
      createCorrection: (body: {
        workDate: string;
        correctionType: AttendanceCorrectionType;
        requestedCheckInTime?: string | null;
        requestedCheckOutTime?: string | null;
        requestedSiteId?: string | null;
        reason: string;
      }) =>
        request<AttendanceCorrectionRequestItem>(
          "/api/attendance/corrections",
          {
            method: "POST",
            body: JSON.stringify(body),
          }
        ),
      cancelCorrection: (id: string) =>
        request<AttendanceCorrectionRequestItem>(
          `/api/attendance/corrections/${encodeURIComponent(id)}/cancel`,
          { method: "POST" }
        ),
      approveCorrection: (id: string, body?: { comment?: string }) =>
        request<AttendanceCorrectionRequestItem>(
          `/api/attendance/corrections/${encodeURIComponent(id)}/approve`,
          {
            method: "POST",
            body: JSON.stringify(body ?? {}),
          }
        ),
      rejectCorrection: (id: string, body: { comment: string }) =>
        request<AttendanceCorrectionRequestItem>(
          `/api/attendance/corrections/${encodeURIComponent(id)}/reject`,
          {
            method: "POST",
            body: JSON.stringify(body),
          }
        ),
      getOtPolicy: () => request<OtPolicyConfig>("/api/attendance/ot-policy"),
      updateOtPolicy: (body: OtPolicyConfig) =>
        request<OtPolicyConfig>("/api/attendance/ot-policy", {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      verifyOtReview: (attendanceRecordId: string, body?: { note?: string }) =>
        request<AttendanceOtReviewItem>(
          `/api/attendance/ot-reviews/${encodeURIComponent(attendanceRecordId)}/verify`,
          {
            method: "POST",
            body: JSON.stringify(body ?? {}),
          }
        ),
      adjustOtReview: (
        attendanceRecordId: string,
        body: {
          approvedOt15Minutes: number;
          approvedHolidayBaseMinutes: number;
          approvedHolidayOt3Minutes: number;
          note: string;
        }
      ) =>
        request<AttendanceOtReviewItem>(
          `/api/attendance/ot-reviews/${encodeURIComponent(attendanceRecordId)}/adjust`,
          {
            method: "POST",
            body: JSON.stringify(body),
          }
        ),
    },
    leave: {
      listTypes: (includeInactive = false) =>
        request<LeaveTypeItem[]>(
          `/api/leave/types${includeInactive ? "?includeInactive=true" : ""}`
        ),
      createType: (body: Record<string, unknown>) =>
        request<LeaveTypeItem>("/api/leave/types", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      updateType: (id: string, body: Record<string, unknown>) =>
        request<LeaveTypeItem>(`/api/leave/types/${encodeURIComponent(id)}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      listHolidays: (year?: number) =>
        request<CompanyHolidayItem[]>(
          `/api/leave/holidays${year ? `?year=${year}` : ""}`
        ),
      createHoliday: (body: {
        holidayDate: string;
        nameTh: string;
        nameEn: string;
        isActive?: boolean;
      }) =>
        request<CompanyHolidayItem>("/api/leave/holidays", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      updateHoliday: (
        id: string,
        body: {
          holidayDate?: string;
          nameTh?: string;
          nameEn?: string;
          isActive?: boolean;
        }
      ) =>
        request<CompanyHolidayItem>(
          `/api/leave/holidays/${encodeURIComponent(id)}`,
          {
            method: "PATCH",
            body: JSON.stringify(body),
          }
        ),
      deleteHoliday: (id: string) =>
        request<{ deleted: boolean }>(
          `/api/leave/holidays/${encodeURIComponent(id)}`,
          { method: "DELETE" }
        ),
      listBlackouts: () =>
        request<LeaveBlackoutPeriodItem[]>("/api/leave/blackouts"),
      createBlackout: (body: Record<string, unknown>) =>
        request<LeaveBlackoutPeriodItem>("/api/leave/blackouts", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      updateBlackout: (id: string, body: Record<string, unknown>) =>
        request<LeaveBlackoutPeriodItem>(
          `/api/leave/blackouts/${encodeURIComponent(id)}`,
          {
            method: "PATCH",
            body: JSON.stringify(body),
          }
        ),
      deleteBlackout: (id: string) =>
        request<{ deleted: boolean }>(
          `/api/leave/blackouts/${encodeURIComponent(id)}`,
          { method: "DELETE" }
        ),
      listMyBalances: (year?: number) =>
        request<LeaveBalanceItem[]>(
          `/api/leave/balances/me${year ? `?year=${year}` : ""}`
        ),
      listBalances: (params?: {
        year?: number;
        departmentId?: string;
        userId?: string;
      }) => {
        const qs = new URLSearchParams();
        if (params?.year) qs.set("year", String(params.year));
        if (params?.departmentId) qs.set("departmentId", params.departmentId);
        if (params?.userId) qs.set("userId", params.userId);
        const query = qs.toString();
        return request<LeaveBalanceItem[]>(
          `/api/leave/balances${query ? `?${query}` : ""}`
        );
      },
      listBalanceAdjustments: (balanceId: string) =>
        request<LeaveBalanceAdjustmentItem[]>(
          `/api/leave/balances/${encodeURIComponent(balanceId)}/adjustments`
        ),
      allocateBalances: (body: {
        year: number;
        leaveTypeId: string;
        entitledDays: number;
        userIds?: string[];
        reason: string;
      }) =>
        request<{ affectedCount: number }>("/api/leave/balances/allocate", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      adjustBalance: (
        balanceId: string,
        body: { deltaDays: number; reason: string }
      ) =>
        request<LeaveBalanceItem>(
          `/api/leave/balances/${encodeURIComponent(balanceId)}/adjust`,
          {
            method: "POST",
            body: JSON.stringify(body),
          }
        ),
      listColleagues: () =>
        request<
          Array<{
            userId: string;
            name: string;
            employeeCode: string | null;
            departmentName: string | null;
          }>
        >("/api/leave/colleagues"),
      previewDuration: (body: {
        leaveTypeId: string;
        durationType: "FULL_DAY" | "HALF_DAY" | "HOURLY";
        startDate: string;
        endDate: string;
        halfDayPeriod?: "MORNING" | "AFTERNOON" | null;
        startTime?: string | null;
        endTime?: string | null;
      }) =>
        request<LeaveDurationPreviewResult>(
          "/api/leave/requests/preview-duration",
          {
            method: "POST",
            body: JSON.stringify(body),
          }
        ),
      listRequests: (params?: {
        page?: number;
        pageSize?: number;
        status?: LeaveRequestStatus;
        userId?: string;
        departmentId?: string;
        leaveTypeId?: string;
        from?: string;
        to?: string;
        scope?: "own" | "team" | "all";
      }) => {
        const qs = new URLSearchParams();
        if (params?.page) qs.set("page", String(params.page));
        if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
        if (params?.status) qs.set("status", params.status);
        if (params?.userId) qs.set("userId", params.userId);
        if (params?.departmentId) qs.set("departmentId", params.departmentId);
        if (params?.leaveTypeId) qs.set("leaveTypeId", params.leaveTypeId);
        if (params?.from) qs.set("from", params.from);
        if (params?.to) qs.set("to", params.to);
        if (params?.scope) qs.set("scope", params.scope);
        const query = qs.toString();
        return requestPaginated<LeaveRequestItem>(
          `/api/leave/requests${query ? `?${query}` : ""}`
        );
      },
      getRequest: (id: string) =>
        request<LeaveRequestItem>(`/api/leave/requests/${encodeURIComponent(id)}`),
      createRequest: (body: {
        leaveTypeId: string;
        durationType: "FULL_DAY" | "HALF_DAY" | "HOURLY";
        startDate: string;
        endDate: string;
        halfDayPeriod?: "MORNING" | "AFTERNOON" | null;
        startTime?: string | null;
        endTime?: string | null;
        reason: string;
        handoverUserId?: string | null;
        handoverNotes?: string | null;
        blackoutAcknowledged?: boolean;
      }) =>
        request<LeaveRequestItem>("/api/leave/requests", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      cancelRequest: (id: string, comment?: string) =>
        request<LeaveRequestItem>(
          `/api/leave/requests/${encodeURIComponent(id)}/cancel`,
          {
            method: "POST",
            body: JSON.stringify({ comment: comment ?? null }),
          }
        ),
      approveRequest: (id: string, comment?: string) =>
        request<LeaveRequestItem>(
          `/api/leave/requests/${encodeURIComponent(id)}/approve`,
          {
            method: "POST",
            body: JSON.stringify({ comment: comment ?? null }),
          }
        ),
      rejectRequest: (id: string, comment: string) =>
        request<LeaveRequestItem>(
          `/api/leave/requests/${encodeURIComponent(id)}/reject`,
          {
            method: "POST",
            body: JSON.stringify({ comment }),
          }
        ),
      uploadAttachment: (requestId: string, file: File) => {
        const fd = new FormData();
        fd.append("file", file);
        return request<LeaveAttachmentItem>(
          `/api/leave/requests/${encodeURIComponent(requestId)}/attachments`,
          {
            method: "POST",
            body: fd,
          }
        );
      },
      getAttachmentUrl: (attachmentId: string) =>
        `${baseUrl}/api/leave/attachments/${encodeURIComponent(attachmentId)}`,
      getApprovedOverlay: (params: {
        userId: string;
        from: string;
        to: string;
      }) => {
        const qs = new URLSearchParams({
          userId: params.userId,
          from: params.from,
          to: params.to,
        });
        return request<ApprovedLeaveDayOverlay[]>(
          `/api/leave/approved-overlay?${qs.toString()}`
        );
      },
      getReportSummary: (params: {
        from: string;
        to: string;
        year?: number;
        departmentId?: string;
      }) => {
        const qs = new URLSearchParams({ from: params.from, to: params.to });
        if (params.year) qs.set("year", String(params.year));
        if (params.departmentId) qs.set("departmentId", params.departmentId);
        return request<LeaveReportSummaryData>(
          `/api/leave/reports/summary?${qs.toString()}`
        );
      },
      getPayrollMaster: (params: {
        from: string;
        to: string;
        departmentId?: string;
      }) => {
        const qs = new URLSearchParams({ from: params.from, to: params.to });
        if (params.departmentId) qs.set("departmentId", params.departmentId);
        return request<PayrollMasterRow[]>(
          `/api/leave/reports/payroll-master?${qs.toString()}`
        );
      },
    },
    fieldTracker: {
      listJobTypes: (includeInactive = false) =>
        request<FieldJobTypeDto[]>(
          `/api/field-tracker/job-types${includeInactive ? "?includeInactive=true" : ""}`
        ),
      createJobType: (body: { name: string; color: string; sortOrder?: number }) =>
        request<FieldJobTypeDto>("/api/field-tracker/job-types", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      updateJobType: (
        id: string,
        body: { name?: string; color?: string; sortOrder?: number; isActive?: boolean }
      ) =>
        request<FieldJobTypeDto>(
          `/api/field-tracker/job-types/${encodeURIComponent(id)}`,
          {
            method: "PATCH",
            body: JSON.stringify(body),
          }
        ),
      deleteJobType: (id: string) =>
        request<{ deleted: boolean }>(
          `/api/field-tracker/job-types/${encodeURIComponent(id)}`,
          { method: "DELETE" }
        ),
      getActiveJob: () =>
        request<FieldJobDto | null>("/api/field-tracker/jobs/active"),
      listJobs: (params?: {
        userId?: string;
        date?: string;
        from?: string;
        to?: string;
      }) => {
        const qs = new URLSearchParams();
        if (params?.userId) qs.set("userId", params.userId);
        if (params?.date) qs.set("date", params.date);
        if (params?.from) qs.set("from", params.from);
        if (params?.to) qs.set("to", params.to);
        const query = qs.toString();
        return request<FieldJobDto[]>(
          `/api/field-tracker/jobs${query ? `?${query}` : ""}`
        );
      },
      startJob: (formData: FormData, idempotencyKey: string) =>
        request<{ job: FieldJobDto; checkIn: FieldCheckInDto; idempotentReplay?: boolean }>(
          "/api/field-tracker/jobs/start",
          {
            method: "POST",
            headers: { "Idempotency-Key": idempotencyKey },
            body: formData,
          }
        ),
      addCheckpoint: (jobId: string, formData: FormData, idempotencyKey: string) =>
        request<{ checkIn: FieldCheckInDto; idempotentReplay?: boolean }>(
          `/api/field-tracker/jobs/${encodeURIComponent(jobId)}/checkpoint`,
          {
            method: "POST",
            headers: { "Idempotency-Key": idempotencyKey },
            body: formData,
          }
        ),
      endJob: (jobId: string, formData: FormData, idempotencyKey: string) =>
        request<{ job: FieldJobDto; checkIn: FieldCheckInDto; idempotentReplay?: boolean }>(
          `/api/field-tracker/jobs/${encodeURIComponent(jobId)}/end`,
          {
            method: "POST",
            headers: { "Idempotency-Key": idempotencyKey },
            body: formData,
          }
        ),
      forceEndJob: (jobId: string, body: { endedAt: string; reason?: string }) =>
        request<FieldJobDto>(
          `/api/field-tracker/jobs/${encodeURIComponent(jobId)}/force-end`,
          {
            method: "POST",
            body: JSON.stringify(body),
          }
        ),
      getEvidenceContentUrl: (storageObjectId: string) =>
        `${baseUrl}/api/field-tracker/evidence/${encodeURIComponent(storageObjectId)}/content`,
      getRouteGeometry: (body: {
        coordinates: Array<[number, number]>;
        preference: FieldRoutePreference;
      }) =>
        request<FieldRouteGeometryResult>("/api/field-tracker/route-geometry", {
          method: "POST",
          body: JSON.stringify(body),
        }),
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
