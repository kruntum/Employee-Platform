import type { AuditLogItem, PaginatedResponse } from "@employee-platform/shared";
import { PERMISSIONS } from "@employee-platform/shared";
import { listAuditLogsQuerySchema } from "@employee-platform/validation";
import { Hono } from "hono";
import {
  requireAuth,
  requirePermission,
  type AuthVariables,
} from "../../middleware/auth";
import { listAuditLogs } from "./audit-logs.service";

export const auditLogsRoutes = new Hono<{ Variables: AuthVariables }>();

auditLogsRoutes.use("*", requireAuth);

auditLogsRoutes.get(
  "/",
  requirePermission(PERMISSIONS.AUDIT_LOG_VIEW),
  async (c) => {
    const query = listAuditLogsQuerySchema.parse(c.req.query());
    const result = await listAuditLogs(query);
    const payload: PaginatedResponse<AuditLogItem> = {
      success: true,
      data: result.items,
      meta: result.meta,
    };
    return c.json(payload, 200);
  }
);
