# Employee Platform

Production-ready internal **Employee Management & Operations Platform** designed for a single company (< 30 employees). Built with a **Modular Monolith** architecture inside a **Bun Monorepo** so future HR and operations modules can be added cleanly without reworking the core.

---

## Key Features (Core Platform — Phases 0–5 Complete)

- **Authentication & Session Security (Better Auth)**
  - Username + Password login only (public self-registration disabled via `disableSignUp: true`)
  - Database-backed sessions with `HttpOnly`, `SameSite=Lax`, and `Secure` (production HTTPS) cookies — zero tokens in `localStorage`
  - Active-account enforcement: deactivating a user immediately revokes all active sessions and blocks re-login
  - Built-in rate limiting with trusted proxy IP resolution (`X-Real-IP` / `X-Forwarded-For`) behind Caddy
  - User self-service **Profile & Active Sessions** page (view & revoke sessions across devices)
- **Organization & Employee Core**
  - **Departments** & **Positions** CRUD with live `employeeCount` and referential delete protection
  - **Employee Profiles** separated 1:1 from Better Auth `user` (1 Department, 1 Position per employee)
  - Atomic employee onboarding (creates auth user, credential account, roles, employee profile, and audit log in a single transaction)
  - **History-preserving Offboarding**: resigned/terminated employees are never hard-deleted; employment status is separated from login access
- **Role-Based Access Control (RBAC)**
  - Fixed, developer-defined **Permission Registry** (24 permissions across 8 modules) — read-only from UI/API
  - System roles (`SUPER_ADMIN`, `ADMIN`, `MANAGER`, `STAFF`) + Custom roles with module-grouped permission matrix and data scopes (`own`, `department`, `all`)
  - Per-user **Role assignment** & **Permission overrides** (`ALLOW` / `DENY`, where `DENY` takes precedence)
  - Last active `SUPER_ADMIN` protection against deactivation or role removal
- **System Core**
  - **Enterprise Dashboard**: live KPIs, department headcount breakdown, system health, permission-aware quick actions, and RBAC-scoped recent activity
  - **Audit Logs**: searchable, filterable administrative & security activity trail with metadata inspector
  - **Notifications**: in-app Notification Bell with unread badge, mark-read / mark-all-read, company-wide announcement broadcast, and reusable `createNotification()` service for future modules
  - **System Settings**: organization name, timezone, date format, and notification preferences
- **Modern Compact-First UI/UX**
  - Token-driven UI density (`Compact` default, switchable to `Standard` / `Comfortable`) via Ant Design `theme.compactAlgorithm` + Zustand
  - Viewport-locked layout with zero double scrollbars, Flex-Fill single-line tables, pinned `Actions` columns, Accordion Sidebar, and Ant Design `DatePicker` / `RangePicker`
- **Error Reporting / Error Cost Analysis Module (`/operations/*`)**
  - Reuses core `employee_profiles` (text HR ID preserving leading zeros like `018`), `departments`, and `positions` without duplicating master data
  - Separates **Job Operator** (`export_jobs`) from **Primary Responsible Party** (`error_reports`) and distinguishes **Company Customs Dept** (`COMPANY_CUSTOMS`) from **External Customs Authority** (`EXTERNAL_CUSTOMS`) with 1 primary party per error to prevent double counting
  - **Error Reports (`/operations/error-reports`)**: Quick-Entry continuous bar, inline row editing, live duplicate Invoice/Container warnings, and Detail Drawer with multi-item `error_costs` (nullable unknown amounts — never auto-zeroed)
  - **Export Jobs (`/operations/export-jobs`)**: Denominator register of export job units (`job_code` unique key, never keyed solely by Invoice) + Lookup Options (`error_document_types`, `error_cost_types`)
  - **Error Cost Analytics (`/operations/error-analytics`)**: Exact 3-metric reporting (`errorReportCount`, distinct `affectedJobCount`, `totalExportJobCount`), honest Denominator Integrity guard (`errorRatePercent` withheld when denominator is missing/placeholder), multi-currency cost totals separated by currency, and 5 breakdown tabs
  - **CSV / Excel Import Wizard (`/operations/error-import`)**: Upload `.csv`/`.xlsx`/`.xls`, pick sheet & map columns, preview row-by-row validation with inline editing/skipping, preserve raw values & leading-zero HR IDs, and deduplicate via SHA-256 fingerprint before commit

---

## System Architecture

