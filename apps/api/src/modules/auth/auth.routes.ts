import { PERMISSIONS } from "@employee-platform/shared";
import { Hono } from "hono";
import {
  requireAuth,
  requirePermission,
  type AuthVariables,
} from "../../middleware/auth";
import {
  createAccountHandler,
  getMeHandler,
  listAccountsHandler,
  listMySessionsHandler,
  revokeAccountSessionsHandler,
  revokeMySessionHandler,
  updateAccountHandler,
} from "./auth.handler";

export const meRoutes = new Hono<{ Variables: AuthVariables }>();

meRoutes.use("*", requireAuth);
meRoutes.get("/", getMeHandler);
meRoutes.get("/sessions", listMySessionsHandler);
meRoutes.delete("/sessions/:sessionId", revokeMySessionHandler);

export const adminAccountRoutes = new Hono<{ Variables: AuthVariables }>();

adminAccountRoutes.use("*", requireAuth);
adminAccountRoutes.get(
  "/",
  requirePermission(PERMISSIONS.MEMBER_VIEW),
  listAccountsHandler
);
adminAccountRoutes.post(
  "/",
  requirePermission(PERMISSIONS.MEMBER_CREATE),
  createAccountHandler
);
adminAccountRoutes.patch(
  "/:id",
  requirePermission(PERMISSIONS.MEMBER_UPDATE),
  updateAccountHandler
);
adminAccountRoutes.post(
  "/:id/revoke-sessions",
  requirePermission(PERMISSIONS.MEMBER_UPDATE),
  revokeAccountSessionsHandler
);
