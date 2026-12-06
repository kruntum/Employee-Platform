import type {
  AdminAccountItem,
  ApiSuccessResponse,
  AuthMeData,
  PaginatedResponse,
  UserSessionItem,
} from "@employee-platform/shared";
import { ERROR_CODES } from "@employee-platform/shared";
import {
  createAccountSchema,
  paginationQuerySchema,
  updateAccountSchema,
} from "@employee-platform/validation";
import type { Context } from "hono";
import type { AuthVariables } from "../../middleware/auth";
import { AppError } from "../../shared/app-error";
import {
  listAdminAccounts,
  listUserSessions,
  provisionAccount,
  revokeAllSessionsForUser,
  revokeUserSession,
  updateAdminAccount,
} from "./auth.service";

function extractRequestMeta(c: Context) {
  return {
    ipAddress:
      c.req.header("x-real-ip") ??
      c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ??
      undefined,
    userAgent: c.req.header("user-agent") ?? undefined,
  };
}

export async function getMeHandler(c: Context<{ Variables: AuthVariables }>) {
  const authUser = c.get("authUser");
  const authSession = c.get("authSession");

  const payload: ApiSuccessResponse<AuthMeData> = {
    success: true,
    data: {
      user: authUser,
      session: {
        id: authSession.id,
        expiresAt: authSession.expiresAt.toISOString(),
      },
    },
  };
  return c.json(payload, 200);
}

export async function listMySessionsHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const authSession = c.get("authSession");

  const sessions = await listUserSessions(authUser.id, authSession.id);
  const payload: ApiSuccessResponse<UserSessionItem[]> = {
    success: true,
    data: sessions,
  };
  return c.json(payload, 200);
}

export async function revokeMySessionHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const sessionId = c.req.param("sessionId");

  if (!sessionId) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Session ID is required",
    });
  }

  const revoked = await revokeUserSession(authUser.id, sessionId);
  if (!revoked) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Session not found",
    });
  }

  return c.json({ success: true, data: { revoked: true } }, 200);
}

export async function listAccountsHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const query = paginationQuerySchema.parse(c.req.query());
  const result = await listAdminAccounts(query);

  const payload: PaginatedResponse<AdminAccountItem> = {
    success: true,
    data: result.items,
    meta: result.meta,
  };
  return c.json(payload, 200);
}

export async function createAccountHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const body = createAccountSchema.parse(await c.req.json());

  const created = await provisionAccount(
    body,
    authUser.id,
    extractRequestMeta(c)
  );

  const payload: ApiSuccessResponse<AdminAccountItem> = {
    success: true,
    data: created,
  };
  return c.json(payload, 201);
}

export async function updateAccountHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const targetId = c.req.param("id");
  if (!targetId) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Account ID is required",
    });
  }

  const body = updateAccountSchema.parse(await c.req.json());
  const updated = await updateAdminAccount(
    targetId,
    body,
    authUser.id,
    extractRequestMeta(c)
  );

  const payload: ApiSuccessResponse<AdminAccountItem> = {
    success: true,
    data: updated,
  };
  return c.json(payload, 200);
}

export async function revokeAccountSessionsHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const targetId = c.req.param("id");
  if (!targetId) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Account ID is required",
    });
  }

  const revokedCount = await revokeAllSessionsForUser(
    targetId,
    authUser.id,
    extractRequestMeta(c)
  );

  return c.json({ success: true, data: { revokedCount } }, 200);
}