```mermaid
flowchart LR
  User["Browser (Internal / External)"] -->|HTTPS :443| Caddy["Caddy 2 Reverse Proxy"]
  Caddy -->|"/"| Web["React 19 Static Build"]
  Caddy -->|"/api/*"| API["Bun + Hono Modular Monolith API"]
  API --> Auth["Better Auth (Username Plugin + Sessions)"]
  API --> RBAC["RBAC & Permission Middleware"]
  API --> Drizzle["Drizzle ORM"]
  Auth --> Drizzle
  Drizzle --> PG[("PostgreSQL 17 (Internal Network + Persistent Volume)")]
```

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, Vite 6, TypeScript (Strict), React Router 7, Zustand, TanStack Query 5, Ant Design v6, Tailwind CSS 4 (`@tailwindcss/vite`), `dayjs` |
| **Backend** | Bun `1.4.5`, Hono 4, TypeScript (Strict), REST API, Zod |
| **Database** | PostgreSQL 17 (`postgres:17.4-alpine`), Drizzle ORM, Drizzle Kit, `postgres` |
| **Authentication** | Better Auth (`username` plugin, `drizzleAdapter`, database-backed sessions, scrypt hashing) |
| **Infrastructure** | Docker, Docker Compose (`dev` & `prod`), Caddy 2 (`caddy:2.9.1-alpine`, automatic HTTPS) |
| **Testing** | Bun Test (Unit & Integration), Playwright (Chromium E2E) |

---

## Monorepo Structure

```text
employee-platform/
├── .agents/skills/              # Project-specific engineering & UI design skills
├── apps/
│   ├── web/                     # React 19 + Vite + Ant Design v6 + Tailwind CSS 4
│   │   └── src/
│   │       ├── app/             # providers.tsx (ConfigProvider + compactAlgorithm), router.tsx
│   │       ├── components/      # PageHeader, DataTableCard, CodeTag, EmploymentStatusTag, NotificationBell, UserAccessDrawer, ProtectedRoute
│   │       ├── features/        # TanStack Query hooks (auth, organization, rbac, system)
│   │       ├── layouts/         # AppShellLayout (Viewport-locked, Accordion Sidebar)
│   │       ├── pages/           # Dashboard, Employees, Departments, Positions, Accounts, Roles, Permissions, AuditLogs, Settings, Profile, Login
│   │       ├── services/        # Same-origin apiClient & Better Auth client
│   │       ├── stores/          # Zustand UI store (sidebarCollapsed, tableDensity)
│   │       └── styles/          # Tailwind 4 CSS cascade layers + .ep-table-fill
│   └── api/                     # Bun + Hono + Better Auth + Drizzle
│       └── src/
│           ├── lib/             # env.ts (Zod), db.ts, auth.ts
│           ├── middleware/      # request-id, error-handler, requireAuth, requirePermission
│           ├── modules/         # auth, departments, positions, members, permissions, roles, audit-logs, notifications, settings, dashboard
│           ├── routes/          # health.ts (/api/health)
│           └── shared/          # app-error.ts, request-meta.ts
├── packages/
│   ├── shared/                  # Shared types, ERROR_CODES, PERMISSION_REGISTRY
│   ├── validation/              # Shared Zod schemas + unit tests
│   └── api-client/              # Typed fetch client (credentials: "include")
├── drizzle/
│   ├── schema/                  # Modular PostgreSQL schema (15 tables + relations)
│   ├── migrations/              # Drizzle Kit SQL migrations
│   └── seed/                    # Idempotent role/permission seed & SUPER_ADMIN bootstrap
├── docker/
│   ├── api.Dockerfile           # Multi-stage Bun API image (dev & non-root prod)
│   ├── web.Dockerfile           # Multi-stage Vite dev & Caddy+Static prod image
│   └── caddy/Caddyfile.prod     # Automatic HTTPS + security headers + /api/* proxy
├── docs/
│   ├── API.md                   # Complete REST API reference
│   ├── SECURITY_CHECKLIST.md    # Pre-launch security review & operator checklist
│   └── DEPLOYMENT.md            # Production deployment & operations runbook
├── e2e/                         # Playwright E2E test suite
├── scripts/                     # PostgreSQL backup & restore scripts (.sh and .ps1)
├── compose.yaml                 # Base PostgreSQL + internal network + persistent volume
├── compose.dev.yaml             # Development hot-reload stack
├── compose.prod.yaml            # Production stack (Caddy HTTPS + non-root API + internal Postgres)
└── .env.example
```

---

## Database Schema (20 Tables)

- **Authentication (Better Auth Owned):** `user` (+ `username`, `display_username`, `is_active`), `session`, `account`, `verification`
- **Organization & HR:** `departments`, `positions`, `employee_profiles` (1:1 `user`, 1 `department`, 1 `position`, `employment_status`, `hire_date`, `resigned_at`)
- **RBAC:** `roles`, `permissions`, `role_permissions` (with `scope`), `user_roles`, `user_permissions` (`ALLOW`/`DENY` + `scope`)
- **System:** `audit_logs`, `notifications`, `system_settings`
- **Error Reporting / Error Cost Analysis:** `error_document_types`, `error_cost_types`, `export_jobs`, `error_reports`, `error_costs`

