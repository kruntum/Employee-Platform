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
import { AppShellLayout } from "../layouts/AppShellLayout";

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
        element: <DashboardPage />,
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
