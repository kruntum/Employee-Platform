import type {
  ApiSuccessResponse,
  EmployeeMemberItem,
  PaginatedResponse,
} from "@employee-platform/shared";
import {
  createMemberSchema,
  listMembersQuerySchema,
  offboardMemberSchema,
  updateMemberSchema,
  uuidSchema,
} from "@employee-platform/validation";
import type { Context } from "hono";
import type { AuthVariables } from "../../middleware/auth";
import { extractRequestMeta } from "../../shared/request-meta";
import {
  createMember,
  getMemberById,
  listMembers,
  offboardMember,
  updateMember,
} from "./members.service";

export async function listMembersHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const query = listMembersQuerySchema.parse(c.req.query());
  const result = await listMembers(query);
  const payload: PaginatedResponse<EmployeeMemberItem> = {
    success: true,
    data: result.items,
    meta: result.meta,
  };
  return c.json(payload, 200);
}

export async function getMemberHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const id = uuidSchema.parse(c.req.param("id"));
  const member = await getMemberById(id);
  const payload: ApiSuccessResponse<EmployeeMemberItem> = {
    success: true,
    data: member,
  };
  return c.json(payload, 200);
}

export async function createMemberHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const body = createMemberSchema.parse(await c.req.json());
  const created = await createMember(body, authUser.id, extractRequestMeta(c));
  const payload: ApiSuccessResponse<EmployeeMemberItem> = {
    success: true,
    data: created,
  };
  return c.json(payload, 201);
}

export async function updateMemberHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const id = uuidSchema.parse(c.req.param("id"));
  const body = updateMemberSchema.parse(await c.req.json());
  const updated = await updateMember(
    id,
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  const payload: ApiSuccessResponse<EmployeeMemberItem> = {
    success: true,
    data: updated,
  };
  return c.json(payload, 200);
}

export async function offboardMemberHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const id = uuidSchema.parse(c.req.param("id"));
  const body = offboardMemberSchema.parse(await c.req.json());
  const updated = await offboardMember(
    id,
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  const payload: ApiSuccessResponse<EmployeeMemberItem> = {
    success: true,
    data: updated,
  };
  return c.json(payload, 200);
}
