import { DeleteOutlined, LockOutlined } from "@ant-design/icons";
import type { UserSessionItem } from "@employee-platform/shared";
import {
  App as AntdApp,
  Button,
  Card,
  Checkbox,
  Descriptions,
  Form,
  Input,
  Popconfirm,
  Space,
  Table,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { CodeTag } from "../components/CodeTag";
import { EmploymentStatusTag } from "../components/EmploymentStatusTag";
import { PageHeader } from "../components/PageHeader";
import {
  useChangePasswordMutation,
  useCurrentUserQuery,
  useMySessionsQuery,
  useRevokeMySessionMutation,
} from "../features/auth/useAuth";
import { useUiStore } from "../stores/ui.store";

interface ChangePasswordFormValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  revokeOtherSessions: boolean;
}

export function ProfileSessionsPage() {
  const { message } = AntdApp.useApp();
  const tableDensity = useUiStore((s) => s.tableDensity);
  const { data: me } = useCurrentUserQuery();
  const sessionsQuery = useMySessionsQuery();
  const revokeMutation = useRevokeMySessionMutation();
  const changePasswordMutation = useChangePasswordMutation();
  const [passwordForm] = Form.useForm<ChangePasswordFormValues>();

  const handleChangePassword = async (values: ChangePasswordFormValues) => {
    try {
      await changePasswordMutation.mutateAsync({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
        revokeOtherSessions: values.revokeOtherSessions,
      });
      message.success("Password updated successfully");
      passwordForm.resetFields();
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to change password"
      );
    }
  };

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
    <div className="space-y-4">
      <PageHeader
        title="My Profile & Active Sessions"
        subtitle="Review your account details, change your password, and manage active login sessions"
      />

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

      <Card title="Change Password">
        <Form<ChangePasswordFormValues>
          form={passwordForm}
          layout="vertical"
          className="max-w-md"
          initialValues={{ revokeOtherSessions: true }}
          onFinish={(values) => void handleChangePassword(values)}
        >
          <Form.Item
            label="Current Password"
            name="currentPassword"
            rules={[
              { required: true, message: "Please enter your current password" },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-slate-400" />}
              autoComplete="current-password"
            />
          </Form.Item>
          <Form.Item
            label="New Password"
            name="newPassword"
            rules={[
              { required: true, message: "Please enter a new password" },
              { min: 8, message: "Password must be at least 8 characters" },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-slate-400" />}
              autoComplete="new-password"
            />
          </Form.Item>
          <Form.Item
            label="Confirm New Password"
            name="confirmPassword"
            dependencies={["newPassword"]}
            rules={[
              { required: true, message: "Please confirm your new password" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("newPassword") === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error("Passwords do not match"));
                },
              }),
            ]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-slate-400" />}
              autoComplete="new-password"
            />
          </Form.Item>
          <Form.Item name="revokeOtherSessions" valuePropName="checked">
            <Checkbox>Sign out other devices after password change</Checkbox>
          </Form.Item>
          <Button
            type="primary"
            htmlType="submit"
            loading={changePasswordMutation.isPending}
          >
            Update Password
          </Button>
        </Form>
      </Card>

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
