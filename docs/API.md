# Employee Platform — REST API Documentation

All API endpoints are served under `/api/*` on the same origin as the web application (`https://<APP_DOMAIN>/api/*` in production, proxied via Vite in development).

## Standard Response Envelopes

### Success Response
```json
{
  "success": true,
  "data": { "...": "..." }
}
```

### Paginated Response
```json
{
  "success": true,
  "data": [],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 42,
    "totalPages": 3
  }
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "field": "username", "message": "Username must be at least 3 characters" }],
    "requestId": "550e8400-e29b-41d4-a716-446655440000"
  }
}
```

Error codes: `VALIDATION_ERROR` (400), `UNAUTHORIZED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `CONFLICT` (409), `RATE_LIMITED` (429), `INTERNAL_ERROR` (500), `SERVICE_UNAVAILABLE` (503).

---

## 1. Health & Authentication

| Method | Path | Auth / Permission | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | API & PostgreSQL connectivity health check |
| `POST` | `/api/auth/sign-in/username` | Public | Sign in with `{ username, password, rememberMe? }`; sets `HttpOnly` session cookie |
| `POST` | `/api/auth/sign-out` | Authenticated | Revoke current session and clear cookie |
| `GET` | `/api/me` | Authenticated | Current user profile, roles, effective permissions, and linked `employeeProfile` |
| `GET` | `/api/me/sessions` | Authenticated | List active sessions for the current user |
| `DELETE` | `/api/me/sessions/:sessionId` | Authenticated | Revoke a specific session belonging to the current user |

> Public self-registration (`/api/auth/sign-up/email`) is permanently disabled (`disableSignUp: true`).

### Example: Sign In (`POST /api/auth/sign-in/username`)
```json
// Request
{
  "username": "admin",
  "password": "StrongPassword123!"
}

// Response (200 OK + Set-Cookie: emp_platform.session_token=...; HttpOnly; SameSite=Lax; Secure)
{
  "token": "...",
  "user": {
    "id": "...",
    "username": "admin",
    "name": "System Administrator",
    "email": "admin@company.example.com"
  }
}
```

---

## 2. Admin Account Provisioning (`/api/admin/accounts`)

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/api/admin/accounts` | `member.view` | List login accounts (`page`, `pageSize`, `search`) |
| `POST` | `/api/admin/accounts` | `member.create` | Provision a new login account with initial `roleCodes` |
| `PATCH` | `/api/admin/accounts/:id` | `member.update` | Update username/name/email/password/isActive (revokes sessions on deactivation or password reset; protects last `SUPER_ADMIN`) |
| `POST` | `/api/admin/accounts/:id/revoke-sessions` | `member.update` | Force-logout user across all devices |

---

## 3. Organization & Employee Core

### Departments (`/api/departments`)
| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/api/departments` | `department.view` | List departments (`page`, `pageSize`, `search`, `isActive`, `sortBy`, `sortOrder`) |
| `GET` | `/api/departments/:id` | `department.view` | Get department by UUID |
| `POST` | `/api/departments` | `department.manage` | Create department `{ code, name, description?, isActive? }` |
| `PATCH` | `/api/departments/:id` | `department.manage` | Update department |
| `DELETE` | `/api/departments/:id` | `department.manage` | Delete department (returns `409 CONFLICT` if employees are assigned) |

### Positions (`/api/positions`)
| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/api/positions` | `position.view` | List positions (`page`, `pageSize`, `search`, `isActive`, `sortBy`, `sortOrder`) |
| `GET` | `/api/positions/:id` | `position.view` | Get position by UUID |
| `POST` | `/api/positions` | `position.manage` | Create position `{ code, name, description?, isActive? }` |
| `PATCH` | `/api/positions/:id` | `position.manage` | Update position |
| `DELETE` | `/api/positions/:id` | `position.manage` | Delete position (returns `409 CONFLICT` if employees hold it) |