### Error Cost Analytics Formulas & Data Integrity Rules

- **Error Reports (`errorReportCount`)**: Total number of `error_reports` rows matching the filters.
- **Affected Export Jobs (`affectedJobCount`)**: `COUNT(DISTINCT error_reports.export_job_id)` so multiple errors on one export job are never double-counted.
- **Total Export Jobs (`totalExportJobCount`)**: Count of `export_jobs` with `data_completeness != 'ERROR_ONLY_PLACEHOLDER'`.
- **Error Rate (`errorRatePercent`)**:
  - When `denominatorStatus === 'COMPLETE'` and `totalExportJobCount > 0`: `(affectedJobCount / totalExportJobCount) * 100`.
  - When `totalExportJobCount === 0` (`MISSING_EXPORT_JOBS`) or `placeholderJobCount > 0` (`PARTIAL_DATA`): returns `null` with an explicit UI warning instead of displaying a misleading percentage.
- **Multi-Currency & Unknown Costs**: Costs are grouped strictly by `currency` (never mixed). Items with unknown `amount` (`NULL`) are counted in `unknownCostCount` and excluded from `totalAmount` (never auto-converted to `0`).
- **Seeding**: `bun run db:seed` seeds only RBAC roles/permissions and default lookup options (`error_document_types`, `error_cost_types`) — no fake employees or sample accounts are created.

---

## Quick Start (Local Development)

### Prerequisites
- [Bun](https://bun.sh) `>= 1.4.5`
- [Docker](https://www.docker.com/) & Docker Compose

### Setup Steps

1. **Clone & configure environment variables:**
   ```bash
   cp .env.example .env
   ```

2. **Install dependencies:**
   ```bash
   bun install
   ```

3. **Start PostgreSQL via Docker:**
   ```bash
   docker compose -f compose.yaml -f compose.dev.yaml up -d --wait postgres
   ```

4. **Apply migrations, seed roles/permissions, and bootstrap initial `SUPER_ADMIN`:**
   ```bash
   bun run db:migrate
   bun run db:seed
   bun run db:bootstrap-admin
   ```
   *(Default dev admin credentials from `.env.example`: `admin` / `Admin@123456` — change immediately in production.)*

5. **Run API & Web servers (in separate terminals):**
   ```bash
   bun run dev:api
   bun run dev:web
   ```
   - Web UI: `http://localhost:5173`
   - API Health: `http://localhost:3000/api/health` (proxied at `http://localhost:5173/api/health`)

---

## Testing & Verification

```bash
# TypeScript strict check across all workspaces
bun run typecheck

# Unit & Integration tests (Bun Test — 17 tests across 7 files)
bun run test

# End-to-End browser tests (Playwright Chromium)
bun run test:e2e

# Production build (API bundle + code-split Web static assets)
bun run build
```

---

## Docker Environments & Database Backup

### Development Stack (Hot Reload)
```bash
bun run docker:dev:up
```

### Production Stack (Caddy HTTPS + Non-Root API + Internal PostgreSQL)
PostgreSQL has **no published host port** in production and runs exclusively on the internal Docker network (`employee_platform_internal`). See [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) for the complete server runbook.

```bash
docker compose -f compose.yaml -f compose.prod.yaml build
docker compose -f compose.yaml -f compose.prod.yaml up -d
```

### Database Backup & Restore
```bash
# Linux / macOS
./scripts/db-backup.sh
./scripts/db-restore.sh ./backups/<filename>.dump

# Windows PowerShell
./scripts/db-backup.ps1
./scripts/db-restore.ps1 -BackupFile ./backups/<filename>.dump
```

---

## Documentation

- [REST API Reference](./docs/API.md)
- [Production Security Checklist](./docs/SECURITY_CHECKLIST.md)
- [Production Deployment & Operations Runbook](./docs/DEPLOYMENT.md)

---

## Future Modules Roadmap

The core platform, permission registry (`packages/shared/src/permissions.ts`), audit logging, and notification service are already structured to plug in upcoming modules under `apps/api/src/modules/` and `apps/web/src/pages/`:

- [ ] **Attendance** (Check-in / Check-out & Location-based Attendance)
- [ ] **Employee Evaluation** (Performance reviews & approval workflow)
- [x] **Employee Error / Incident Records (Error Reporting & Error Cost Analysis)**
- [ ] **Advanced Reports & Exports**
