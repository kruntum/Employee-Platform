---
name: better-auth-hono-drizzle
description: >-
  Integration guide and security rules for Better Auth with the Username plugin,
  Drizzle ORM PostgreSQL adapter, and Hono on Bun for the Employee Platform.
  Use when configuring authentication, sessions, admin account provisioning, or
  protected API middleware.
---

# Better Auth + Hono + Drizzle Integration

## 1. Core Principles

- **Better Auth owns authentication tables**: `user`, `session`, `account`, `verification` in `drizzle/schema/auth.ts`.
- **Do NOT duplicate auth tables.** Store HR/employee attributes in `employee_profiles` referencing `user.id` (`1:1`).
- **Username + Password login only** via `username()` plugin (`better-auth/plugins`) and `usernameClient()` (`better-auth/client/plugins`).
- **No public self-registration**: always set `emailAndPassword: { enabled: true, disableSignUp: true }`. Only Admin-authorized endpoints create accounts.
- **No tokens in `localStorage`**: rely on Better Auth database-backed sessions and `HttpOnly`, `SameSite=Lax`, `Secure` (in production HTTPS) cookies.

## 2. Server Configuration (`apps/api/src/lib/auth.ts`)

```ts
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { username } from "better-auth/plugins";
import { db } from "./db";
import * as schema from "../../../../drizzle/schema";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
  },
  plugins: [
    username({
      minUsernameLength: 3,
      maxUsernameLength: 30,
    }),
  ],
});
```

## 3. Hono Mounting Order (`apps/api/src/app.ts`)

1. Apply CORS middleware for `/api/*` with `credentials: true` and explicit `origin` allowlist (never `*` with credentials).
2. Mount Better Auth handler **before** custom session/RBAC middleware:
   ```ts
   app.on(["POST", "GET"], "/api/auth/*", (c) => auth.handler(c.req.raw));
   ```
3. For protected business routes, resolve session with `await auth.api.getSession({ headers: c.req.raw.headers })`.
4. Also verify the user's account is active (`user.isActive === true`) before allowing access; if deactivated, reject with `401` / `403` and revoke sessions.

## 4. Schema Sync

Whenever Better Auth is upgraded or a plugin is added:
1. Verify generated Drizzle tables with `bunx @better-auth/cli generate --config apps/api/src/lib/auth.ts`.
2. Ensure `user` includes `username` and `displayUsername` columns required by the `username` plugin.
3. Generate and apply a Drizzle migration (`bun run db:generate` then `bun run db:migrate`).

## 5. Security Checklist

- `BETTER_AUTH_SECRET` must be >= 32 random bytes in production.
- `trustedOrigins` must explicitly list allowed origins (dev Vite URL or prod HTTPS domain).
- Enable Better Auth built-in rate limiting (`rateLimit: { enabled: true }`) and protect login endpoints against brute force.
- In production behind Caddy, ensure `useSecureCookies: true` and `X-Forwarded-Proto` is preserved.
