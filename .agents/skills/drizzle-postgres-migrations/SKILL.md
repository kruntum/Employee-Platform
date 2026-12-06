---
name: drizzle-postgres-migrations
description: >-
  Database schema design, Drizzle ORM conventions, PostgreSQL migration workflow,
  seeding, and backup/restore procedures for the Employee Platform. Use when
  modifying tables, relations, indexes, or migrations.
---

# Drizzle ORM & PostgreSQL Workflow

## 1. Schema Organization (`drizzle/schema/`)

Schemas are split by domain and re-exported from `drizzle/schema/index.ts`:
- `auth.ts` — Better Auth tables (`user`, `session`, `account`, `verification`) + `isActive` flag on `user`.
- `organization.ts` — `departments`, `positions`, `employee_profiles`.
- `rbac.ts` — `roles`, `permissions`, `role_permissions`, `user_roles`, `user_permissions`.
- `system.ts` — `audit_logs`, `notifications`, `system_settings`.
- `relations.ts` — Drizzle relational query definitions.

## 2. Schema Conventions

- Business tables use `uuid("id").defaultRandom().primaryKey()` (Better Auth tables keep `text("id").primaryKey()` to match Better Auth's adapter contract).
- Always include `createdAt` (`timestamp(..., { withTimezone: true }).defaultNow().notNull()`) and `updatedAt`.
- Define explicit `onDelete` behavior on every foreign key:
  - `cascade` for join tables (`role_permissions`, `user_roles`, `user_permissions`) and `session`/`account`.
  - `restrict` for `employee_profiles.departmentId` and `employee_profiles.positionId` so active org structure cannot be accidentally wiped.
  - `set null` for `audit_logs.actorUserId` so audit trails remain intact even if a user record changes.
- Add indexes on foreign keys and frequently filtered/searched columns (`employeeCode`, `departmentId`, `employmentStatus`, `createdAt`, `action`).

## 3. Migration Commands

Never edit applied SQL migrations in `drizzle/migrations/`. Always generate a new migration:

```bash
bun run db:generate   # Generate SQL migration from drizzle/schema/*
bun run db:migrate    # Apply pending migrations to DATABASE_URL
bun run db:seed       # Run idempotent seed (roles + permissions registry)
```

## 4. Seed Idempotency

`drizzle/seed/index.ts` must be safe to run repeatedly (`onConflictDoUpdate` / `onConflictDoNothing`) so fresh environments and CI can bootstrap cleanly from zero.

## 5. Backup & Restore

- Use `scripts/db-backup.sh` (or `pg_dump -Fc`) to create timestamped compressed backups inside Docker.
- Test restores periodically against a scratch database before production upgrades.
