import { DeleteOutlined } from "@ant-design/icons";
import type { UserSessionItem } from "@employee-platform/shared";
import {
  App as AntdApp,
  Button,
  Card,
  Descriptions,
  Popconfirm,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { CodeTag } from "../components/CodeTag";
import { EmploymentStatusTag } from "../components/EmploymentStatusTag";
import {
  useCurrentUserQuery,
  useMySessionsQuery,
  useRevokeMySessionMutation,
} from "../features/auth/useAuth";
import { useUiStore } from "../stores/ui.store";

export function ProfileSessionsPage() {
  const { message } = AntdApp.useApp();
  const tableDensity = useUiStore((s) => s.tableDensity);
  const { data: me } = useCurrentUserQuery();
  const sessionsQuery = useMySessionsQuery();
  const revokeMutation = useRevokeMySessionMutation();

  const handleRevoke = async (sessionId: string) => {
    try {
      await revokeMutation.mutateAsync(sessionId);
      message.success("Session revoked");
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to revoke session"
      );
    }
  };

  const columns: ColumnsType<UserSessionItem> = [
    {
      title: "Status",
      key: "isCurrent",
      render: (_, record) =>
        record.isCurrent ? (
          <Tag color="green">Current Session</Tag>
        ) : (
          <Tag>Other Device</Tag>
        ),
    },
    {
      title: "IP Address",
      dataIndex: "ipAddress",
      key: "ipAddress",
      render: (val: string | null) => val ?? "—",
    },
    {
      title: "User Agent",
      dataIndex: "userAgent",
      key: "userAgent",
      ellipsis: true,
      render: (val: string | null) => val ?? "—",
    },
    {
      title: "Expires At",
      dataIndex: "expiresAt",
      key: "expiresAt",
      render: (val: string) => new Date(val).toLocaleString(),
    },
    {
      title: "Action",
      key: "action",
      render: (_, record) => (
        <Popconfirm
          title="Revoke this session?"
          onConfirm={() => void handleRevoke(record.id)}
        >
          <Button size="small" danger icon={<DeleteOutlined />}>
            Revoke
          </Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <Typography.Title level={3} className="!mb-0">
          My Profile &amp; Active Sessions
        </Typography.Title>
        <Typography.Text type="secondary">
          Review your account details and manage active login sessions
        </Typography.Text>
      </div>

      <Card title="Account Information">
        <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
          <Descriptions.Item label="Username">
            <CodeTag>{me?.user.username ?? "—"}</CodeTag>
          </Descriptions.Item>
          <Descriptions.Item label="Full Name">
            {me?.user.name ?? "—"}
          </Descriptions.Item>
          <Descriptions.Item label="Email">
            {me?.user.email ?? "—"}
          </Descriptions.Item>
          <Descriptions.Item label="Roles">
            <Space wrap size={[4, 4]}>
              {me?.user.roles.map((r) => (
                <Tag
                  key={r.id}
                  color={r.code === "SUPER_ADMIN" ? "purple" : "blue"}
                >
                  {r.code}
                </Tag>
              ))}
            </Space>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      {me?.user.employeeProfile && (
        <Card title="Employee Profile">
          <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
            <Descriptions.Item label="Employee Code">
              <CodeTag>{me.user.employeeProfile.employeeCode}</CodeTag>
            </Descriptions.Item>
            <Descriptions.Item label="Status">
              <EmploymentStatusTag
                status={me.user.employeeProfile.employmentStatus}
              />
            </Descriptions.Item>
            <Descriptions.Item label="Department">
              {me.user.employeeProfile.department.code} —{" "}
              {me.user.employeeProfile.department.name}
            </Descriptions.Item>
            <Descriptions.Item label="Position">
              {me.user.employeeProfile.position.code} —{" "}
              {me.user.employeeProfile.position.name}
            </Descriptions.Item>
            <Descriptions.Item label="Phone">
              {me.user.employeeProfile.phone ?? "—"}
            </Descriptions.Item>
            <Descriptions.Item label="Hire Date">
              {me.user.employeeProfile.hireDate}
            </Descriptions.Item>
          </Descriptions>
        </Card>
      )}

      <Card title="Active Sessions">
        <Table<UserSessionItem>
          className="ep-table"
          size={tableDensity}
          rowKey="id"
          columns={columns}
          dataSource={sessionsQuery.data ?? []}
          loading={sessionsQuery.isLoading}
          pagination={false}
          scroll={{ x: "max-content" }}
        />
      </Card>
    </div>
  );
}
