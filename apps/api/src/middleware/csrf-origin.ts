import { ERROR_CODES } from "@employee-platform/shared";
import type { Context, Next } from "hono";
import { env } from "../lib/env";
import { AppError } from "../shared/app-error";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Defense-in-depth CSRF protection for cookie-authenticated API mutation routes.
 * Better Auth enforces trustedOrigins on /api/auth/*; this middleware enforces
 * the same allowlist on all other /api/* state-changing requests.
 */
export async function csrfOriginMiddleware(c: Context, next: Next) {
  if (
    MUTATING_METHODS.has(c.req.method.toUpperCase()) &&
    !c.req.path.startsWith("/api/auth/")
  ) {
    const origin = c.req.header("origin");
    if (origin && !env.trustedOriginsList.includes(origin)) {
      throw new AppError({
        statusCode: 403,
        code: ERROR_CODES.FORBIDDEN,
        message: "Untrusted request origin",
      });
    }
  }

  await next();
}
