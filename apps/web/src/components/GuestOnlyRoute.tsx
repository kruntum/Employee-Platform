import { Layout, Spin } from "antd";
import type { ReactNode } from "react";
import { Navigate } from "react-router";
import { getDefaultHomePath } from "../features/attendance/device";
import { useCurrentUserQuery } from "../features/auth/useAuth";

interface GuestOnlyRouteProps {
  children: ReactNode;
}

export function GuestOnlyRoute({ children }: GuestOnlyRouteProps) {
  const { data, isLoading } = useCurrentUserQuery();

  if (isLoading) {
    return (
      <Layout className="flex min-h-screen items-center justify-center">
        <Spin size="large" />
      </Layout>
    );
  }

  if (data) {
    return <Navigate to={getDefaultHomePath()} replace />;
  }

  return <>{children}</>;
}
