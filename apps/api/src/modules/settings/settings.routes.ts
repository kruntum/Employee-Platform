import type {
  ApiSuccessResponse,
  SystemSettingsData,
} from "@employee-platform/shared";
import { PERMISSIONS } from "@employee-platform/shared";
import { updateSystemSettingsSchema } from "@employee-platform/validation";
import { Hono } from "hono";
import {
  requireAuth,
  requirePermission,
  type AuthVariables,
} from "../../middleware/auth";
import { extractRequestMeta } from "../../shared/request-meta";
import { getSystemSettings, updateSystemSettings } from "./settings.service";

export const settingsRoutes = new Hono<{ Variables: AuthVariables }>();

settingsRoutes.use("*", requireAuth);

settingsRoutes.get(
  "/",
  requirePermission(PERMISSIONS.SYSTEM_SETTINGS),
  async (c) => {
    const data = await getSystemSettings();
    const payload: ApiSuccessResponse<SystemSettingsData> = {
      success: true,
      data,
    };
    return c.json(payload, 200);
  }
);

settingsRoutes.put(
  "/",
  requirePermission(PERMISSIONS.SYSTEM_SETTINGS),
  async (c) => {
    const authUser = c.get("authUser");
    const body = updateSystemSettingsSchema.parse(await c.req.json());
    const updated = await updateSystemSettings(
      body,
      authUser.id,
      extractRequestMeta(c)
    );
    const payload: ApiSuccessResponse<SystemSettingsData> = {
      success: true,
      data: updated,
    };
    return c.json(payload, 200);
  }
);
