import type {
  ApiSuccessResponse,
  DepartmentItem,
  PaginatedResponse,
} from "@employee-platform/shared";
import {
  createDepartmentSchema,
  listDepartmentsQuerySchema,
  updateDepartmentSchema,
  uuidSchema,
} from "@employee-platform/validation";
import type { Context } from "hono";
import type { AuthVariables } from "../../middleware/auth";
import { extractRequestMeta } from "../../shared/request-meta";
import {
  createDepartment,
  deleteDepartment,
  getDepartmentById,
  listDepartments,
  updateDepartment,
} from "./departments.service";

export async function listDepartmentsHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const query = listDepartmentsQuerySchema.parse(c.req.query());
  const result = await listDepartments(query);
  const payload: PaginatedResponse<DepartmentItem> = {
    success: true,
    data: result.items,
    meta: result.meta,
  };
  return c.json(payload, 200);
}

export async function getDepartmentHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const id = uuidSchema.parse(c.req.param("id"));
  const dept = await getDepartmentById(id);
  const payload: ApiSuccessResponse<DepartmentItem> = {
    success: true,
    data: dept,
  };
  return c.json(payload, 200);
}

export async function createDepartmentHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const body = createDepartmentSchema.parse(await c.req.json());
  const created = await createDepartment(
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  const payload: ApiSuccessResponse<DepartmentItem> = {
    success: true,
    data: created,
  };
  return c.json(payload, 201);
}

export async function updateDepartmentHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const id = uuidSchema.parse(c.req.param("id"));
  const body = updateDepartmentSchema.parse(await c.req.json());
  const updated = await updateDepartment(
    id,
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  const payload: ApiSuccessResponse<DepartmentItem> = {
    success: true,
    data: updated,
  };
  return c.json(payload, 200);
}

export async function deleteDepartmentHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const id = uuidSchema.parse(c.req.param("id"));
  await deleteDepartment(id, authUser.id, extractRequestMeta(c));
  return c.json({ success: true, data: { deleted: true } }, 200);
}
