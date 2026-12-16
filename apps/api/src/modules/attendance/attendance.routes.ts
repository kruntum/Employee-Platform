import { PERMISSIONS } from "@employee-platform/shared";
import { Hono } from "hono";
import {
  requireAuth,
  requirePermission,
  type AuthVariables,
} from "../../middleware/auth";
import {
  checkInHandler,
  checkOutHandler,
  createGeofenceHandler,
  createSiteHandler,
  getTodayHandler,
  listAdminAttendanceHandler,
  listMyAttendanceHandler,
  listSitesHandler,
  listValidationEventsHandler,
  updateGeofenceHandler,
  updateSiteHandler,
} from "./attendance.handler";

export const attendanceRoutes = new Hono<{ Variables: AuthVariables }>();

attendanceRoutes.use("*", requireAuth);

// Employee self-service Smart Attendance routes
attendanceRoutes.get(
  "/today",
  requirePermission(PERMISSIONS.ATTENDANCE_VIEW),
  getTodayHandler
);
attendanceRoutes.post(
  "/check-in",
  requirePermission(PERMISSIONS.ATTENDANCE_CHECKIN),
  checkInHandler
);
attendanceRoutes.post(
  "/check-out",
  requirePermission(PERMISSIONS.ATTENDANCE_CHECKOUT),
  checkOutHandler
);
attendanceRoutes.get(
  "/me",
  requirePermission(PERMISSIONS.ATTENDANCE_VIEW),
  listMyAttendanceHandler
);

// Admin & Manager attendance oversight and site/geofence management
attendanceRoutes.get(
  "/admin/records",
  requirePermission(PERMISSIONS.ATTENDANCE_MANAGE),
  listAdminAttendanceHandler
);
attendanceRoutes.get(
  "/admin/validation-events",
  requirePermission(PERMISSIONS.ATTENDANCE_MANAGE),
  listValidationEventsHandler
);
attendanceRoutes.get(
  "/sites",
  requirePermission(PERMISSIONS.ATTENDANCE_MANAGE),
  listSitesHandler
);
attendanceRoutes.post(
  "/sites",
  requirePermission(PERMISSIONS.ATTENDANCE_MANAGE),
  createSiteHandler
);
attendanceRoutes.patch(
  "/sites/:id",
  requirePermission(PERMISSIONS.ATTENDANCE_MANAGE),
  updateSiteHandler
);
attendanceRoutes.post(
  "/geofences",
  requirePermission(PERMISSIONS.ATTENDANCE_MANAGE),
  createGeofenceHandler
);
attendanceRoutes.patch(
  "/geofences/:id",
  requirePermission(PERMISSIONS.ATTENDANCE_MANAGE),
  updateGeofenceHandler
);
