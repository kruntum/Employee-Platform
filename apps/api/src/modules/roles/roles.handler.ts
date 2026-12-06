import type {
  ApiSuccessResponse,
  RoleItem,
  UserAccessDetail,
} from "@employee-platform/shared";
import { ERROR_CODES } from "@employee-platform/shared";
import {
  createRoleSchema,
  setRolePermissionsSchema,
  setUserPermissionsSchema,
  setUserRolesSchema,
  updateRoleSchema,
  uuidSchema,
} from "@employee-platform/validation";
import type { Context } from "hono";
import type { AuthVariables } from "../../middleware/auth";
import { AppError } from "../../shared/app-error";
import { extractRequestMeta } from "../../shared/request-meta";
import {
  createRole,
  deleteRole,
  getRoleById,
  getUserAccessDetail,
  listRoles,
  setRolePermissions,
  setUserPermissionOverrides,
  setUserRoles,
  updateRole,
} from "./roles.service";

export async function listRolesHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const roles = await listRoles();
  const payload: ApiSuccessResponse<RoleItem[]> = {
    success: true,
    data: roles,
  };
  return c.json(payload, 200);
}

export async function getRoleHandler(c: Context<{ Variables: AuthVariables }>) {
  const id = uuidSchema.parse(c.req.param("id"));
  const role = await getRoleById(id);
  const payload: ApiSuccessResponse<RoleItem> = {
    success: true,
    data: role,
  };
  return c.json(payload, 200);
}

export async function createRoleHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const body = createRoleSchema.parse(await c.req.json());
  const created = await createRole(body, authUser.id, extractRequestMeta(c));
  const payload: ApiSuccessResponse<RoleItem> = {
    success: true,
    data: created,
  };
  return c.json(payload, 201);
}

export async function updateRoleHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const id = uuidSchema.parse(c.req.param("id"));
  const body = updateRoleSchema.parse(await c.req.json());
  const updated = await updateRole(
    id,
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  const payload: ApiSuccessResponse<RoleItem> = {
    success: true,
    data: updated,
  };
  return c.json(payload, 200);
}

export async function deleteRoleHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const id = uuidSchema.parse(c.req.param("id"));
  await deleteRole(id, authUser.id, extractRequestMeta(c));
  return c.json({ success: true, data: { deleted: true } }, 200);
}

export async function setRolePermissionsHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const id = uuidSchema.parse(c.req.param("id"));
  const body = setRolePermissionsSchema.parse(await c.req.json());
  const updated = await setRolePermissions(
    id,
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  const payload: ApiSuccessResponse<RoleItem> = {
    success: true,
    data: updated,
  };
  return c.json(payload, 200);
}

export async function getUserAccessHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const userId = c.req.param("userId");
  if (!userId) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "User ID is required",
    });
  }
  const detail = await getUserAccessDetail(userId);
  const payload: ApiSuccessResponse<UserAccessDetail> = {
    success: true,
    data: detail,
  };
  return c.json(payload, 200);
}

export async function setUserRolesHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const userId = c.req.param("userId");
  if (!userId) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "User ID is required",
    });
  }
  const body = setUserRolesSchema.parse(await c.req.json());
  const detail = await setUserRoles(
    userId,
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  const payload: ApiSuccessResponse<UserAccessDetail> = {
    success: true,
    data: detail,
  };
  return c.json(payload, 200);
}

export async function setUserPermissionsHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const userId = c.req.param("userId");
  if (!userId) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "User ID is required",
    });
  }
  const body = setUserPermissionsSchema.parse(await c.req.json());
  const detail = await setUserPermissionOverrides(
    userId,
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  const payload: ApiSuccessResponse<UserAccessDetail> = {
    success: true,
    data: detail,
  };
  return c.json(payload, 200);
}
