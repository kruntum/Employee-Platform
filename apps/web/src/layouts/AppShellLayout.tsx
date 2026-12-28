import {
  ApartmentOutlined,
  AppstoreOutlined,
  AuditOutlined,
  BarChartOutlined,
  ClockCircleOutlined,
  CloudUploadOutlined,
  ColumnHeightOutlined,
  ContainerOutlined,
  EnvironmentOutlined,
  ExclamationCircleOutlined,
  FileTextOutlined,
  IdcardOutlined,
  KeyOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  MobileOutlined,
  QuestionCircleOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  TeamOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { PERMISSIONS } from "@employee-platform/shared";
import {
  Avatar,
  Breadcrumb,
  Button,
  Drawer,
  Dropdown,
  Grid,
  Layout,
  Menu,
  Space,
  Tooltip,
  Typography,
  theme,
} from "antd";
import type { MenuProps } from "antd";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { HealthStatusBadge } from "../components/HealthStatusBadge";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { NotificationBell } from "../components/NotificationBell";
import { ThemeSwitcher } from "../components/ThemeSwitcher";
import {
  useCurrentUserQuery,
  useHasPermission,
  useLogoutMutation,
} from "../features/auth/useAuth";
import { useT, type TranslationKey } from "../i18n";
import { useUiStore, type TableDensity } from "../stores/ui.store";

const { Header, Sider, Content } = Layout;

interface AppShellLayoutProps {
  children: ReactNode;
}

const ORG_GROUP_KEY = "group:organization";
const TIME_LEAVE_GROUP_KEY = "group:time-leave";
const OPERATIONS_GROUP_KEY = "group:operations";
const ACCESS_GROUP_KEY = "group:access";

function getBreadcrumbKeys(pathname: string): TranslationKey[] {
  if (pathname === "/") return ["nav.dashboard"];
  if (pathname.startsWith("/employees/new"))
    return ["nav.organization", "nav.addEmployee"];
  if (pathname.endsWith("/edit"))
    return ["nav.organization", "nav.editEmployee"];
  if (pathname.startsWith("/employees/"))
    return ["nav.organization", "nav.employeeDetail"];
  if (pathname.startsWith("/employees"))
    return ["nav.organization", "nav.employees"];
  if (pathname.startsWith("/departments"))
    return ["nav.organization", "nav.departments"];
  if (pathname.startsWith("/positions"))
    return ["nav.organization", "nav.positions"];
  if (pathname.startsWith("/operations/error-reports"))
    return ["nav.operations", "nav.errorReports"];
  if (pathname.startsWith("/operations/export-jobs"))
    return ["nav.operations", "nav.exportJobs"];
  if (pathname.startsWith("/operations/error-analytics"))
    return ["nav.operations", "nav.errorAnalytics"];
  if (pathname.startsWith("/operations/error-import"))
    return ["nav.operations", "nav.errorImport"];
  if (pathname.startsWith("/operations/attendance"))
    return ["nav.timeLeave", "nav.attendanceAdmin"];
  if (pathname.startsWith("/operations/sites"))
    return ["nav.timeLeave", "nav.attendanceSites"];
  if (pathname.startsWith("/operations/leaves"))
    return ["nav.timeLeave", "nav.leaveManage"];
  if (pathname.startsWith("/operations/field-tracker"))
    return ["nav.timeLeave", "nav.fieldTracker"];
  if (pathname.startsWith("/accounts"))
    return ["nav.accessSecurity", "nav.accounts"];
  if (pathname.startsWith("/roles"))
    return ["nav.accessSecurity", "nav.roles"];
  if (pathname.startsWith("/permissions"))
    return ["nav.accessSecurity", "nav.permissions"];
  if (pathname.startsWith("/audit-logs"))
    return ["nav.accessSecurity", "nav.auditLogs"];
  if (pathname.startsWith("/settings")) return ["nav.settings"];
  if (pathname.startsWith("/profile")) return ["nav.profile"];
  if (pathname.startsWith("/manual")) return ["nav.userManual"];
  return ["nav.overview"];
}

function getSelectedNavKey(pathname: string): string {
  if (pathname.startsWith("/employees")) return "/employees";
  if (pathname.startsWith("/departments")) return "/departments";
  if (pathname.startsWith("/positions")) return "/positions";
  if (pathname.startsWith("/operations/error-reports"))
    return "/operations/error-reports";
  if (pathname.startsWith("/operations/export-jobs"))
    return "/operations/export-jobs";
  if (pathname.startsWith("/operations/error-analytics"))
    return "/operations/error-analytics";
  if (pathname.startsWith("/operations/error-import"))
    return "/operations/error-import";
  if (pathname.startsWith("/operations/attendance"))
    return "/operations/attendance";
  if (pathname.startsWith("/operations/sites"))
    return "/operations/sites";
  if (pathname.startsWith("/operations/leaves"))
    return "/operations/leaves";
  if (pathname.startsWith("/operations/field-tracker"))
    return "/operations/field-tracker";
  if (pathname.startsWith("/accounts")) return "/accounts";
  if (pathname.startsWith("/roles")) return "/roles";
  if (pathname.startsWith("/permissions")) return "/permissions";
  if (pathname.startsWith("/audit-logs")) return "/audit-logs";
  if (pathname.startsWith("/settings")) return "/settings";
  if (pathname.startsWith("/manual")) return "/manual";
  if (pathname === "/") return "/";
  return "";
}

function getParentGroupKey(pathname: string): string | null {
  if (
    pathname.startsWith("/employees") ||
    pathname.startsWith("/departments") ||
    pathname.startsWith("/positions")
  ) {
    return ORG_GROUP_KEY;
  }
  if (
    pathname.startsWith("/operations/attendance") ||
    pathname.startsWith("/operations/leaves") ||
    pathname.startsWith("/operations/sites") ||
    pathname.startsWith("/operations/field-tracker")
  ) {
    return TIME_LEAVE_GROUP_KEY;
  }
  if (pathname.startsWith("/operations/")) {
    return OPERATIONS_GROUP_KEY;
  }
  if (
    pathname.startsWith("/accounts") ||
    pathname.startsWith("/roles") ||
    pathname.startsWith("/permissions") ||
    pathname.startsWith("/audit-logs")
  ) {
    return ACCESS_GROUP_KEY;
  }
  return null;
}

export function AppShellLayout({ children }: AppShellLayoutProps) {
  const { sidebarCollapsed, toggleSidebar, tableDensity, setTableDensity } =
    useUiStore();
  const { t } = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: me } = useCurrentUserQuery();

  const canViewMembers = useHasPermission(PERMISSIONS.MEMBER_VIEW);
  const canViewDepts = useHasPermission(PERMISSIONS.DEPARTMENT_VIEW);
  const canViewPositions = useHasPermission(PERMISSIONS.POSITION_VIEW);
  const canViewRoles = useHasPermission(PERMISSIONS.ROLE_VIEW);
  const canViewPerms = useHasPermission(PERMISSIONS.PERMISSION_VIEW);
  const canViewAudit = useHasPermission(PERMISSIONS.AUDIT_LOG_VIEW);
  const canManageSettings = useHasPermission(PERMISSIONS.SYSTEM_SETTINGS);
  const canViewErrors = useHasPermission(PERMISSIONS.ERROR_RECORD_VIEW);
  const canViewErrorAnalytics = useHasPermission(
    PERMISSIONS.ERROR_RECORD_COST_VIEW
  );
  const canImportErrors = useHasPermission(PERMISSIONS.ERROR_RECORD_IMPORT);
  const canViewAttendance = useHasPermission(PERMISSIONS.ATTENDANCE_VIEW);
  const canManageAttendance = useHasPermission(PERMISSIONS.ATTENDANCE_MANAGE);
  const canApproveCorrections = useHasPermission(
    PERMISSIONS.ATTENDANCE_CORRECTION_APPROVE
  );
  const canViewLeaveTeam = useHasPermission(PERMISSIONS.LEAVE_VIEW_DEPARTMENT);
  const canViewFieldDept = useHasPermission(PERMISSIONS.FIELD_TRACKER_VIEW_DEPARTMENT);
  const canViewFieldAll = useHasPermission(PERMISSIONS.FIELD_TRACKER_VIEW_ALL);
  const canViewFieldTracker = canViewFieldDept || canViewFieldAll;
  const logoutMutation = useLogoutMutation();

  const [openKeys, setOpenKeys] = useState<string[]>(() => {
    const parent = getParentGroupKey(location.pathname);
    return parent ? [parent] : [];
  });
  const screens = Grid.useBreakpoint();
  const isMobileViewport = screens.lg === false;
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useEffect(() => {
    const parent = getParentGroupKey(location.pathname);
    setOpenKeys(parent ? [parent] : []);
    setMobileDrawerOpen(false);
  }, [location.pathname]);

  const handleOpenChange = (keys: string[]) => {
    const latestOpened = keys.find((key) => !openKeys.includes(key));
    setOpenKeys(latestOpened ? [latestOpened] : []);
  };

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    navigate("/login", { replace: true });
  };

  const navItems: MenuProps["items"] = useMemo(() => {
    const items: NonNullable<MenuProps["items"]> = [
      {
        key: "/",
        icon: <AppstoreOutlined />,
        label: t("nav.dashboard"),
      },
    ];

    const orgChildren: NonNullable<MenuProps["items"]> = [
      ...(canViewMembers
        ? [{ key: "/employees", icon: <TeamOutlined />, label: t("nav.employees") }]
        : []),
      ...(canViewDepts
        ? [
            {
              key: "/departments",
              icon: <ApartmentOutlined />,
              label: t("nav.departments"),
            },
          ]
        : []),
      ...(canViewPositions
        ? [{ key: "/positions", icon: <IdcardOutlined />, label: t("nav.positions") }]
        : []),
    ];

    if (orgChildren.length > 0) {
      items.push({
        key: ORG_GROUP_KEY,
        icon: <TeamOutlined />,
        label: t("nav.organization"),
        children: orgChildren,
      });
    }

    const timeLeaveChildren: NonNullable<MenuProps["items"]> = [
      ...(canViewAttendance
        ? [
            {
              key: "/m/attendance",
              icon: <MobileOutlined />,
              label: t("nav.attendanceMobile"),
            },
          ]
        : []),
      ...(canManageAttendance || canApproveCorrections
        ? [
            {
              key: "/operations/attendance",
              icon: <ClockCircleOutlined />,
              label: t("nav.attendanceAdmin"),
            },
          ]
        : []),
      ...(canViewLeaveTeam
        ? [
            {
              key: "/operations/leaves",
              icon: <FileTextOutlined />,
              label: t("nav.leaveManage"),
            },
          ]
        : []),
      ...(canManageAttendance
        ? [
            {
              key: "/operations/sites",
              icon: <EnvironmentOutlined />,
              label: t("nav.attendanceSites"),
            },
          ]
        : []),
      ...(canViewFieldTracker
        ? [
            {
              key: "/operations/field-tracker",
              icon: <EnvironmentOutlined />,
              label: t("nav.fieldTracker"),
            },
          ]
        : []),
    ];

    if (timeLeaveChildren.length > 0) {
      items.push({
        key: TIME_LEAVE_GROUP_KEY,
        icon: <ClockCircleOutlined />,
        label: t("nav.timeLeave"),
        children: timeLeaveChildren,
      });
    }

    const operationsChildren: NonNullable<MenuProps["items"]> = [
      ...(canViewErrors
        ? [
            {
              key: "/operations/error-reports",
              icon: <ExclamationCircleOutlined />,
              label: t("nav.errorReports"),
            },
            {
              key: "/operations/export-jobs",
              icon: <ContainerOutlined />,
              label: t("nav.exportJobs"),
            },
          ]
        : []),
      ...(canViewErrorAnalytics
        ? [
            {
              key: "/operations/error-analytics",
              icon: <BarChartOutlined />,
              label: t("nav.errorAnalytics"),
            },
          ]
        : []),
      ...(canImportErrors
        ? [
            {
              key: "/operations/error-import",
              icon: <CloudUploadOutlined />,
              label: t("nav.errorImport"),
            },
          ]
        : []),
    ];

    if (operationsChildren.length > 0) {
      items.push({
        key: OPERATIONS_GROUP_KEY,
        icon: <ExclamationCircleOutlined />,
        label: t("nav.operations"),
        children: operationsChildren,
      });
    }

    const accessChildren: NonNullable<MenuProps["items"]> = [
      ...(canViewMembers
        ? [
            {
              key: "/accounts",
              icon: <UserOutlined />,
              label: t("nav.accounts"),
            },
          ]
        : []),
      ...(canViewRoles
        ? [
            {
              key: "/roles",
              icon: <SafetyCertificateOutlined />,
              label: t("nav.roles"),
            },
          ]
        : []),
      ...(canViewPerms
        ? [
            {
              key: "/permissions",
              icon: <KeyOutlined />,
              label: t("nav.permissions"),
            },
          ]
        : []),
      ...(canViewAudit
        ? [
            {
              key: "/audit-logs",
              icon: <AuditOutlined />,
              label: t("nav.auditLogs"),
            },
          ]
        : []),
    ];

    if (accessChildren.length > 0) {
      items.push({
        key: ACCESS_GROUP_KEY,
        icon: <SafetyCertificateOutlined />,
        label: t("nav.accessSecurity"),
        children: accessChildren,
      });
    }

    if (canManageSettings) {
      items.push({
        key: "/settings",
        icon: <SettingOutlined />,
        label: t("nav.settings"),
      });
    }

    items.push({
      key: "/manual",
      icon: <QuestionCircleOutlined />,
      label: t("nav.userManual"),
    });

    return items;
  }, [
    t,
    canViewMembers,
    canViewDepts,
    canViewPositions,
    canViewRoles,
    canViewPerms,
    canViewAudit,
    canManageSettings,
    canViewErrors,
    canViewErrorAnalytics,
    canImportErrors,
    canViewAttendance,
    canManageAttendance,
    canApproveCorrections,
    canViewLeaveTeam,
    canViewFieldTracker,
  ]);

  const densityMenuItems: MenuProps["items"] = [
    {
      key: "small",
      label: t("common.density.compact"),
      onClick: () => setTableDensity("small" as TableDensity),
    },
    {
      key: "middle",
      label: t("common.density.standard"),
      onClick: () => setTableDensity("middle" as TableDensity),
    },
    {
      key: "large",
      label: t("common.density.comfortable"),
      onClick: () => setTableDensity("large" as TableDensity),
    },
  ];

  const userMenuItems: MenuProps["items"] = [
    {
      key: "profile",
      icon: <UserOutlined />,
      label: t("nav.profile"),
      onClick: () => navigate("/profile"),
    },
    { type: "divider" },
    {
      key: "logout",
      icon: <LogoutOutlined />,
      label: t("nav.signOut"),
      danger: true,
      onClick: () => void handleLogout(),
    },
  ];

  const selectedKey = getSelectedNavKey(location.pathname);
  const contentPaddingClass =
    tableDensity === "small"
      ? "p-3"
      : tableDensity === "middle"
        ? "p-4"
        : "p-6";
  const siderWidth = tableDensity === "small" ? 216 : 236;
  const { token } = theme.useToken();
  const themeMode = useUiStore((s) => s.themeMode);
  const brandHeightClass =
    tableDensity === "small"
      ? "h-12"
      : tableDensity === "middle"
        ? "h-14"
        : "h-16";

  return (
    <Layout className="h-screen overflow-hidden">
      {!isMobileViewport ? (
        <Sider
          collapsible
          collapsed={sidebarCollapsed}
          trigger={null}
          breakpoint="lg"
          width={siderWidth}
          theme={themeMode}
          className="h-screen overflow-y-auto"
          style={{
            background: token.colorBgContainer,
            borderInlineEnd: `1px solid ${token.colorBorderSecondary}`,
          }}
        >
          <div
            className={`flex ${brandHeightClass} items-center justify-center gap-2.5 px-3`}
            style={{ borderBottom: `1px solid ${token.colorBorderSecondary}` }}
          >
            <img
              src="/brand-logo.png"
              alt={t("common.appName")}
              className="h-7 w-7 shrink-0 object-contain"
            />
            {!sidebarCollapsed && (
              <Typography.Text strong className="truncate text-base">
                {t("common.appName")}
              </Typography.Text>
            )}
          </div>

          <Menu
            mode="inline"
            theme={themeMode}
            selectedKeys={selectedKey ? [selectedKey] : []}
            {...(!sidebarCollapsed
              ? {
                  openKeys,
                  onOpenChange: handleOpenChange,
                }
              : {})}
            items={navItems}
            style={{ borderInlineEnd: 0, background: "transparent" }}
            onClick={({ key }) => {
              if (key.startsWith("/")) {
                navigate(key);
              }
            }}
          />
        </Sider>
      ) : (
        <Drawer
          placement="left"
          open={mobileDrawerOpen}
          onClose={() => setMobileDrawerOpen(false)}
          width={260}
          closable
          title={
            <div className="flex items-center gap-2">
              <img
                src="/brand-logo.png"
                alt={t("common.appName")}
                className="h-6 w-6 shrink-0 object-contain"
              />
              <Typography.Text strong className="truncate text-base">
                {t("common.appName")}
              </Typography.Text>
            </div>
          }
          styles={{
            body: {
              padding: 0,
              background: token.colorBgContainer,
            },
            header: {
              background: token.colorBgContainer,
              borderBottom: `1px solid ${token.colorBorderSecondary}`,
            },
          }}
        >
          <Menu
            mode="inline"
            theme={themeMode}
            selectedKeys={selectedKey ? [selectedKey] : []}
            openKeys={openKeys}
            onOpenChange={handleOpenChange}
            items={navItems}
            style={{ borderInlineEnd: 0, background: "transparent" }}
            onClick={({ key }) => {
              if (key.startsWith("/")) {
                navigate(key);
                setMobileDrawerOpen(false);
              }
            }}
          />
        </Drawer>
      )}

      <Layout className="flex h-screen min-w-0 flex-col overflow-hidden">
        <Header
          className="flex shrink-0 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4"
          style={{
            background: token.colorBgContainer,
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
          }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
            <Button
              type="text"
              className="shrink-0"
              icon={
                isMobileViewport ? (
                  <MenuUnfoldOutlined />
                ) : sidebarCollapsed ? (
                  <MenuUnfoldOutlined />
                ) : (
                  <MenuFoldOutlined />
                )
              }
              onClick={() => {
                if (isMobileViewport) {
                  setMobileDrawerOpen((prev) => !prev);
                } else {
                  toggleSidebar();
                }
              }}
              aria-label={t("nav.toggleSidebar")}
            />
            <div className="min-w-0 overflow-hidden whitespace-nowrap">
              <Breadcrumb
                className="truncate"
                items={getBreadcrumbKeys(location.pathname).map((k) => ({
                  title: t(k),
                }))}
              />
            </div>
          </div>

          <Space size="small" className="shrink-0">
            <div className="hidden md:inline-flex">
              <HealthStatusBadge />
            </div>
            <ThemeSwitcher />
            <LanguageSwitcher />
            <div className="hidden sm:inline-flex">
              <Dropdown
                menu={{
                  items: densityMenuItems,
                  selectable: true,
                  selectedKeys: [tableDensity],
                }}
                trigger={["click"]}
              >
                <Tooltip title={t("common.density")}>
                  <Button
                    type="text"
                    icon={<ColumnHeightOutlined />}
                    aria-label={t("common.density")}
                  />
                </Tooltip>
              </Dropdown>
            </div>
            <Tooltip title={t("common.language") === "Language" ? "User Manual (HR & Staff)" : "คู่มือการใช้งานระบบ (HR & พนักงาน)"}>
              <Button
                type="text"
                icon={<QuestionCircleOutlined />}
                aria-label="User Manual"
                onClick={() => navigate("/manual")}
              />
            </Tooltip>
            <NotificationBell />
            {me && (
              <Dropdown menu={{ items: userMenuItems }} trigger={["click"]}>
                <Button type="text" className="flex items-center gap-2 px-2">
                  <Avatar size="small" icon={<UserOutlined />} />
                  <Typography.Text className="hidden text-sm font-medium lg:inline">
                    {me.user.name}
                  </Typography.Text>
                </Button>
              </Dropdown>
            )}
          </Space>
        </Header>

        <Content className={`min-h-0 flex-1 overflow-y-auto ${contentPaddingClass}`}>
          {children}
        </Content>
      </Layout>
    </Layout>
  );
}
