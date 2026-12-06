import type {
  ApiSuccessResponse,
  NotificationListData,
} from "@employee-platform/shared";
import { ERROR_CODES, PERMISSIONS } from "@employee-platform/shared";
import {
  broadcastNotificationSchema,
  uuidSchema,
} from "@employee-platform/validation";
import { Hono } from "hono";
import {
  requireAuth,
  requirePermission,
  type AuthVariables,
} from "../../middleware/auth";
import { AppError } from "../../shared/app-error";
import { extractRequestMeta } from "../../shared/request-meta";
import {
  broadcastNotification,
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "./notifications.service";

export const notificationsRoutes = new Hono<{ Variables: AuthVariables }>();

notificationsRoutes.use("*", requireAuth);

notificationsRoutes.get("/", async (c) => {
  const authUser = c.get("authUser");
  const limitParam = Number(c.req.query("limit") ?? 20);
  const data = await listUserNotifications(
    authUser.id,
    Number.isFinite(limitParam) ? limitParam : 20
  );
  const payload: ApiSuccessResponse<NotificationListData> = {
    success: true,
    data,
  };
  return c.json(payload, 200);
});

notificationsRoutes.patch("/:id/read", async (c) => {
  const authUser = c.get("authUser");
  const id = uuidSchema.parse(c.req.param("id"));
  const updated = await markNotificationRead(authUser.id, id);
  if (!updated) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Notification not found",
    });
  }
  return c.json({ success: true, data: { updated: true } }, 200);
});

notificationsRoutes.post("/read-all", async (c) => {
  const authUser = c.get("authUser");
  const updatedCount = await markAllNotificationsRead(authUser.id);
  return c.json({ success: true, data: { updatedCount } }, 200);
});

notificationsRoutes.post(
  "/broadcast",
  requirePermission(PERMISSIONS.SYSTEM_SETTINGS),
  async (c) => {
    const authUser = c.get("authUser");
    const body = broadcastNotificationSchema.parse(await c.req.json());
    const sentCount = await broadcastNotification(
      body,
      authUser.id,
      extractRequestMeta(c)
    );
    return c.json({ success: true, data: { sentCount } }, 201);
  }
);
