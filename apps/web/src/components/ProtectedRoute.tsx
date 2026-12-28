import type { PermissionKey } from "@employee-platform/shared";
import { Layout, Result, Spin } from "antd";
import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { useCurrentUserQuery } from "../features/auth/useAuth";

interface ProtectedRouteProps {
  children: ReactNode;
  requiredPermission?: PermissionKey;
  requiredAnyPermission?: PermissionKey[];
}

export function ProtectedRoute({
  children,
  requiredPermission,
  requiredAnyPermission,
}: ProtectedRouteProps) {
  const location = useLocation();
  const { data, isLoading } = useCurrentUserQuery();

  if (isLoading) {
    return (
      <Layout className="flex min-h-screen items-center justify-center">
        <Spin size="large" />
      </Layout>
    );
  }

  if (!data) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requiredPermission || (requiredAnyPermission && requiredAnyPermission.length > 0)) {
    const isSuperAdmin = data.user.roles.some((r) => r.code === "SUPER_ADMIN");
    const hasRequired =
      !requiredPermission || data.user.permissions.includes(requiredPermission);
    const hasAny =
      !requiredAnyPermission ||
      requiredAnyPermission.length === 0 ||
      requiredAnyPermission.some((p) => data.user.permissions.includes(p));
    const allowed = isSuperAdmin || (hasRequired && hasAny);

    if (!allowed) {
      return (
        <Result
          status="403"
          title="403 — Access Denied"
          subTitle="You do not have permission to access this page."
        />
      );
    }
  }

  return <>{children}</>;
}
