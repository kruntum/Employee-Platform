import {
  CalendarOutlined,
  ClockCircleOutlined,
  DesktopOutlined,
  FileTextOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Avatar, Button, theme } from "antd";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { PwaInstallBanner } from "../components/PwaInstallBanner";
import { setPreferDesktopView } from "../features/attendance/device";
import { useCurrentUserQuery } from "../features/auth/useAuth";
import { useT } from "../i18n";

interface MobileShellLayoutProps {
  children: ReactNode;
}

export function MobileShellLayout({ children }: MobileShellLayoutProps) {
  const { token } = theme.useToken();
  const { t } = useT();
  const location = useLocation();
  const navigate = useNavigate();
  const { data: me } = useCurrentUserQuery();

  const user = me?.user;
  const initials = (user?.name ?? "EP")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const navItems = [
    {
      key: "/m/attendance",
      label: t("att.mobile.tabAttend"),
      icon: <ClockCircleOutlined className="text-lg" />,
    },
    {
      key: "/m/leave",
      label: t("att.mobile.tabLeave"),
      icon: <FileTextOutlined className="text-lg" />,
    },
    {
      key: "/m/history",
      label: t("att.mobile.tabHistory"),
      icon: <CalendarOutlined className="text-lg" />,
    },
    {
      key: "/m/account",
      label: t("att.mobile.tabAccount"),
      icon: <UserOutlined className="text-lg" />,
    },
  ];

  return (
    <div
      className="mx-auto flex h-[100dvh] w-full max-w-md flex-col overflow-hidden"
      style={{
        backgroundColor: token.colorBgLayout,
        color: token.colorText,
      }}
    >
      {/* Compact Mobile Top Header */}
      <header
        className="ep-safe-top flex shrink-0 items-center justify-between border-b px-4 pb-3"
        style={{
          backgroundColor: token.colorBgContainer,
          borderColor: token.colorBorderSecondary,
        }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar
            size={34}
            style={{ backgroundColor: token.colorPrimary, flexShrink: 0 }}
          >
            {initials}
          </Avatar>
          <div className="min-w-0 leading-tight">
            <div className="truncate text-sm font-semibold">
              {user?.name ?? "Employee"}
            </div>
            <div
              className="truncate text-xs"
              style={{ color: token.colorTextSecondary }}
            >
              {user?.employeeProfile?.employeeCode ?? user?.username ?? ""}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <LanguageSwitcher />
          <Button
            size="small"
            icon={<DesktopOutlined />}
            aria-label={t("att.account.switchDesktop")}
            onClick={() => {
              setPreferDesktopView(true);
              navigate("/");
            }}
          />
        </div>
      </header>

      {/* Dismissible PWA Install Banner (hidden once installed) */}
      <PwaInstallBanner />

      {/* Viewport-fitted Main Body */}
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {children}
      </main>

      {/* Fixed 3-Tab Mobile Bottom Navigation */}
      <nav
        className="ep-safe-bottom flex shrink-0 items-center border-t px-2 pt-1.5 pb-2"
        style={{
          backgroundColor: token.colorBgContainer,
          borderColor: token.colorBorderSecondary,
        }}
      >
        {navItems.map((item) => {
          const isActive = location.pathname.startsWith(item.key);
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => navigate(item.key)}
              className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-xs font-medium transition-colors"
              style={{
                color: isActive ? token.colorPrimary : token.colorTextSecondary,
              }}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
