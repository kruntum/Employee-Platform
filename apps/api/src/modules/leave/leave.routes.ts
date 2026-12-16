import { PERMISSIONS } from "@employee-platform/shared";
import { Hono } from "hono";
import {
  requireAuth,
  requirePermission,
  type AuthVariables,
} from "../../middleware/auth";
import {
  adjustBalanceHandler,
  allocateBalancesHandler,
  approveRequestHandler,
  cancelRequestHandler,
  createBlackoutHandler,
  createHolidayHandler,
  createRequestHandler,
  createTypeHandler,
  deleteBlackoutHandler,
  deleteHolidayHandler,
  getApprovedOverlayHandler,
  getAttachmentHandler,
  getLeaveReportSummaryHandler,
  getPayrollMasterReportHandler,
  getRequestHandler,
  listBalanceAdjustmentsHandler,
  listBalancesHandler,
  listBlackoutsHandler,
  listColleaguesHandler,
  listHolidaysHandler,
  listMyBalancesHandler,
  listRequestsHandler,
  listTypesHandler,
  previewDurationHandler,
  rejectRequestHandler,
  updateBlackoutHandler,
  updateHolidayHandler,
  updateTypeHandler,
  uploadAttachmentHandler,
} from "./leave.handler";

export const leaveRoutes = new Hono<{ Variables: AuthVariables }>();

leaveRoutes.use("*", requireAuth);

// Leave Types
leaveRoutes.get(
  "/types",
  requirePermission(PERMISSIONS.LEAVE_VIEW_OWN),
  listTypesHandler
);
leaveRoutes.post(
  "/types",
  requirePermission(PERMISSIONS.LEAVE_POLICY_MANAGE),
  createTypeHandler
);
leaveRoutes.patch(
  "/types/:id",
  requirePermission(PERMISSIONS.LEAVE_POLICY_MANAGE),
  updateTypeHandler
);

// Company Holidays
leaveRoutes.get(
  "/holidays",
  requirePermission(PERMISSIONS.LEAVE_VIEW_OWN),
  listHolidaysHandler
);
leaveRoutes.post(
  "/holidays",
  requirePermission(PERMISSIONS.LEAVE_POLICY_MANAGE),
  createHolidayHandler
);
leaveRoutes.patch(
  "/holidays/:id",
  requirePermission(PERMISSIONS.LEAVE_POLICY_MANAGE),
  updateHolidayHandler
);
leaveRoutes.delete(
  "/holidays/:id",
  requirePermission(PERMISSIONS.LEAVE_POLICY_MANAGE),
  deleteHolidayHandler
);

// Blackout Periods
leaveRoutes.get(
  "/blackouts",
  requirePermission(PERMISSIONS.LEAVE_VIEW_OWN),
  listBlackoutsHandler
);
leaveRoutes.post(
  "/blackouts",
  requirePermission(PERMISSIONS.LEAVE_POLICY_MANAGE),
  createBlackoutHandler
);
leaveRoutes.patch(
  "/blackouts/:id",
  requirePermission(PERMISSIONS.LEAVE_POLICY_MANAGE),
  updateBlackoutHandler
);
leaveRoutes.delete(
  "/blackouts/:id",
  requirePermission(PERMISSIONS.LEAVE_POLICY_MANAGE),
  deleteBlackoutHandler
);

// Leave Balances
leaveRoutes.get(
  "/balances/me",
  requirePermission(PERMISSIONS.LEAVE_VIEW_OWN),
  listMyBalancesHandler
);
leaveRoutes.get(
  "/balances",
  requirePermission(PERMISSIONS.LEAVE_VIEW_DEPARTMENT),
  listBalancesHandler
);
leaveRoutes.get(
  "/balances/:id/adjustments",
  requirePermission(PERMISSIONS.LEAVE_BALANCE_MANAGE),
  listBalanceAdjustmentsHandler
);
leaveRoutes.post(
  "/balances/allocate",
  requirePermission(PERMISSIONS.LEAVE_BALANCE_MANAGE),
  allocateBalancesHandler
);
leaveRoutes.post(
  "/balances/:id/adjust",
  requirePermission(PERMISSIONS.LEAVE_BALANCE_MANAGE),
  adjustBalanceHandler
);

// Handover Colleagues & Duration Preview
leaveRoutes.get(
  "/colleagues",
  requirePermission(PERMISSIONS.LEAVE_CREATE),
  listColleaguesHandler
);
leaveRoutes.post(
  "/requests/preview-duration",
  requirePermission(PERMISSIONS.LEAVE_CREATE),
  previewDurationHandler
);

// Leave Requests & Approval Lifecycle
leaveRoutes.get(
  "/requests",
  requirePermission(PERMISSIONS.LEAVE_VIEW_OWN),
  listRequestsHandler
);
leaveRoutes.get(
  "/requests/:id",
  requirePermission(PERMISSIONS.LEAVE_VIEW_OWN),
  getRequestHandler
);
leaveRoutes.post(
  "/requests",
  requirePermission(PERMISSIONS.LEAVE_CREATE),
  createRequestHandler
);
leaveRoutes.post(
  "/requests/:id/cancel",
  requirePermission(PERMISSIONS.LEAVE_CANCEL_OWN),
  cancelRequestHandler
);
leaveRoutes.post(
  "/requests/:id/approve",
  requirePermission(PERMISSIONS.LEAVE_APPROVE),
  approveRequestHandler
);
leaveRoutes.post(
  "/requests/:id/reject",
  requirePermission(PERMISSIONS.LEAVE_APPROVE),
  rejectRequestHandler
);

// Private Leave Attachments
leaveRoutes.post(
  "/requests/:id/attachments",
  requirePermission(PERMISSIONS.LEAVE_CREATE),
  uploadAttachmentHandler
);
leaveRoutes.get("/attachments/:attachmentId", getAttachmentHandler);

// Attendance Integration Overlay (APPROVED leaves)
leaveRoutes.get("/approved-overlay", getApprovedOverlayHandler);

// Professional HR Leave Reports & Combined Payroll Master
leaveRoutes.get(
  "/reports/summary",
  requirePermission(PERMISSIONS.LEAVE_VIEW_ALL),
  getLeaveReportSummaryHandler
);
leaveRoutes.get(
  "/reports/payroll-master",
  requirePermission(PERMISSIONS.LEAVE_VIEW_ALL),
  getPayrollMasterReportHandler
);
