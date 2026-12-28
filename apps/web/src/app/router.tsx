import { PERMISSIONS } from "@employee-platform/shared";
import { Spin } from "antd";
import { lazy, Suspense } from "react";
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  RouterProvider,
} from "react-router";
import { GuestOnlyRoute } from "../components/GuestOnlyRoute";
import { ProtectedRoute } from "../components/ProtectedRoute";
import { getDefaultHomePath } from "../features/attendance/device";
import { AppShellLayout } from "../layouts/AppShellLayout";
import { MobileShellLayout } from "../layouts/MobileShellLayout";

const LoginPage = lazy(() =>
  import("../pages/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const DashboardPage = lazy(() =>
  import("../pages/DashboardPage").then((m) => ({
    default: m.DashboardPage,
  }))
);
const AuditLogsPage = lazy(() =>
  import("../pages/AuditLogsPage").then((m) => ({
    default: m.AuditLogsPage,
  }))
);
const SystemSettingsPage = lazy(() =>
  import("../pages/SystemSettingsPage").then((m) => ({
    default: m.SystemSettingsPage,
  }))
);
const AccountManagementPage = lazy(() =>
  import("../pages/AccountManagementPage").then((m) => ({
    default: m.AccountManagementPage,
  }))
);
const ProfileSessionsPage = lazy(() =>
  import("../pages/ProfileSessionsPage").then((m) => ({
    default: m.ProfileSessionsPage,
  }))
);
const DepartmentsPage = lazy(() =>
  import("../pages/DepartmentsPage").then((m) => ({
    default: m.DepartmentsPage,
  }))
);
const PositionsPage = lazy(() =>
  import("../pages/PositionsPage").then((m) => ({ default: m.PositionsPage }))
);
const EmployeeListPage = lazy(() =>
  import("../pages/EmployeeListPage").then((m) => ({
    default: m.EmployeeListPage,
  }))
);
const EmployeeFormPage = lazy(() =>
  import("../pages/EmployeeFormPage").then((m) => ({
    default: m.EmployeeFormPage,
  }))
);
const EmployeeDetailPage = lazy(() =>
  import("../pages/EmployeeDetailPage").then((m) => ({
    default: m.EmployeeDetailPage,
  }))
);
const RolesPage = lazy(() =>
  import("../pages/RolesPage").then((m) => ({ default: m.RolesPage }))
);
const PermissionsPage = lazy(() =>
  import("../pages/PermissionsPage").then((m) => ({
    default: m.PermissionsPage,
  }))
);
const ErrorReportsPage = lazy(() =>
  import("../pages/ErrorReportsPage").then((m) => ({
    default: m.ErrorReportsPage,
  }))
);
const ExportJobsPage = lazy(() =>
  import("../pages/ExportJobsPage").then((m) => ({
    default: m.ExportJobsPage,
  }))
);
const ErrorAnalyticsPage = lazy(() =>
  import("../pages/ErrorAnalyticsPage").then((m) => ({
    default: m.ErrorAnalyticsPage,
  }))
);
const ErrorImportPage = lazy(() =>
  import("../pages/ErrorImportPage").then((m) => ({
    default: m.ErrorImportPage,
  }))
);
const AttendanceAdminPage = lazy(() =>
  import("../pages/AttendanceAdminPage").then((m) => ({
    default: m.AttendanceAdminPage,
  }))
);
const CompanySitesPage = lazy(() =>
  import("../pages/CompanySitesPage").then((m) => ({
    default: m.CompanySitesPage,
  }))
);
const MobileAttendancePage = lazy(() =>
  import("../pages/mobile/MobileAttendancePage").then((m) => ({
    default: m.MobileAttendancePage,
  }))
);
const MobileHistoryPage = lazy(() =>
  import("../pages/mobile/MobileHistoryPage").then((m) => ({
    default: m.MobileHistoryPage,
  }))
);
const MobileAccountPage = lazy(() =>
  import("../pages/mobile/MobileAccountPage").then((m) => ({
    default: m.MobileAccountPage,
  }))
);
const MobileLeavePage = lazy(() =>
  import("../pages/mobile/MobileLeavePage").then((m) => ({
    default: m.MobileLeavePage,
  }))
);
const MobileFieldTrackerPage = lazy(() =>
  import("../pages/mobile/MobileFieldTrackerPage").then((m) => ({
    default: m.MobileFieldTrackerPage,
  }))
);
const FieldTrackerAdminPage = lazy(() =>
  import("../pages/FieldTrackerAdminPage").then((m) => ({
    default: m.FieldTrackerAdminPage,
  }))
);
const LeaveManagementPage = lazy(() =>
  import("../pages/LeaveManagementPage").then((m) => ({
    default: m.LeaveManagementPage,
  }))
);
const UserManualPage = lazy(() =>
  import("../pages/UserManualPage").then((m) => ({
    default: m.UserManualPage,
  }))
);

function PageLoader() {
  return (
    <div className="flex justify-center py-16">
      <Spin size="large" />
    </div>
  );
}

function ProtectedShell() {
  return (
    <ProtectedRoute>
      <AppShellLayout>
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </AppShellLayout>
    </ProtectedRoute>
  );
}

function MobileProtectedShell() {
  return (
    <ProtectedRoute>
      <MobileShellLayout>
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </MobileShellLayout>
    </ProtectedRoute>
  );
}

function HomeEntry() {
  if (getDefaultHomePath() === "/m/attendance") {
    return <Navigate to="/m/attendance" replace />;
  }
  return <DashboardPage />;
}

const router = createBrowserRouter([
  {
    path: "/login",
    element: (
      <GuestOnlyRoute>
        <Suspense fallback={<PageLoader />}>
          <LoginPage />
        </Suspense>
      </GuestOnlyRoute>
    ),
  },
  {
    element: <ProtectedShell />,
    children: [
      {
        path: "/",
        element: <HomeEntry />,
      },
      {
        path: "/employees",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.MEMBER_VIEW}>
            <EmployeeListPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/employees/new",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.MEMBER_CREATE}>
            <EmployeeFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/employees/:id",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.MEMBER_VIEW}>
            <EmployeeDetailPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/employees/:id/edit",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.MEMBER_UPDATE}>
            <EmployeeFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/departments",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.DEPARTMENT_VIEW}>
            <DepartmentsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/positions",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.POSITION_VIEW}>
            <PositionsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/operations/error-reports",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.ERROR_RECORD_VIEW}>
            <ErrorReportsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/operations/export-jobs",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.ERROR_RECORD_VIEW}>
            <ExportJobsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/operations/error-analytics",
        element: (
          <ProtectedRoute
            requiredPermission={PERMISSIONS.ERROR_RECORD_COST_VIEW}
          >
            <ErrorAnalyticsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/operations/error-import",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.ERROR_RECORD_IMPORT}>
            <ErrorImportPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/operations/attendance",
        element: (
          <ProtectedRoute
            requiredAnyPermission={[
              PERMISSIONS.ATTENDANCE_MANAGE,
              PERMISSIONS.ATTENDANCE_CORRECTION_APPROVE,
            ]}
          >
            <AttendanceAdminPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/operations/sites",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.ATTENDANCE_MANAGE}>
            <CompanySitesPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/operations/leaves",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.LEAVE_VIEW_DEPARTMENT}>
            <LeaveManagementPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/operations/field-tracker",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.FIELD_TRACKER_VIEW_DEPARTMENT}>
            <FieldTrackerAdminPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/accounts",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.MEMBER_VIEW}>
            <AccountManagementPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/roles",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.ROLE_VIEW}>
            <RolesPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/permissions",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.PERMISSION_VIEW}>
            <PermissionsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/audit-logs",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.AUDIT_LOG_VIEW}>
            <AuditLogsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/settings",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.SYSTEM_SETTINGS}>
            <SystemSettingsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "/profile",
        element: <ProfileSessionsPage />,
      },
      {
        path: "/manual",
        element: <UserManualPage defaultSection="all" />,
      },
    ],
  },
  {
    path: "/m",
    element: <MobileProtectedShell />,
    children: [
      {
        index: true,
        element: <Navigate to="/m/attendance" replace />,
      },
      {
        path: "attendance",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.ATTENDANCE_VIEW}>
            <MobileAttendancePage />
          </ProtectedRoute>
        ),
      },
      {
        path: "field",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.FIELD_TRACKER_USE}>
            <MobileFieldTrackerPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "leave",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.LEAVE_VIEW_OWN}>
            <MobileLeavePage />
          </ProtectedRoute>
        ),
      },
      {
        path: "history",
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.ATTENDANCE_VIEW}>
            <MobileHistoryPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "account",
        element: <MobileAccountPage />,
      },
      {
        path: "manual",
        element: <UserManualPage defaultSection="staff" isMobile />,
      },
    ],
  },
  {
    path: "*",
    element: <Navigate to="/" replace />,
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
