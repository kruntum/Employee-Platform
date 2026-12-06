import type {
  ApiSuccessResponse,
  PermissionCatalogItem,
  PermissionKey,
} from "@employee-platform/shared";
import { PERMISSIONS } from "@employee-platform/shared";
import { asc } from "drizzle-orm";
import { Hono } from "hono";
import * as schema from "../../../../../drizzle/schema";
import { db } from "../../lib/db";
import {
  requireAuth,
  requirePermission,
  type AuthVariables,
} from "../../middleware/auth";

export const permissionsRoutes = new Hono<{ Variables: AuthVariables }>();

permissionsRoutes.use("*", requireAuth);

permissionsRoutes.get(
  "/",
  requirePermission(PERMISSIONS.PERMISSION_VIEW),
  async (c) => {
    const rows = await db
      .select()
      .from(schema.permissions)
      .orderBy(asc(schema.permissions.module), asc(schema.permissions.key));

    const payload: ApiSuccessResponse<PermissionCatalogItem[]> = {
      success: true,
      data: rows.map((p) => ({
        id: p.id,
        key: p.key as PermissionKey,
        module: p.module,
        name: p.name,
        description: p.description,
        defaultScope: p.defaultScope,
      })),
    };
    return c.json(payload, 200);
  }
);
