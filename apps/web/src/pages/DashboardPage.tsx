import {
  ApartmentOutlined,
  AuditOutlined,
  KeyOutlined,
  PlusOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { PERMISSIONS } from "@employee-platform/shared";
import {
  Button,
  Card,
  Col,
  Empty,
  Progress,
  Row,
  Space,
  Spin,
  Statistic,
  Tag,
  Typography,
  theme,
} from "antd";
import { useNavigate } from "react-router";
import { useCurrentUserQuery, useHasPermission } from "../features/auth/useAuth";
import { useHealthQuery } from "../features/system/useHealthQuery";
import { useDashboardSummaryQuery } from "../features/system/useSystemCore";
import { useT } from "../i18n";

export function DashboardPage() {
  const navigate = useNavigate();
  const { t, bi } = useT();
  const { token } = theme.useToken();
  const { data: me } = useCurrentUserQuery();
  const summaryQuery = useDashboardSummaryQuery();
  const healthQuery = useHealthQuery();

  const canCreateMember = useHasPermission(PERMISSIONS.MEMBER_CREATE);
  const canViewMembers = useHasPermission(PERMISSIONS.MEMBER_VIEW);
  const canViewDepts = useHasPermission(PERMISSIONS.DEPARTMENT_VIEW);
  const canViewRoles = useHasPermission(PERMISSIONS.ROLE_VIEW);
  const canViewAudit = useHasPermission(PERMISSIONS.AUDIT_LOG_VIEW);
  const canManageSettings = useHasPermission(PERMISSIONS.SYSTEM_SETTINGS);

  const summary = summaryQuery.data;

  if (summaryQuery.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spin size="large" />
      </div>
    );
  }

  const maxDeptCount = Math.max(
    1,
    ...(summary?.departments.breakdown.map((d) => d.employeeCount) ?? [1])
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Typography.Title level={3} className="!mb-0">
            {summary?.companyName ?? "Employee Platform"} — {t("nav.dashboard")}
          </Typography.Title>
          <Typography.Text type="secondary">
            {bi(
              `ยินดีต้อนรับกลับ, ${me?.user.name ?? ""} — ภาพรวมองค์กรล่าสุด`,
              `Welcome back, ${me?.user.name ?? ""}. Here is the live organization overview.`
            )}
          </Typography.Text>
        </div>

        <Space wrap>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              void summaryQuery.refetch();
              void healthQuery.refetch();
            }}
            loading={summaryQuery.isFetching}
          >
            {t("common.refresh")}
          </Button>
          {canCreateMember && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate("/employees/new")}
            >
              {t("nav.addEmployee")}
            </Button>
          )}
        </Space>
      </div>

      {/* KPI Row */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t("dashboard.totalEmployees")}
              value={summary?.employees.total ?? 0}
              prefix={<TeamOutlined className="text-blue-500" />}
              suffix={
                <span className="text-xs text-slate-400">
                  ({summary?.employees.active ?? 0} {bi("ปฏิบัติงาน", "active")})
                </span>
              }
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t("dashboard.departments")}
              value={summary?.departments.active ?? 0}
              prefix={<ApartmentOutlined className="text-emerald-500" />}
              suffix={
                <span className="text-xs text-slate-400">
                  / {summary?.departments.total ?? 0} {bi("ทั้งหมด", "total")}
                </span>
              }
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t("dashboard.activeAccounts")}
              value={summary?.accounts.active ?? 0}
              prefix={<KeyOutlined className="text-indigo-500" />}
              suffix={
                <span className="text-xs text-slate-400">
                  ({summary?.accounts.activeSessions ?? 0} {bi("เซสชัน", "sessions")})
                </span>
              }
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t("dashboard.roles")}
              value={summary?.roles.total ?? 0}
              prefix={<SafetyCertificateOutlined className="text-purple-500" />}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        {/* Department Headcount */}
        <Col xs={24} lg={14}>
          <Card
            title={t("dashboard.deptBreakdown")}
            extra={
              canViewDepts ? (
                <Button type="link" size="small" onClick={() => navigate("/departments")}>
                  {t("common.actions")}
                </Button>
              ) : null
            }
          >
            {summary && summary.departments.breakdown.length > 0 ? (
              <div className="space-y-3">
                {summary.departments.breakdown.map((dept) => (
                  <div key={dept.id}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span>
                        <Tag>{dept.code}</Tag>
                        {dept.name}
                      </span>
                      <Typography.Text strong>
                        {dept.employeeCount}
                      </Typography.Text>
                    </div>
                    <Progress
                      percent={Math.round(
                        (dept.employeeCount / maxDeptCount) * 100
                      )}
                      showInfo={false}
                      size="small"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={bi("ยังไม่มีแผนกในระบบ", "No departments created yet")}
              />
            )}
          </Card>
        </Col>

        {/* Quick Actions & System Health */}
        <Col xs={24} lg={10}>
          <div className="space-y-4">
            <Card title={t("dashboard.quickActions")}>
              <Space wrap>
                {canViewMembers && (
                  <Button
                    icon={<TeamOutlined />}
                    onClick={() => navigate("/employees")}
                  >
                    {t("nav.employees")}
                  </Button>
                )}
                {canViewDepts && (
                  <Button
                    icon={<ApartmentOutlined />}
                    onClick={() => navigate("/departments")}
                  >
                    {t("nav.departments")}
                  </Button>
                )}
                {canViewRoles && (
                  <Button
                    icon={<SafetyCertificateOutlined />}
                    onClick={() => navigate("/roles")}
                  >
                    {t("nav.roles")}
                  </Button>
                )}
                {canViewAudit && (
                  <Button
                    icon={<AuditOutlined />}
                    onClick={() => navigate("/audit-logs")}
                  >
                    {t("nav.auditLogs")}
                  </Button>
                )}
                {canManageSettings && (
                  <Button
                    icon={<SettingOutlined />}
                    onClick={() => navigate("/settings")}
                  >
                    {t("nav.settings")}
                  </Button>
                )}
              </Space>
            </Card>

            <Card title={bi("สถานะระบบ", "System Status")}>
              <Space orientation="vertical" size="small" className="w-full">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Typography.Text type="secondary">API Service</Typography.Text>
                  <Tag
                    color={healthQuery.data?.status === "ok" ? "green" : "red"}
                    className="!m-0"
                  >
                    {healthQuery.data?.status ?? bi("กำลังตรวจสอบ", "checking")}
                  </Tag>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Typography.Text type="secondary">PostgreSQL</Typography.Text>
                  <Tag
                    color={
                      healthQuery.data?.database.status === "connected"
                        ? "green"
                        : "red"
                    }
                    className="!m-0"
                  >
                    {healthQuery.data?.database.status ?? bi("กำลังตรวจสอบ", "checking")}
                    {healthQuery.data?.database.latencyMs !== undefined
                      ? ` (${healthQuery.data.database.latencyMs}ms)`
                      : ""}
                  </Tag>
                </div>
                <div
                  className="space-y-1.5 pt-2"
                  style={{ borderTop: `1px solid ${token.colorBorderSecondary}` }}
                >
                  <Typography.Text type="secondary" className="block">
                    {bi("สัดส่วนสถานะพนักงาน", "Employee Status Breakdown")}
                  </Typography.Text>
                  <Space wrap size={[6, 6]}>
                    <Tag color="green" className="!m-0">
                      {bi("ปฏิบัติงาน", "Active")}: {summary?.employees.active ?? 0}
                    </Tag>
                    <Tag color="cyan" className="!m-0">
                      {bi("ทดลองงาน", "Probation")}: {summary?.employees.probation ?? 0}
                    </Tag>
                    <Tag className="!m-0">
                      {bi("พ้นสภาพ", "Offboarded")}: {summary?.employees.offboarded ?? 0}
                    </Tag>
                  </Space>
                </div>
              </Space>
            </Card>
          </div>
        </Col>
      </Row>

      {/* Recent Audit Activity (only shown if user has audit_log.view) */}
      {summary?.recentAuditLogs && (
        <Card
          title={t("dashboard.recentActivity")}
          extra={
            <Button
              type="link"
              size="small"
              onClick={() => navigate("/audit-logs")}
            >
              {bi("ดูทั้งหมด", "View All")}
            </Button>
          }
        >
          {summary.recentAuditLogs.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={bi("ยังไม่มีประวัติการใช้งาน", "No audit events recorded yet")}
            />
          ) : (
            <div>
              {summary.recentAuditLogs.map((log, idx) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  style={
                    idx < summary.recentAuditLogs!.length - 1
                      ? { borderBottom: `1px solid ${token.colorBorderSecondary}` }
                      : undefined
                  }
                >
                  <div>
                    <Space size={6} wrap>
                      <Tag color="blue">{log.action}</Tag>
                      <Typography.Text>{log.summary}</Typography.Text>
                    </Space>
                    <Typography.Text type="secondary" className="block text-xs">
                      by {log.actor ? `@${log.actor.username ?? log.actor.name}` : "system"} ·{" "}
                      {log.resourceType}
                    </Typography.Text>
                  </div>
                  <Typography.Text type="secondary" className="text-xs">
                    {new Date(log.createdAt).toLocaleString()}
                  </Typography.Text>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
