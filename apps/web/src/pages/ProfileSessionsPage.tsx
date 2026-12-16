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
import { useT } from "../i18n";
import { useUiStore } from "../stores/ui.store";

interface ChangePasswordFormValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  revokeOtherSessions: boolean;
}

export function ProfileSessionsPage() {
  const { message } = AntdApp.useApp();
  const { bi } = useT();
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
      message.success(bi("เปลี่ยนรหัสผ่านเรียบร้อยแล้ว", "Password updated successfully"));
      passwordForm.resetFields();
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : bi("เปลี่ยนรหัสผ่านไม่สำเร็จ", "Failed to change password")
      );
    }
  };

  const handleRevoke = async (sessionId: string) => {
    try {
      await revokeMutation.mutateAsync(sessionId);
      message.success(bi("ยกเลิกเซสชันแล้ว", "Session revoked"));
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : bi("ยกเลิกเซสชันไม่สำเร็จ", "Failed to revoke session")
      );
    }
  };

  const columns: ColumnsType<UserSessionItem> = [
    {
      title: bi("สถานะ", "Status"),
      key: "isCurrent",
      render: (_, record) =>
        record.isCurrent ? (
          <Tag color="green">{bi("เซสชันปัจจุบัน", "Current Session")}</Tag>
        ) : (
          <Tag>{bi("อุปกรณ์อื่น", "Other Device")}</Tag>
        ),
    },
    {
      title: "IP Address",
      dataIndex: "ipAddress",
      key: "ipAddress",
      render: (val: string | null) => val ?? "—",
    },
    {
      title: bi("อุปกรณ์ / เบราว์เซอร์", "User Agent"),
      dataIndex: "userAgent",
      key: "userAgent",
      ellipsis: true,
      render: (val: string | null) => val ?? "—",
    },
    {
      title: bi("หมดอายุเมื่อ", "Expires At"),
      dataIndex: "expiresAt",
      key: "expiresAt",
      render: (val: string) => new Date(val).toLocaleString(),
    },
    {
      title: bi("จัดการ", "Action"),
      key: "action",
      render: (_, record) => (
        <Popconfirm
          title={bi("ยืนยันยกเลิกเซสชันนี้?", "Revoke this session?")}
          onConfirm={() => void handleRevoke(record.id)}
        >
          <Button size="small" danger icon={<DeleteOutlined />}>
            {bi("ยกเลิก", "Revoke")}
          </Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={bi("โปรไฟล์และเซสชันของฉัน", "My Profile & Active Sessions")}
        subtitle={bi(
          "ตรวจสอบข้อมูลบัญชี เปลี่ยนรหัสผ่าน และจัดการเซสชันที่เข้าสู่ระบบอยู่",
          "Review your account details, change your password, and manage active login sessions"
        )}
      />

      <Card title={bi("ข้อมูลบัญชีผู้ใช้", "Account Information")}>
        <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
          <Descriptions.Item label={bi("ชื่อผู้ใช้", "Username")}>
            <CodeTag>{me?.user.username ?? "—"}</CodeTag>
          </Descriptions.Item>
          <Descriptions.Item label={bi("ชื่อ-นามสกุล", "Full Name")}>
            {me?.user.name ?? "—"}
          </Descriptions.Item>
          <Descriptions.Item label={bi("อีเมล", "Email")}>
            {me?.user.email ?? "—"}
          </Descriptions.Item>
          <Descriptions.Item label={bi("บทบาท", "Roles")}>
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
        <Card title={bi("ข้อมูลพนักงาน", "Employee Profile")}>
          <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
            <Descriptions.Item label={bi("รหัสพนักงาน (HR ID)", "Employee Code")}>
              <CodeTag>{me.user.employeeProfile.employeeCode}</CodeTag>
            </Descriptions.Item>
            <Descriptions.Item label={bi("สถานะ", "Status")}>
              <EmploymentStatusTag
                status={me.user.employeeProfile.employmentStatus}
              />
            </Descriptions.Item>
            <Descriptions.Item label={bi("แผนก / ทีม", "Department")}>
              {me.user.employeeProfile.department.code} —{" "}
              {me.user.employeeProfile.department.name}
            </Descriptions.Item>
            <Descriptions.Item label={bi("ตำแหน่ง", "Position")}>
              {me.user.employeeProfile.position.code} —{" "}
              {me.user.employeeProfile.position.name}
            </Descriptions.Item>
            <Descriptions.Item label={bi("เบอร์โทรศัพท์", "Phone")}>
              {me.user.employeeProfile.phone ?? "—"}
            </Descriptions.Item>
            <Descriptions.Item label={bi("วันที่เริ่มงาน", "Hire Date")}>
              {me.user.employeeProfile.hireDate}
            </Descriptions.Item>
          </Descriptions>
        </Card>
      )}

      <Card title={bi("เปลี่ยนรหัสผ่าน", "Change Password")}>
        <Form<ChangePasswordFormValues>
          form={passwordForm}
          layout="vertical"
          className="max-w-md"
          initialValues={{ revokeOtherSessions: true }}
          onFinish={(values) => void handleChangePassword(values)}
        >
          <Form.Item
            label={bi("รหัสผ่านปัจจุบัน", "Current Password")}
            name="currentPassword"
            rules={[
              {
                required: true,
                message: bi("กรุณากรอกรหัสผ่านปัจจุบัน", "Please enter your current password"),
              },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-slate-400" />}
              autoComplete="current-password"
            />
          </Form.Item>
          <Form.Item
            label={bi("รหัสผ่านใหม่", "New Password")}
            name="newPassword"
            rules={[
              {
                required: true,
                message: bi("กรุณากรอกรหัสผ่านใหม่", "Please enter a new password"),
              },
              {
                min: 8,
                message: bi("รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร", "Password must be at least 8 characters"),
              },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-slate-400" />}
              autoComplete="new-password"
            />
          </Form.Item>
          <Form.Item
            label={bi("ยืนยันรหัสผ่านใหม่", "Confirm New Password")}
            name="confirmPassword"
            dependencies={["newPassword"]}
            rules={[
              {
                required: true,
                message: bi("กรุณายืนยันรหัสผ่านใหม่", "Please confirm your new password"),
              },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("newPassword") === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(
                    new Error(bi("รหัสผ่านไม่ตรงกัน", "Passwords do not match"))
                  );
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
            <Checkbox>
              {bi(
                "ออกจากระบบบนอุปกรณ์อื่นทั้งหมดหลังเปลี่ยนรหัสผ่าน",
                "Sign out other devices after password change"
              )}
            </Checkbox>
          </Form.Item>
          <Button
            type="primary"
            htmlType="submit"
            loading={changePasswordMutation.isPending}
          >
            {bi("อัปเดตรหัสผ่าน", "Update Password")}
          </Button>
        </Form>
      </Card>

      <Card title={bi("เซสชันที่กำลังใช้งาน", "Active Sessions")}>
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
