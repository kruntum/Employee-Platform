# Production Security Checklist — Employee Platform

Complete and verify every item below before exposing the platform to company employees or the internet.

## 1. Authentication & Session Security
- [x] **No Public Registration:** `emailAndPassword.disableSignUp: true` verified by integration test (`POST /api/auth/sign-up/email` rejected).
- [x] **Password Hashing:** Passwords hashed via Better Auth's built-in scrypt hasher (`ctx.password.hash`). Plaintext passwords are never stored or logged.
- [x] **Database-Backed Sessions & Secure Cookies:** Sessions are stored in PostgreSQL (`session` table). Cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` (`useSecureCookies: true`) in production. Zero tokens stored in `localStorage`.
- [x] **Deactivated Account Enforcement:** `isActive: false` immediately deletes active sessions in PostgreSQL AND blocks new sign-ins via `databaseHooks.session.create.before` + `requireAuth` middleware.
- [x] **Brute Force & Rate Limiting:** Better Auth built-in rate limiting is enabled in `development` and `production` (`rateLimit.enabled: env.NODE_ENV !== "test"`).

## 2. Authorization (RBAC)
- [x] **Backend Enforcement:** Every protected API endpoint enforces `requireAuth` + `requirePermission(...)` on the server; frontend gating is UX-only.
- [x] **Fixed Permission Registry:** Permissions come strictly from developer-defined `PERMISSION_REGISTRY`; arbitrary permission strings are rejected (`400 VALIDATION_ERROR`).
- [x] **Last `SUPER_ADMIN` Guard:** Cannot deactivate or strip `SUPER_ADMIN` role from the last active `SUPER_ADMIN` user (`409 CONFLICT`).
- [x] **Per-User `DENY` Precedence:** Per-user `DENY` overrides take precedence over role-granted permissions.

## 3. Input Validation, SQL Injection & Error Handling
- [x] **Zod Validation:** Every request body, query, and UUID parameter is validated with Zod before reaching business logic.
- [x] **Parameterized Queries:** All database queries use Drizzle ORM parameterized queries (zero raw string-interpolated SQL).
- [x] **Safe Error Handling:** Centralized `errorHandler` masks unexpected `500` errors and never exposes stack traces, SQL errors, or secrets to clients.

## 4. Network, Transport & Infrastructure
- [x] **HTTPS & Security Headers:** Caddy 2 automatically provisions TLS certificates and sets `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and strips `Server`.
- [x] **Same-Origin Architecture:** Single domain serves Frontend (`/`) and Backend (`/api/*`), simplifying CSRF/Origin protection and cookie security.
- [x] **CORS & Trusted Origins:** Explicit allowlist via `CORS_ORIGIN` and `TRUSTED_ORIGINS` (never `*` with credentials).
- [x] **Database Isolation:** PostgreSQL has NO published ports in `compose.prod.yaml` (accessible only inside `employee_platform_internal`).
- [x] **Non-Root Runtime:** Production API container runs as non-root `USER bun`.

## 5. Pre-Deployment Operator Actions (Must Complete on Production Server)
- [ ] Generate a unique 32+ byte `BETTER_AUTH_SECRET` (`openssl rand -base64 32`).
- [ ] Set a strong, unique `POSTGRES_PASSWORD` (24+ random characters).
- [ ] Set `APP_DOMAIN` to your real HTTPS domain (DNS A/AAAA record pointing to server) and `CADDY_EMAIL` for TLS renewal notices.
- [ ] Set a strong `INITIAL_ADMIN_PASSWORD` for first-time `bun run db:bootstrap-admin`, then rotate or remove `INITIAL_ADMIN_PASSWORD` from `.env`.
- [ ] Configure automated daily cron job for `./scripts/db-backup.sh` and copy encrypted backups off-server.
- [ ] Restrict server firewall (UFW/Security Group) to ports `80/tcp`, `443/tcp`, and SSH (key-only).
