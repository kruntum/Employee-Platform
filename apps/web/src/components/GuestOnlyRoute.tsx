import { Spin } from "antd";
import type { ReactNode } from "react";
import { Navigate } from "react-router";
import { useCurrentUserQuery } from "../features/auth/useAuth";

interface GuestOnlyRouteProps {
  children: ReactNode;
}

export function GuestOnlyRoute({ children }: GuestOnlyRouteProps) {
  const { data, isLoading } = useCurrentUserQuery();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spin size="large" />
      </div>
    );
  }

  if (data) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
