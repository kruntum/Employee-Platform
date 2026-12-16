import { PERMISSIONS } from "@employee-platform/shared";
import { Hono } from "hono";
import { requireAuth, type AuthVariables } from "../../middleware/auth";
import { getAuthorizedPrivateObject } from "./storage.service";

export const storageRoutes = new Hono<{ Variables: AuthVariables }>();

storageRoutes.use("*", requireAuth);

/**
 * Authenticated private object proxy.
 * Never exposes MinIO credentials or public URLs; sets strict private no-store headers.
 */
storageRoutes.get("/objects/:id/content", async (c) => {
  const objectId = c.req.param("id");
  const authUser = c.get("authUser");
  const canViewAllAttendance = authUser.permissions.includes(
    PERMISSIONS.ATTENDANCE_MANAGE
  );

  const file = await getAuthorizedPrivateObject({
    objectId,
    actorUserId: authUser.id,
    canViewAllAttendance,
  });

  return new Response(new Uint8Array(file.body), {
    status: 200,
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(file.byteSize),
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
      ETag: `"${file.sha256}"`,
    },
  });
});
