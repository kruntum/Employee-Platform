import { PERMISSIONS } from "@employee-platform/shared";
import { Hono } from "hono";
import {
  requireAuth,
  requirePermission,
  type AuthVariables,
} from "../../middleware/auth";
import {
  createDepartmentHandler,
  deleteDepartmentHandler,
  getDepartmentHandler,
  listDepartmentsHandler,
  updateDepartmentHandler,
} from "./departments.handler";

export const departmentsRoutes = new Hono<{ Variables: AuthVariables }>();

departmentsRoutes.use("*", requireAuth);
departmentsRoutes.get(
  "/",
  requirePermission(PERMISSIONS.DEPARTMENT_VIEW),
  listDepartmentsHandler
);
departmentsRoutes.get(
  "/:id",
  requirePermission(PERMISSIONS.DEPARTMENT_VIEW),
  getDepartmentHandler
);
departmentsRoutes.post(
  "/",
  requirePermission(PERMISSIONS.DEPARTMENT_MANAGE),
  createDepartmentHandler
);
departmentsRoutes.patch(
  "/:id",
  requirePermission(PERMISSIONS.DEPARTMENT_MANAGE),
  updateDepartmentHandler
);
departmentsRoutes.delete(
  "/:id",
  requirePermission(PERMISSIONS.DEPARTMENT_MANAGE),
  deleteDepartmentHandler
);