### Employees / Members (`/api/members`)
| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/api/members` | `member.view` | List employees (`page`, `pageSize`, `search`, `departmentId`, `positionId`, `employmentStatus`, `isActive`, `sortBy`, `sortOrder`) |
| `GET` | `/api/members/:id` | `member.view` | Get employee detail |
| `POST` | `/api/members` | `member.create` | Atomically create Better Auth user + credential account + roles + employee profile |
| `PATCH` | `/api/members/:id` | `member.update` | Update employee profile and sync login account |
| `POST` | `/api/members/:id/offboard` | `member.delete` | Offboard employee (`RESIGNED` / `TERMINATED`, `resignedAt`, `disableLogin`, `reason`) without deleting history |

---

## 4. Role & Permission Management (RBAC)

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/api/permissions` | `permission.view` | Read-only developer-defined permission registry |
| `GET` | `/api/roles` | `role.view` | List all roles with permission matrix and user counts |
| `GET` | `/api/roles/:id` | `role.view` | Get role detail |
| `POST` | `/api/roles` | `role.manage` | Create custom role `{ code, name, description?, permissions? }` |
| `PATCH` | `/api/roles/:id` | `role.manage` | Update role name/description |
| `DELETE` | `/api/roles/:id` | `role.manage` | Delete custom role (`409` if system role or users assigned) |
| `PUT` | `/api/roles/:id/permissions` | `role.manage` | Replace role permissions `{ permissions: [{ permissionKey, scope }] }` (`409` for `SUPER_ADMIN`) |
| `GET` | `/api/roles/users/:userId/access` | `role.view` | Get user's roles, per-user overrides, and effective permissions |
| `PUT` | `/api/roles/users/:userId/roles` | `role.manage` | Replace user roles `{ roleIds }` (protects last active `SUPER_ADMIN`) |
| `PUT` | `/api/roles/users/:userId/permissions` | `role.manage` | Replace per-user `ALLOW`/`DENY` overrides `{ overrides }` |

---

## 5. System Core

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/api/dashboard/summary` | Authenticated | Live KPIs, department breakdown, system counts (`recentAuditLogs` included only if user has `audit_log.view`) |
| `GET` | `/api/audit-logs` | `audit_log.view` | Paginated audit trail (`search`, `action`, `resourceType`, `actorUserId`, `from`, `to`) |
| `GET` | `/api/notifications` | Authenticated | Current user's notifications + `unreadCount` |
| `PATCH` | `/api/notifications/:id/read` | Authenticated | Mark one notification as read |
| `POST` | `/api/notifications/read-all` | Authenticated | Mark all notifications as read |
| `POST` | `/api/notifications/broadcast` | `system.settings` | Broadcast announcement notification to all active users |
| `GET` | `/api/settings` | `system.settings` | Get company system settings |
| `PUT` | `/api/settings` | `system.settings` | Update company system settings (audited) |

---

## 6. Error Reporting / Error Cost Analysis (`/api/error-reports`)

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/api/error-reports/document-types` | `error_record.view` | List document types |
| `POST` | `/api/error-reports/document-types` | `error_record.manage` | Create a document type lookup option |
| `PATCH` | `/api/error-reports/document-types/:id` | `error_record.manage` | Update document type name/description or toggle `isActive` |
| `GET` | `/api/error-reports/cost-types` | `error_record.view` | List cost types |
| `POST` | `/api/error-reports/cost-types` | `error_record.manage` | Create a cost type lookup option |
| `PATCH` | `/api/error-reports/cost-types/:id` | `error_record.manage` | Update cost type name/description or toggle `isActive` |
| `GET` | `/api/error-reports/export-jobs` | `error_record.view` | List export jobs (`page`, `pageSize`, `search`, `from`, `to`, `departmentId`, `employeeId`, `documentTypeId`, `dataCompleteness`) |
| `POST` | `/api/error-reports/export-jobs` | `error_record.create` | Create an export job unit (auto-snapshots operator's current position) |
| `PATCH` | `/api/error-reports/export-jobs/:id` | `error_record.manage` | Update an export job |
| `GET` | `/api/error-reports/check-duplicate` | `error_record.view` | Check existing error reports matching `invoiceNo` / `containerNo` |
| `GET` | `/api/error-reports/analytics` | `error_record.cost_view` | Error rate, distinct affected jobs, multi-currency cost totals, and breakdowns (`year`, `from`, `to`, `departmentId`, `employeeId`, `positionId`, `documentTypeId`, `responsiblePartyType`) |
| `POST` | `/api/error-reports/import/preview` | `error_record.import` | Validate & preview CSV/Excel import rows (`EXPORT_JOBS` or `ERROR_REPORTS`) with exact HR ID matching & deduplication |
| `POST` | `/api/error-reports/import/commit` | `error_record.import` | Commit validated import rows (creates `ERROR_ONLY_PLACEHOLDER` jobs when error-only history has no matching export job) |
| `GET` | `/api/error-reports` | `error_record.view` | Paginated error reports with filters (`year`, `from`, `to`, `departmentId`, `employeeId`, `positionId`, `documentTypeId`, `responsiblePartyType`, `status`, `search`) |
| `GET` | `/api/error-reports/:id` | `error_record.view` | Get single error report detail with multi-item costs |
| `POST` | `/api/error-reports` | `error_record.create` | Create error report with optional multi-item `costs` (nullable `amount`) |
| `PATCH` | `/api/error-reports/:id` | `error_record.manage` | Update error report and replace/update `costs` |
| `DELETE` | `/api/error-reports/:id` | `error_record.manage` | Delete error report (audited) |
