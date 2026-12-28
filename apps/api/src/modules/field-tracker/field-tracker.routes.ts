import { ERROR_CODES, PERMISSIONS, type PermissionKey } from "@employee-platform/shared";
import { Hono, type Context, type Next } from "hono";
import {
  requireAuth,
  requirePermission,
  type AuthVariables,
} from "../../middleware/auth";
import { AppError } from "../../shared/app-error";
import {
  addCheckpointHandler,
  createJobTypeHandler,
  deleteJobTypeHandler,
  endJobHandler,
  forceEndJobHandler,
  getActiveJobHandler,
  getEvidenceContentHandler,
  listJobsHandler,
  listJobTypesHandler,
  routeGeometryHandler,
  startJobHandler,
  updateJobTypeHandler,
} from "./field-tracker.handler";

function requireAnyPermission(...anyPermissions: PermissionKey[]) {
  return async (c: Context<{ Variables: AuthVariables }>, next: Next) => {
    const authUser = c.get("authUser");
    if (!authUser) {
      throw new AppError({
        statusCode: 401,
        code: ERROR_CODES.UNAUTHORIZED,
        message: "Authentication required",
      });
    }
    const isSuperAdmin = authUser.roles.some((r) => r.code === "SUPER_ADMIN");
    if (!isSuperAdmin) {
      const hasAny = anyPermissions.some((p) => authUser.permissions.includes(p));
      if (!hasAny) {
        throw new AppError({
          statusCode: 403,
          code: ERROR_CODES.FORBIDDEN,
          message: "You do not have permission to perform this action",
        });
      }
    }
    await next();
  };
}

export const fieldTrackerRoutes = new Hono<{ Variables: AuthVariables }>();

fieldTrackerRoutes.use("*", requireAuth);

// Job Types
fieldTrackerRoutes.get(
  "/job-types",
  requireAnyPermission(
    PERMISSIONS.FIELD_TRACKER_USE,
    PERMISSIONS.FIELD_TRACKER_VIEW_OWN,
    PERMISSIONS.FIELD_TRACKER_VIEW_DEPARTMENT,
    PERMISSIONS.FIELD_TRACKER_VIEW_ALL,
    PERMISSIONS.FIELD_TRACKER_MANAGE
  ),
  listJobTypesHandler
);
fieldTrackerRoutes.post(
  "/job-types",
  requirePermission(PERMISSIONS.FIELD_TRACKER_MANAGE),
  createJobTypeHandler
);
fieldTrackerRoutes.patch(
  "/job-types/:id",
  requirePermission(PERMISSIONS.FIELD_TRACKER_MANAGE),
  updateJobTypeHandler
);
fieldTrackerRoutes.delete(
  "/job-types/:id",
  requirePermission(PERMISSIONS.FIELD_TRACKER_MANAGE),
  deleteJobTypeHandler
);

// Jobs & Check-ins
fieldTrackerRoutes.get(
  "/jobs/active",
  requirePermission(PERMISSIONS.FIELD_TRACKER_USE),
  getActiveJobHandler
);
fieldTrackerRoutes.get(
  "/jobs",
  requireAnyPermission(
    PERMISSIONS.FIELD_TRACKER_VIEW_OWN,
    PERMISSIONS.FIELD_TRACKER_VIEW_DEPARTMENT,
    PERMISSIONS.FIELD_TRACKER_VIEW_ALL,
    PERMISSIONS.FIELD_TRACKER_MANAGE
  ),
  listJobsHandler
);
fieldTrackerRoutes.post(
  "/jobs/start",
  requirePermission(PERMISSIONS.FIELD_TRACKER_USE),
  startJobHandler
);
fieldTrackerRoutes.post(
  "/jobs/:id/checkpoint",
  requirePermission(PERMISSIONS.FIELD_TRACKER_USE),
  addCheckpointHandler
);
fieldTrackerRoutes.post(
  "/jobs/:id/end",
  requirePermission(PERMISSIONS.FIELD_TRACKER_USE),
  endJobHandler
);
fieldTrackerRoutes.post(
  "/jobs/:id/force-end",
  requireAnyPermission(
    PERMISSIONS.FIELD_TRACKER_USE,
    PERMISSIONS.FIELD_TRACKER_MANAGE
  ),
  forceEndJobHandler
);

// Private Evidence Image Stream (scope-checked in service)
fieldTrackerRoutes.get(
  "/evidence/:storageObjectId/content",
  requireAnyPermission(
    PERMISSIONS.FIELD_TRACKER_VIEW_OWN,
    PERMISSIONS.FIELD_TRACKER_VIEW_DEPARTMENT,
    PERMISSIONS.FIELD_TRACKER_VIEW_ALL,
    PERMISSIONS.FIELD_TRACKER_MANAGE
  ),
  getEvidenceContentHandler
);

// Server-side OpenRouteService Proxy (optional ORS_API_KEY with fallback)
fieldTrackerRoutes.post(
  "/route-geometry",
  requireAnyPermission(
    PERMISSIONS.FIELD_TRACKER_VIEW_DEPARTMENT,
    PERMISSIONS.FIELD_TRACKER_VIEW_ALL,
    PERMISSIONS.FIELD_TRACKER_MANAGE
  ),
  routeGeometryHandler
);
