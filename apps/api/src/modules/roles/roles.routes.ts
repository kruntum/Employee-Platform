import { PERMISSIONS } from "@employee-platform/shared";
import { Hono } from "hono";
import {
  requireAuth,
  requirePermission,
  type AuthVariables,
} from "../../middleware/auth";
import {
  createRoleHandler,
  deleteRoleHandler,
  getRoleHandler,
  getUserAccessHandler,
  listRolesHandler,
  setRolePermissionsHandler,
  setUserPermissionsHandler,
  setUserRolesHandler,
  updateRoleHandler,
} from "./roles.handler";

export const rolesRoutes = new Hono<{ Variables: AuthVariables }>();

rolesRoutes.use("*", requireAuth);

// User role & per-user permission override endpoints (mounted before /:id)
rolesRoutes.get(
  "/users/:userId/access",
  requirePermission(PERMISSIONS.ROLE_VIEW),
  getUserAccessHandler
);
rolesRoutes.put(
  "/users/:userId/roles",
  requirePermission(PERMISSIONS.ROLE_MANAGE),
  setUserRolesHandler
);
rolesRoutes.put(
  "/users/:userId/permissions",
  requirePermission(PERMISSIONS.ROLE_MANAGE),
  setUserPermissionsHandler
);

// Role CRUD & role-permission matrix
rolesRoutes.get("/", requirePermission(PERMISSIONS.ROLE_VIEW), listRolesHandler);
rolesRoutes.get(
  "/:id",
  requirePermission(PERMISSIONS.ROLE_VIEW),
  getRoleHandler
);
rolesRoutes.post(
  "/",
  requirePermission(PERMISSIONS.ROLE_MANAGE),
  createRoleHandler
);
rolesRoutes.patch(
  "/:id",
  requirePermission(PERMISSIONS.ROLE_MANAGE),
  updateRoleHandler
);
rolesRoutes.delete(
  "/:id",
  requirePermission(PERMISSIONS.ROLE_MANAGE),
  deleteRoleHandler
);
rolesRoutes.put(
  "/:id/permissions",
  requirePermission(PERMISSIONS.ROLE_MANAGE),
  setRolePermissionsHandler
);
