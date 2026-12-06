---
name: employee-platform-architecture
description: >-
  Architectural standards, monorepo conventions, modular monolith backend layout,
  RBAC guardrails, and phase discipline for the Employee Platform. Use before
  creating or modifying any backend module, shared package, or cross-cutting feature.
---

# Employee Platform — Architecture & Development Standards

## 1. Core Architecture: Modular Monolith + Bun Monorepo

- **Do NOT introduce microservices.** All domain modules live inside `apps/api/src/modules/<module-name>/`.
- **Single company, < 30 employees.** Keep design clean, maintainable, and pragmatic—avoid over-engineering.
- **Strict layer separation:**
  - `apps/web` — UI & user interaction only (Ant Design v6 + Tailwind CSS 4 + TanStack Query + Zustand).
  - `apps/api` — Business logic, REST API, middleware, RBAC enforcement (Bun + Hono).
  - `packages/shared` — Shared types, `ERROR_CODES`, `PERMISSIONS` & `PERMISSION_REGISTRY`, enums.
  - `packages/validation` — Shared Zod schemas used by both API and Web.
  - `packages/api-client` — Typed HTTP client (`credentials: "include"`).
  - `drizzle/` — Single source of truth for PostgreSQL schema, migrations, and idempotent seeds.

## 2. Adding a New Backend Module

Every domain module in `apps/api/src/modules/<module>/` should follow this layout:

```
apps/api/src/modules/<module>/
├── <module>.routes.ts      # Hono router, middleware attachment, Zod validation
├── <module>.handler.ts     # HTTP request/response mapping only
├── <module>.service.ts     # Business rules, transactions, audit log hooks
└── <module>.repository.ts  # Drizzle queries (optional if service is small)
```

### Rules
1. Never place business logic directly inside route handlers.
2. Validate every input (body, query, params) with Zod schemas from `@employee-platform/validation`.
3. Return standard envelopes: `{ success: true, data, meta? }` or `{ success: false, error: { code, message, details?, requestId? } }`.
4. Throw typed `AppError` instances so the centralized error handler formats responses consistently without leaking internals.
5. Use database transactions (`db.transaction(...)`) whenever mutating multiple tables (e.g., creating auth user + employee profile + role assignment + audit log).

## 3. RBAC & Security Rules

1. **Permission Registry is developer-defined** in `packages/shared/src/permissions.ts`. Admins assign from this fixed registry; they never invent arbitrary permission strings.
2. **Backend always enforces authorization** via auth middleware + permission middleware on every protected route. Frontend gating is UX only.
3. **Protect the last `SUPER_ADMIN`**: never allow deleting, deactivating, or removing the `SUPER_ADMIN` role from the last active `SUPER_ADMIN` user.
4. **Audit logging**: every mutation to roles, permissions, user-role assignments, or account status must record an `audit_logs` entry.
5. **Preserve employee history**: never hard-delete resigned/terminated employees. Separate `employment_status` (HR status) from login status (`user.isActive` / session revocation).

## 4. TypeScript & Code Quality

- Strict mode enabled across all workspaces (`tsconfig.base.json`).
- Avoid `any`; prefer `unknown` with Zod parsing or explicit narrowing.
- Never hardcode secrets; read all config via `apps/api/src/lib/env.ts`.
- Never log passwords, session tokens, cookies, or secrets.
