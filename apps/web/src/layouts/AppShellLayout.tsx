import {
  ApartmentOutlined,
  AppstoreOutlined,
  AuditOutlined,
  ColumnHeightOutlined,
  IdcardOutlined,
  KeyOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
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
  Dropdown,
  Layout,
  Menu,
  Space,
  Tooltip,
  Typography,
} from "antd";
import type { MenuProps } from "antd";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { HealthStatusBadge } from "../components/HealthStatusBadge";
import { NotificationBell } from "../components/NotificationBell";
import {
  useCurrentUserQuery,
  useHasPermission,
  useLogoutMutation,
} from "../features/auth/useAuth";
import { useUiStore, type TableDensity } from "../stores/ui.store";

const { Header, Sider, Content } = Layout;

interface AppShellLayoutProps {
  children: ReactNode;
}

const ORG_GROUP_KEY = "group:organization";
const ACCESS_GROUP_KEY = "group:access";

function getBreadcrumbItems(pathname: string): Array<{ title: string }> {
  if (pathname === "/") return [{ title: "Dashboard" }];
  if (pathname.startsWith("/employees/new"))
    return [{ title: "Organization" }, { title: "Add Employee" }];
  if (pathname.endsWith("/edit"))
    return [{ title: "Organization" }, { title: "Edit Employee" }];
  if (pathname.startsWith("/employees/"))
    return [{ title: "Organization" }, { title: "Employee Detail" }];
  if (pathname.startsWith("/employees"))
    return [{ title: "Organization" }, { title: "Employees" }];
  if (pathname.startsWith("/departments"))
    return [{ title: "Organization" }, { title: "Departments" }];
  if (pathname.startsWith("/positions"))
    return [{ title: "Organization" }, { title: "Positions" }];
  if (pathname.startsWith("/accounts"))
    return [{ title: "Access & Security" }, { title: "Login Accounts" }];
  if (pathname.startsWith("/roles"))
    return [{ title: "Access & Security" }, { title: "Roles" }];
  if (pathname.startsWith("/permissions"))
    return [{ title: "Access & Security" }, { title: "Permissions" }];
  if (pathname.startsWith("/audit-logs"))
    return [{ title: "Access & Security" }, { title: "Audit Logs" }];
  if (pathname.startsWith("/settings")) return [{ title: "System Settings" }];
  if (pathname.startsWith("/profile"))
    return [{ title: "My Profile & Sessions" }];
  return [{ title: "Overview" }];
}

