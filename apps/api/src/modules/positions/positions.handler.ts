import type {
  ApiSuccessResponse,
  PaginatedResponse,
  PositionItem,
} from "@employee-platform/shared";
import {
  createPositionSchema,
  listPositionsQuerySchema,
  updatePositionSchema,
  uuidSchema,
} from "@employee-platform/validation";
import type { Context } from "hono";
import type { AuthVariables } from "../../middleware/auth";
import { extractRequestMeta } from "../../shared/request-meta";
import {
  createPosition,
  deletePosition,
  getPositionById,
  listPositions,
  updatePosition,
} from "./positions.service";

export async function listPositionsHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const query = listPositionsQuerySchema.parse(c.req.query());
  const result = await listPositions(query);
  const payload: PaginatedResponse<PositionItem> = {
    success: true,
    data: result.items,
    meta: result.meta,
  };
  return c.json(payload, 200);
}

export async function getPositionHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const id = uuidSchema.parse(c.req.param("id"));
  const pos = await getPositionById(id);
  const payload: ApiSuccessResponse<PositionItem> = {
    success: true,
    data: pos,
  };
  return c.json(payload, 200);
}

export async function createPositionHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const body = createPositionSchema.parse(await c.req.json());
  const created = await createPosition(body, authUser.id, extractRequestMeta(c));
  const payload: ApiSuccessResponse<PositionItem> = {
    success: true,
    data: created,
  };
  return c.json(payload, 201);
}

export async function updatePositionHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const id = uuidSchema.parse(c.req.param("id"));
  const body = updatePositionSchema.parse(await c.req.json());
  const updated = await updatePosition(
    id,
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  const payload: ApiSuccessResponse<PositionItem> = {
    success: true,
    data: updated,
  };
  return c.json(payload, 200);
}

export async function deletePositionHandler(
  c: Context<{ Variables: AuthVariables }>
) {
  const authUser = c.get("authUser");
  const id = uuidSchema.parse(c.req.param("id"));
  await deletePosition(id, authUser.id, extractRequestMeta(c));
  return c.json({ success: true, data: { deleted: true } }, 200);
}
