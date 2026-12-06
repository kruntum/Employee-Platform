import { PERMISSIONS } from "@employee-platform/shared";
import { Hono } from "hono";
import {
  requireAuth,
  requirePermission,
  type AuthVariables,
} from "../../middleware/auth";
import {
  createPositionHandler,
  deletePositionHandler,
  getPositionHandler,
  listPositionsHandler,
  updatePositionHandler,
} from "./positions.handler";

export const positionsRoutes = new Hono<{ Variables: AuthVariables }>();

positionsRoutes.use("*", requireAuth);
positionsRoutes.get(
  "/",
  requirePermission(PERMISSIONS.POSITION_VIEW),
  listPositionsHandler
);
positionsRoutes.get(
  "/:id",
  requirePermission(PERMISSIONS.POSITION_VIEW),
  getPositionHandler
);
positionsRoutes.post(
  "/",
  requirePermission(PERMISSIONS.POSITION_MANAGE),
  createPositionHandler
);
positionsRoutes.patch(
  "/:id",
  requirePermission(PERMISSIONS.POSITION_MANAGE),
  updatePositionHandler
);
positionsRoutes.delete(
  "/:id",
  requirePermission(PERMISSIONS.POSITION_MANAGE),
  deletePositionHandler
);
