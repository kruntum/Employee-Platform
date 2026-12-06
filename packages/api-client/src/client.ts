import type {
  AdminAccountItem,
  ApiErrorResponse,
  ApiSuccessResponse,
  AuditLogItem,
  AuthMeData,
  DashboardSummaryData,
  DataScope,
  DepartmentItem,
  EmployeeMemberItem,
  EmploymentStatus,
  ErrorCode,
  HealthCheckData,
  NotificationListData,
  PaginatedResponse,
  PermissionCatalogItem,
  PermissionEffect,
  PositionItem,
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
    if (init.body && !headers.has("Content-Type")) {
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
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
