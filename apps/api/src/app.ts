import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { auth } from "./lib/auth";
import { env } from "./lib/env";
import { csrfOriginMiddleware } from "./middleware/csrf-origin";
import { errorHandler, notFoundHandler } from "./middleware/error-handler";
import { requestIdMiddleware } from "./middleware/request-id";
import { adminAccountRoutes, meRoutes } from "./modules/auth/auth.routes";
import { attendanceRoutes } from "./modules/attendance/attendance.routes";
import { auditLogsRoutes } from "./modules/audit-logs/audit-logs.routes";
import { dashboardRoutes } from "./modules/dashboard/dashboard.routes";
import { departmentsRoutes } from "./modules/departments/departments.routes";
import { errorReportingRoutes } from "./modules/error-reporting/error-reporting.routes";
import { fieldTrackerRoutes } from "./modules/field-tracker/field-tracker.routes";
import { leaveRoutes } from "./modules/leave/leave.routes";
import { membersRoutes } from "./modules/members/members.routes";
import { notificationsRoutes } from "./modules/notifications/notifications.routes";
import { permissionsRoutes } from "./modules/permissions/permissions.routes";
import { positionsRoutes } from "./modules/positions/positions.routes";
import { rolesRoutes } from "./modules/roles/roles.routes";
import { settingsRoutes } from "./modules/settings/settings.routes";
import { storageRoutes } from "./modules/storage/storage.routes";
import { healthRoute } from "./routes/health";

export type AppVariables = {
  requestId: string;
};

export function createApp() {
  const app = new Hono<{ Variables: AppVariables }>();

  // Global cross-cutting middleware
  app.use("*", requestIdMiddleware);
  app.use("*", secureHeaders());
  app.use(
    "/api/*",
    cors({
      origin: env.corsOriginsList,
      allowHeaders: ["Content-Type", "Authorization", "X-Request-Id", "Idempotency-Key"],
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      credentials: true,
      maxAge: 600,
    })
  );
  app.use("/api/*", csrfOriginMiddleware);

  // Health check endpoint (public for Docker / Caddy probes)
  app.route("/api/health", healthRoute);

  // Better Auth handler (must be mounted before custom session/RBAC middleware)
  app.on(["POST", "GET"], "/api/auth/*", (c) => auth.handler(c.req.raw));

  // Phase 1: Authenticated session & Admin Account Provisioning routes
  app.route("/api/me", meRoutes);
  app.route("/api/admin/accounts", adminAccountRoutes);

  // Phase 2: Employee Core (Departments, Positions, Employee Profiles)
  app.route("/api/departments", departmentsRoutes);
  app.route("/api/positions", positionsRoutes);
  app.route("/api/members", membersRoutes);

  // Phase 3: RBAC (Roles, Permission Registry, User Role/Permission Assignment)
  app.route("/api/permissions", permissionsRoutes);
  app.route("/api/roles", rolesRoutes);

  // Phase 4: System Core (Audit Logs, Notifications, Settings, Dashboard)
  app.route("/api/audit-logs", auditLogsRoutes);
  app.route("/api/notifications", notificationsRoutes);
  app.route("/api/settings", settingsRoutes);
  app.route("/api/dashboard", dashboardRoutes);

  // Operations Module: Error Reporting / Error Cost Analysis
  app.route("/api/error-reports", errorReportingRoutes);

  // Operations Module: Smart Attendance & Private Object Storage (MinIO + Sharp)
  app.route("/api/attendance", attendanceRoutes);
  app.route("/api/storage", storageRoutes);

  // Operations Module: Phase 6 Leave Management
  app.route("/api/leave", leaveRoutes);

  // Operations Module: Field Tracker (Off-site Work & Route Map)
  app.route("/api/field-tracker", fieldTrackerRoutes);

  app.notFound(notFoundHandler);
  app.onError(errorHandler);

  return app;
}

export const app = createApp();
