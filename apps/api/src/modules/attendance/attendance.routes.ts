import { ERROR_CODES, PERMISSIONS } from "@employee-platform/shared";
import { Hono, type Context, type Next } from "hono";
import {
  requireAuth,
  requirePermission,
  type AuthVariables,
} from "../../middleware/auth";
import { AppError } from "../../shared/app-error";
import {
  adjustOtReviewHandler,
  approveCorrectionHandler,
  cancelCorrectionHandler,
  checkInHandler,
  checkOutHandler,
  createCorrectionHandler,
  createGeofenceHandler,
  createSiteHandler,
  getOtPolicyHandler,
  getTodayHandler,
  listActiveSiteOptionsHandler,
  listAdminAttendanceHandler,
  listAllCorrectionsHandler,
  listMyAttendanceHandler,
  listMyCorrectionsHandler,
  listSitesHandler,
  listValidationEventsHandler,
  rejectCorrectionHandler,
  updateGeofenceHandler,
  updateOtPolicyHandler,
  updateSiteHandler,
  verifyOtReviewHandler,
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
attendanceRoutes.get(
  "/sites/options",
  requirePermission(PERMISSIONS.ATTENDANCE_VIEW),
  listActiveSiteOptionsHandler
);

// Employee Attendance Correction Request routes
attendanceRoutes.get(
  "/corrections/me",
  requirePermission(PERMISSIONS.ATTENDANCE_VIEW),
  listMyCorrectionsHandler
);
attendanceRoutes.post(
  "/corrections",
  requirePermission(PERMISSIONS.ATTENDANCE_CORRECTION_CREATE),
  createCorrectionHandler
);
attendanceRoutes.post(
  "/corrections/:id/cancel",
  requirePermission(PERMISSIONS.ATTENDANCE_CORRECTION_CREATE),
  cancelCorrectionHandler
);
attendanceRoutes.get(
  "/corrections",
  requirePermission(PERMISSIONS.ATTENDANCE_CORRECTION_APPROVE),
  listAllCorrectionsHandler
);
attendanceRoutes.post(
  "/corrections/:id/approve",
  requirePermission(PERMISSIONS.ATTENDANCE_CORRECTION_APPROVE),
  approveCorrectionHandler
);
attendanceRoutes.post(
  "/corrections/:id/reject",
  requirePermission(PERMISSIONS.ATTENDANCE_CORRECTION_APPROVE),
  rejectCorrectionHandler
);

// Admin & Manager attendance oversight and site/geofence management
attendanceRoutes.get(
  "/ot-policy",
  requirePermission(PERMISSIONS.ATTENDANCE_VIEW),
  getOtPolicyHandler
);
async function requireOtPolicyEditPermission(
  c: Context<{ Variables: AuthVariables }>,
  next: Next
) {
  const authUser = c.get("authUser");
  const isAllowed =
    authUser.roles.some(
      (r) => r.code === "SUPER_ADMIN" || r.code === "ADMIN" || r.code === "HR"
    ) ||
    authUser.permissions.includes(PERMISSIONS.LEAVE_POLICY_MANAGE) ||
    authUser.permissions.includes(PERMISSIONS.SYSTEM_SETTINGS);

  if (!isAllowed) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "เฉพาะฝ่ายบุคคล (HR) หรือผู้ดูแลระบบ (ADMIN) เท่านั้นที่แก้ไขเกณฑ์และตัวคูณ OT ได้",
    });
  }
  await next();
}

attendanceRoutes.patch(
  "/ot-policy",
  requirePermission(PERMISSIONS.ATTENDANCE_MANAGE),
  requireOtPolicyEditPermission,
  updateOtPolicyHandler
);
attendanceRoutes.post(
  "/ot-reviews/:attendanceRecordId/verify",
  requirePermission(PERMISSIONS.ATTENDANCE_MANAGE),
  verifyOtReviewHandler
);
attendanceRoutes.post(
  "/ot-reviews/:attendanceRecordId/adjust",
  requirePermission(PERMISSIONS.ATTENDANCE_MANAGE),
  adjustOtReviewHandler
);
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
