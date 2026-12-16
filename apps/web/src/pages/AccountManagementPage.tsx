import {
  DisconnectOutlined,
  DownloadOutlined,
  EditOutlined,
  PlusOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import type { AdminAccountItem } from "@employee-platform/shared";
import { PERMISSIONS, SYSTEM_ROLE_CODES } from "@employee-platform/shared";
import {
  App as AntdApp,
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useState } from "react";
import { CodeTag } from "../components/CodeTag";
import { DataTableCard } from "../components/DataTableCard";
import { PageHeader } from "../components/PageHeader";
import { UserAccessDrawer } from "../components/UserAccessDrawer";
import {
  useAdminAccountsQuery,
  useCreateAccountMutation,
  useHasPermission,
  useRevokeAccountSessionsMutation,
  useUpdateAccountMutation,
} from "../features/auth/useAuth";
import { exportAccountsToExcel } from "../features/organization/employee-excel-export";
import { useT } from "../i18n";
import { apiClient } from "../services/api";

interface CreateFormValues {
  username: string;
  name: string;
  email: string;
  password: string;
  roleCodes: string[];
}

interface EditFormValues {
  username: string;
  name: string;
  email: string;
  isActive: boolean;
  password?: string;
}

export function AccountManagementPage() {
  const { message } = AntdApp.useApp();
  const { bi } = useT();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AdminAccountItem | null>(
    null
  );
  const [accessTarget, setAccessTarget] = useState<AdminAccountItem | null>(
    null
  );
  const [exporting, setExporting] = useState(false);

  const [createForm] = Form.useForm<CreateFormValues>();
  const [editForm] = Form.useForm<EditFormValues>();

  const canCreate = useHasPermission(PERMISSIONS.MEMBER_CREATE);
  const canUpdate = useHasPermission(PERMISSIONS.MEMBER_UPDATE);
  const canViewRoles = useHasPermission(PERMISSIONS.ROLE_VIEW);

  const accountsQuery = useAdminAccountsQuery({
    page,
    pageSize,
    search: search || undefined,
  });

  const createMutation = useCreateAccountMutation();
  const updateMutation = useUpdateAccountMutation();
  const revokeMutation = useRevokeAccountSessionsMutation();

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const all: AdminAccountItem[] = [];
      let p = 1;
      let totalPages = 1;
      do {
        const res = await apiClient.adminAccounts.list({
          page: p,
          pageSize: 100,
          search: search || undefined,
        });
        all.push(...res.data);
        totalPages = res.meta.totalPages;
        p += 1;
      } while (p <= totalPages && p <= 20);

      if (all.length === 0) {
        message.warning(bi("ไม่พบข้อมูลสำหรับส่งออก", "No accounts to export"));
        return;
      }
      exportAccountsToExcel(all);
      message.success(
        bi(`ส่งออกไฟล์ Excel เรียบร้อยแล้ว (${all.length} รายการ)`, `Exported ${all.length} accounts`)
      );
    } catch {
      message.error(bi("ส่งออกไฟล์ Excel ไม่สำเร็จ", "Failed to export Excel"));
    } finally {
      setExporting(false);
    }
  };

  const handleCreate = async (values: CreateFormValues) => {
    try {
      await createMutation.mutateAsync(values);
      message.success(
        bi(`สร้างบัญชี '${values.username}' เรียบร้อยแล้ว`, `Account '${values.username}' created`)
      );
      setCreateOpen(false);
      createForm.resetFields();
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : bi("สร้างบัญชีไม่สำเร็จ", "Failed to create account")
      );
    }
  };

  const openEditModal = (record: AdminAccountItem) => {
    setEditingAccount(record);
    editForm.setFieldsValue({
      username: record.displayUsername ?? record.username ?? "",
      name: record.name,
      email: record.email,
      isActive: record.isActive,
      password: "",
    });
  };

  const handleEdit = async (values: EditFormValues) => {
    if (!editingAccount) return;
    try {
      await updateMutation.mutateAsync({
        id: editingAccount.id,
        body: {
          username: values.username,
          name: values.name,
          email: values.email,
          isActive: values.isActive,
          ...(values.password ? { password: values.password } : {}),
        },
      });
      message.success(bi("อัปเดตบัญชีผู้ใช้เรียบร้อยแล้ว", "Account updated"));
      setEditingAccount(null);
      editForm.resetFields();
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : bi("อัปเดตบัญชีไม่สำเร็จ", "Failed to update account")
      );
    }
  };

  const handleRevokeSessions = async (record: AdminAccountItem) => {
    try {
      const res = await revokeMutation.mutateAsync(record.id);
      message.success(
        bi(
          `ยกเลิกเซสชันของ ${record.username} จำนวน ${res.data.revokedCount} เซสชันแล้ว`,
          `Revoked ${res.data.revokedCount} active session(s) for ${record.username}`
        )
      );
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : bi("ยกเลิกเซสชันไม่สำเร็จ", "Failed to revoke sessions")
      );
    }
  };

  const columns: ColumnsType<AdminAccountItem> = [
    {
      title: bi("ชื่อผู้ใช้", "Username"),
      dataIndex: "username",
      key: "username",
      render: (val: string | null) => <CodeTag>{val ?? "—"}</CodeTag>,
    },
    {
      title: bi("ชื่อ-นามสกุล", "Full Name"),
      dataIndex: "name",
      key: "name",
    },
    {
      title: bi("อีเมล", "Email"),
      dataIndex: "email",
      key: "email",
    },
    {
      title: bi("บทบาท", "Roles"),
      dataIndex: "roles",
      key: "roles",
      render: (roles: AdminAccountItem["roles"]) => (
        <Space wrap size={[4, 4]}>
          {roles.map((r) => (
            <Tag
              key={r.id}
              color={r.code === "SUPER_ADMIN" ? "purple" : "blue"}
            >
              {r.code}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: bi("สถานะ", "Status"),
      dataIndex: "isActive",
      key: "isActive",
      render: (isActive: boolean) => (
        <Tag color={isActive ? "green" : "default"}>
          {isActive ? bi("ใช้งานอยู่", "Active") : bi("ปิดใช้งาน", "Deactivated")}
        </Tag>
      ),
    },
    {
      title: bi("จัดการ", "Actions"),
      key: "actions",
      fixed: "right",
      render: (_, record) => (
        <Space wrap size="small">
          {canViewRoles && (
            <Button
              size="small"
              icon={<SafetyCertificateOutlined />}
              onClick={() => setAccessTarget(record)}
            >
              {bi("สิทธิ์", "Access")}
            </Button>
          )}
          {canUpdate && (
            <>
              <Button
                size="small"
                icon={<EditOutlined />}
                onClick={() => openEditModal(record)}
              >
                {bi("แก้ไข", "Edit")}
              </Button>
              <Popconfirm
                title={bi("บังคับออกจากระบบผู้ใช้นี้?", "Force logout this user?")}
                description={bi(
                  "เซสชันทั้งหมดของบัญชีนี้จะถูกยกเลิกทันที",
                  "All active sessions for this account will be revoked immediately."
                )}
                onConfirm={() => void handleRevokeSessions(record)}
              >
                <Button size="small" danger icon={<DisconnectOutlined />}>
                  {bi("ยกเลิกเซสชัน", "Revoke Sessions")}
                </Button>
              </Popconfirm>
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <PageHeader
        title={bi("บัญชีผู้ใช้เข้าสู่ระบบ", "Account Provisioning")}
        subtitle={bi(
          "จัดการบัญชีเข้าสู่ระบบ สถานะการใช้งาน และเซสชันของพนักงาน",
          "Manage company login accounts, status, and active sessions"
        )}
        extra={
          <Space>
            <Button
              icon={<DownloadOutlined />}
              loading={exporting}
              onClick={() => void handleExportExcel()}
            >
              {bi("ส่งออก Excel", "Export Excel")}
            </Button>
            {canCreate && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => setCreateOpen(true)}
              >
                {bi("สร้างบัญชีผู้ใช้", "Provision Account")}
              </Button>
            )}
          </Space>
        }
      />

      <DataTableCard<AdminAccountItem>
        rowKey="id"
        columns={columns}
        dataSource={accountsQuery.data?.data ?? []}
        loading={accountsQuery.isLoading}
        toolbar={
          <Input
            allowClear
            className="max-w-sm"
            prefix={<SearchOutlined className="text-slate-400" />}
            placeholder={bi(
              "ค้นหาชื่อผู้ใช้ ชื่อ หรืออีเมล...",
              "Search username, name, or email..."
            )}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        }
        pagination={{
          current: page,
          pageSize,
          total: accountsQuery.data?.meta.total ?? 0,
          onChange: (nextPage, nextSize) => {
            setPage(nextPage);
            if (nextSize !== pageSize) setPageSize(nextSize);
          },
        }}
      />

      <Modal
        title={bi("สร้างบัญชีผู้ใช้ใหม่", "Provision New Account")}
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => createForm.submit()}
        confirmLoading={createMutation.isPending}
        destroyOnHidden
      >
        <Form<CreateFormValues>
          form={createForm}
          layout="vertical"
          initialValues={{ roleCodes: ["STAFF"] }}
          onFinish={(values) => void handleCreate(values)}
        >
          <Form.Item
            label={bi("ชื่อผู้ใช้ (Username)", "Username")}
            name="username"
            rules={[
              { required: true, message: bi("กรุณากรอกชื่อผู้ใช้", "Username is required") },
              { min: 3, message: bi("อย่างน้อย 3 ตัวอักษร", "Minimum 3 characters") },
            ]}
          >
            <Input placeholder="e.g. somchai.k" />
          </Form.Item>
          <Form.Item
            label={bi("ชื่อ-นามสกุล", "Full Name")}
            name="name"
            rules={[{ required: true, message: bi("กรุณากรอกชื่อ-นามสกุล", "Full name is required") }]}
          >
            <Input placeholder="e.g. Somchai K." />
          </Form.Item>
          <Form.Item
            label={bi("อีเมลบริษัท", "Company Email")}
            name="email"
            rules={[
              { required: true, message: bi("กรุณากรอกอีเมล", "Email is required") },
              { type: "email", message: bi("รูปแบบอีเมลไม่ถูกต้อง", "Invalid email") },
            ]}
          >
            <Input placeholder="e.g. somchai@company.local" />
          </Form.Item>
          <Form.Item
            label={bi("รหัสผ่านเริ่มต้น", "Initial Password")}
            name="password"
            rules={[
              { required: true, message: bi("กรุณากรอกรหัสผ่าน", "Password is required") },
              { min: 8, message: bi("อย่างน้อย 8 ตัวอักษร", "Minimum 8 characters") },
            ]}
          >
            <Input.Password placeholder={bi("อย่างน้อย 8 ตัวอักษร", "At least 8 characters")} />
          </Form.Item>
          <Form.Item
            label={bi("บทบาท", "Roles")}
            name="roleCodes"
            rules={[{ required: true, message: bi("กรุณาเลือกอย่างน้อย 1 บทบาท", "Select at least one role") }]}
          >
            <Select
              mode="multiple"
              options={SYSTEM_ROLE_CODES.map((code) => ({
                label: code,
                value: code,
              }))}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={bi(
          `แก้ไขบัญชีผู้ใช้: ${editingAccount?.username ?? ""}`,
          `Edit Account: ${editingAccount?.username ?? ""}`
        )}
        open={Boolean(editingAccount)}
        onCancel={() => setEditingAccount(null)}
        onOk={() => editForm.submit()}
        confirmLoading={updateMutation.isPending}
        destroyOnHidden
      >
        <Form<EditFormValues>
          form={editForm}
          layout="vertical"
          onFinish={(values) => void handleEdit(values)}
        >
          <Form.Item
            label={bi("ชื่อผู้ใช้ (Username)", "Username")}
            name="username"
            rules={[{ required: true }, { min: 3 }]}
          >
            <Input />
          </Form.Item>
          <Form.Item label={bi("ชื่อ-นามสกุล", "Full Name")} name="name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item
            label={bi("อีเมล", "Email")}
            name="email"
            rules={[{ required: true }, { type: "email" }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            label={bi("รีเซ็ตรหัสผ่าน (ไม่บังคับ)", "Reset Password (optional)")}
            name="password"
            rules={[
              {
                validator: (_, val: string | undefined) =>
                  !val || val.length >= 8
                    ? Promise.resolve()
                    : Promise.reject(
                        new Error(bi("อย่างน้อย 8 ตัวอักษร", "Minimum 8 characters"))
                      ),
              },
            ]}
          >
            <Input.Password
              placeholder={bi(
                "เว้นว่างหากไม่ต้องการเปลี่ยนรหัสผ่าน",
                "Leave blank to keep current password"
              )}
            />
          </Form.Item>
          <Form.Item
            label={bi("เปิดใช้งานบัญชี", "Account Active")}
            name="isActive"
            valuePropName="checked"
            extra={bi(
              "หากปิดใช้งาน ระบบจะยกเลิกเซสชันที่เข้าสู่ระบบอยู่ทั้งหมดทันที",
              "Deactivating immediately revokes all active sessions."
            )}
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      <UserAccessDrawer
        userId={accessTarget?.id ?? null}
        displayName={accessTarget?.name}
        onClose={() => setAccessTarget(null)}
      />
    </div>
  );
}
