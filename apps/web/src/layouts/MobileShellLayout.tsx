import {
  CalendarOutlined,
  ClockCircleOutlined,
  DesktopOutlined,
  EnvironmentOutlined,
  FileTextOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { PERMISSIONS } from "@employee-platform/shared";
import { Avatar, Button, theme } from "antd";
import { useEffect, useRef, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { InAppBrowserBanner } from "../components/InAppBrowserBanner";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { PwaInstallBanner } from "../components/PwaInstallBanner";
import { ThemeSwitcher } from "../components/ThemeSwitcher";
import { setPreferDesktopView } from "../features/attendance/device";
import { useCurrentUserQuery, useHasPermission } from "../features/auth/useAuth";
import { useT } from "../i18n";

interface MobileShellLayoutProps {
  children: ReactNode;
}

const MOBILE_LAUNCH_KEY = "ep_mobile_session_launched";
const RESUME_RESET_MS = 5 * 60 * 1000; // 5 minutes in background -> return to Check-in screen

export function MobileShellLayout({ children }: MobileShellLayoutProps) {
  const { token } = theme.useToken();
  const { t } = useT();
  const location = useLocation();
  const navigate = useNavigate();
  const { data: me } = useCurrentUserQuery();
  const canUseFieldTracker = useHasPermission(PERMISSIONS.FIELD_TRACKER_USE);
  const hiddenAtRef = useRef<number | null>(null);

  // Always land on /m/attendance on a fresh app launch (fixes iOS Home Screen bookmarking /m/leave)
  useEffect(() => {
    try {
      const alreadyLaunched = sessionStorage.getItem(MOBILE_LAUNCH_KEY) === "1";
      if (!alreadyLaunched) {
        sessionStorage.setItem(MOBILE_LAUNCH_KEY, "1");
        if (location.pathname !== "/m/attendance") {
          navigate("/m/attendance", { replace: true });
        }
      }
    } catch {
      // Ignore storage errors
    }
    // Run once on initial mobile shell mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // If the app stays in background >= 5 minutes and is reopened, return to /m/attendance
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === "visible") {
        const hiddenAt = hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (
          hiddenAt !== null &&
          Date.now() - hiddenAt >= RESUME_RESET_MS &&
          location.pathname !== "/m/attendance" &&
          location.pathname !== "/m/field"
        ) {
          navigate("/m/attendance", { replace: true });
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [location.pathname, navigate]);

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
    ...(canUseFieldTracker
      ? [
          {
            key: "/m/field",
            label: t("field.mobile.tabField"),
            icon: <EnvironmentOutlined className="text-lg" />,
          },
        ]
      : []),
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
        className="ep-no-print ep-safe-top flex shrink-0 items-center justify-between border-b px-4 pb-3"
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

        <div className="flex shrink-0 items-center gap-1">
          <ThemeSwitcher />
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

      {/* In-App Browser Warning (LINE / WeChat / Facebook) */}
      <InAppBrowserBanner />

      {/* Dismissible PWA Install Banner (hidden once installed) */}
      <PwaInstallBanner />

      {/* Viewport-fitted Main Body */}
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {children}
      </main>

      {/* Fixed 4-Tab Mobile Bottom Navigation */}
      <nav
        className="ep-no-print ep-safe-bottom flex shrink-0 items-center border-t px-2 pt-1.5 pb-2"
        style={{
          backgroundColor: token.colorBgContainer,
          borderColor: token.colorBorderSecondary,
        }}
      >
        {navItems.map((item) => {
          const isActive =
            location.pathname.startsWith(item.key) ||
            (item.key === "/m/account" &&
              location.pathname.startsWith("/m/manual"));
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
