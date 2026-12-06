import type { AuthUserProfile, PermissionKey } from "@employee-platform/shared";
import { ERROR_CODES } from "@employee-platform/shared";
import type { Context, Next } from "hono";
import { auth } from "../lib/auth";
import { getUserWithAccess } from "../modules/auth/auth.service";
import { AppError } from "../shared/app-error";

export interface AuthSessionContext {
  id: string;
  expiresAt: Date;
}

export type AuthVariables = {
  requestId: string;
  authUser: AuthUserProfile;
  authSession: AuthSessionContext;
};

/**
 * Verifies database-backed Better Auth session cookie and ensures user.isActive === true.
 */
export async function requireAuth(
  c: Context<{ Variables: AuthVariables }>,
  next: Next
) {
  const sessionResult = await auth.api.getSession({
    headers: c.req.raw.headers,
  });

  if (!sessionResult?.session || !sessionResult.user) {
    throw new AppError({
      statusCode: 401,
      code: ERROR_CODES.UNAUTHORIZED,
      message: "Authentication required",
    });
  }

  const userProfile = await getUserWithAccess(sessionResult.user.id);

  if (!userProfile || !userProfile.isActive) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "Account is deactivated or unavailable",
    });
  }

  c.set("authUser", userProfile);
  c.set("authSession", {
    id: sessionResult.session.id,
    expiresAt: new Date(sessionResult.session.expiresAt),
  });

  await next();
}

/**
 * Enforces that the authenticated user has ALL specified permissions (or SUPER_ADMIN role).
 */
export function requirePermission(...requiredPermissions: PermissionKey[]) {
  return async (c: Context<{ Variables: AuthVariables }>, next: Next) => {
    const authUser = c.get("authUser");
    if (!authUser) {
      throw new AppError({
        statusCode: 401,
        code: ERROR_CODES.UNAUTHORIZED,
        message: "Authentication required",
      });
    }

    const isSuperAdmin = authUser.roles.some((r) => r.code === "SUPER_ADMIN");
    if (!isSuperAdmin) {
      const hasAll = requiredPermissions.every((perm) =>
        authUser.permissions.includes(perm)
      );
      if (!hasAll) {
        throw new AppError({
          statusCode: 403,
          code: ERROR_CODES.FORBIDDEN,
          message: "You do not have permission to perform this action",
        });
      }
    }

    await next();
  };
}