function getSelectedNavKey(pathname: string): string {
  if (pathname.startsWith("/employees")) return "/employees";
  if (pathname.startsWith("/departments")) return "/departments";
  if (pathname.startsWith("/positions")) return "/positions";
  if (pathname.startsWith("/accounts")) return "/accounts";
  if (pathname.startsWith("/roles")) return "/roles";
  if (pathname.startsWith("/permissions")) return "/permissions";
  if (pathname.startsWith("/audit-logs")) return "/audit-logs";
  if (pathname.startsWith("/settings")) return "/settings";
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
  const logoutMutation = useLogoutMutation();

  const [openKeys, setOpenKeys] = useState<string[]>(() => {
    const parent = getParentGroupKey(location.pathname);
    return parent ? [parent] : [];
  });

  useEffect(() => {
    const parent = getParentGroupKey(location.pathname);
    setOpenKeys(parent ? [parent] : []);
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
        label: "Dashboard",
      },
    ];

    const orgChildren: NonNullable<MenuProps["items"]> = [
      ...(canViewMembers
        ? [{ key: "/employees", icon: <TeamOutlined />, label: "Employees" }]
        : []),
      ...(canViewDepts
        ? [
            {
              key: "/departments",
              icon: <ApartmentOutlined />,
              label: "Departments",
            },
          ]
        : []),
      ...(canViewPositions
        ? [{ key: "/positions", icon: <IdcardOutlined />, label: "Positions" }]
        : []),
    ];

    if (orgChildren.length > 0) {
      items.push({
        key: ORG_GROUP_KEY,
        icon: <TeamOutlined />,
        label: "Organization",
        children: orgChildren,
      });
    }

    const accessChildren: NonNullable<MenuProps["items"]> = [
      ...(canViewMembers
        ? [
            {
              key: "/accounts",
              icon: <UserOutlined />,
              label: "Login Accounts",
            },
          ]
        : []),
      ...(canViewRoles
        ? [
            {
              key: "/roles",
              icon: <SafetyCertificateOutlined />,
              label: "Roles",
            },
          ]
        : []),
      ...(canViewPerms
        ? [
            {
              key: "/permissions",
              icon: <KeyOutlined />,
              label: "Permissions",
            },
          ]
        : []),
      ...(canViewAudit
        ? [
            {
              key: "/audit-logs",
              icon: <AuditOutlined />,
              label: "Audit Logs",
            },
          ]
        : []),
    ];

    if (accessChildren.length > 0) {
      items.push({
        key: ACCESS_GROUP_KEY,
        icon: <SafetyCertificateOutlined />,
        label: "Access & Security",
        children: accessChildren,
      });
    }

    if (canManageSettings) {
      items.push({
        key: "/settings",
        icon: <SettingOutlined />,
        label: "System Settings",
      });
    }

    return items;
  }, [
    canViewMembers,
    canViewDepts,
    canViewPositions,
    canViewRoles,
    canViewPerms,
    canViewAudit,
    canManageSettings,
  ]);

  const densityMenuItems: MenuProps["items"] = [
    {
      key: "small",
      label: "Compact",
      onClick: () => setTableDensity("small" as TableDensity),
    },
    {
      key: "middle",
      label: "Standard",
      onClick: () => setTableDensity("middle" as TableDensity),
    },
    {
      key: "large",
      label: "Comfortable",
      onClick: () => setTableDensity("large" as TableDensity),
    },
  ];

  const userMenuItems: MenuProps["items"] = [
    {
      key: "profile",
      icon: <UserOutlined />,
      label: "Profile & Sessions",
      onClick: () => navigate("/profile"),
    },
    { type: "divider" },
    {
      key: "logout",
      icon: <LogoutOutlined />,
      label: "Sign Out",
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
  const brandHeightClass =
    tableDensity === "small"
      ? "h-12"
      : tableDensity === "middle"
        ? "h-14"
        : "h-16";

  return (
    <Layout className="h-screen overflow-hidden">
      <Sider
        collapsible
        collapsed={sidebarCollapsed}
        trigger={null}
        breakpoint="lg"
        width={siderWidth}
        theme="light"
        className="h-screen overflow-y-auto border-r border-slate-200"
      >
        <div
          className={`flex ${brandHeightClass} items-center justify-center border-b border-slate-200 px-3`}
        >
          <Typography.Text strong className="truncate text-base text-slate-800">
            {sidebarCollapsed ? "EP" : "Employee Platform"}
          </Typography.Text>
        </div>

        <Menu
          mode="inline"
          selectedKeys={selectedKey ? [selectedKey] : []}
          {...(!sidebarCollapsed
            ? {
                openKeys,
                onOpenChange: handleOpenChange,
              }
            : {})}
          items={navItems}
          onClick={({ key }) => {
            if (key.startsWith("/")) {
              navigate(key);
            }
          }}
        />
      </Sider>

      <Layout className="flex h-screen min-w-0 flex-col overflow-hidden">
        <Header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
            <Button
              type="text"
              className="shrink-0"
              icon={
                sidebarCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />
              }
              onClick={toggleSidebar}
              aria-label="Toggle sidebar"
            />
            <div className="min-w-0 overflow-hidden whitespace-nowrap">
              <Breadcrumb
                className="truncate"
                items={getBreadcrumbItems(location.pathname)}
              />
            </div>
          </div>

          <Space size="small" className="shrink-0">
            <div className="hidden md:inline-flex">
              <HealthStatusBadge />
            </div>
            <Dropdown
              menu={{
                items: densityMenuItems,
                selectable: true,
                selectedKeys: [tableDensity],
              }}
              trigger={["click"]}
            >
              <Tooltip title="Table density">
                <Button
                  type="text"
                  icon={<ColumnHeightOutlined />}
                  aria-label="Table density"
                />
              </Tooltip>
            </Dropdown>
            <NotificationBell />
            {me && (
              <Dropdown menu={{ items: userMenuItems }} trigger={["click"]}>
                <Button type="text" className="flex items-center gap-2 px-2">
                  <Avatar size="small" icon={<UserOutlined />} />
                  <span className="hidden text-sm font-medium text-slate-700 lg:inline">
                    {me.user.name}
                  </span>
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
