import { ReloadOutlined } from "@ant-design/icons";
import { Alert, Button, Card, Descriptions, Space, Tag, Typography } from "antd";
import { useHealthQuery } from "../features/system/useHealthQuery";

export function FoundationHomePage() {
  const { data, isLoading, isError, error, refetch } = useHealthQuery();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Typography.Title level={3} className="!mb-1">
          Employee Platform — Phase 0 Foundation
        </Typography.Title>
        <Typography.Paragraph type="secondary" className="!mb-0">
          Modular Monolith foundation running React 19, Ant Design v6, Tailwind
          CSS 4, Bun, Hono, Better Auth, Drizzle ORM, and PostgreSQL.
        </Typography.Paragraph>
      </div>

      {isError && (
        <Alert
          type="warning"
          showIcon
          title="Unable to reach API health endpoint"
          description={
            error instanceof Error
              ? error.message
              : "Verify that apps/api and PostgreSQL are running."
          }
        />
      )}

      <Card
        title="Backend & Database Health"
        extra={
          <Button
            icon={<ReloadOutlined />}
            onClick={() => void refetch()}
            loading={isLoading}
          >
            Refresh
          </Button>
        }
      >
        <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
          <Descriptions.Item label="Service">
            {data?.service ?? "employee-platform-api"}
          </Descriptions.Item>
          <Descriptions.Item label="Status">
            <Tag color={data?.status === "ok" ? "green" : "red"}>
              {data?.status ?? "unknown"}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Database">
            <Tag color={data?.database.status === "connected" ? "green" : "red"}>
              {data?.database.status ?? "unknown"}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label="DB Latency">
            {data?.database.latencyMs !== undefined
              ? `${data.database.latencyMs} ms`
              : "—"}
          </Descriptions.Item>
          <Descriptions.Item label="Environment">
            {data?.environment ?? "—"}
          </Descriptions.Item>
          <Descriptions.Item label="Uptime">
            {data ? `${data.uptimeSeconds}s` : "—"}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title="Phase Roadmap">
        <Space orientation="vertical" size="small" className="w-full">
          <Typography.Text>
            <Tag color="green">Phase 0</Tag> Foundation: Monorepo, Drizzle
            Schema, Better Auth Setup, Hono API, React Shell, Docker &amp; Caddy
          </Typography.Text>
          <Typography.Text type="secondary">
            <Tag>Phase 1</Tag> Authentication: Username Login, Session
            Management, Admin Provisioning, Protected Routes
          </Typography.Text>
          <Typography.Text type="secondary">
            <Tag>Phase 2</Tag> Employee Core: Employee Profiles, Departments,
            Positions
          </Typography.Text>
          <Typography.Text type="secondary">
            <Tag>Phase 3</Tag> RBAC: Roles, Permission Registry, Middleware
          </Typography.Text>
          <Typography.Text type="secondary">
            <Tag>Phase 4</Tag> System Core: Audit Logs, Dashboard,
            Notifications, Settings
          </Typography.Text>
        </Space>
      </Card>
    </div>
  );
}
