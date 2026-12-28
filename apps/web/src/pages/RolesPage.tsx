import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import type {
  DataScope,
  PermissionCatalogItem,
  RoleItem,
} from "@employee-platform/shared";
import { DATA_SCOPES, PERMISSIONS } from "@employee-platform/shared";
import {
  Alert,
  App as AntdApp,
  Button,
  Card,
  Checkbox,
  Drawer,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Tag,
  Typography,
  theme,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useMemo, useState } from "react";
import { CodeTag } from "../components/CodeTag";
import { DataTableCard } from "../components/DataTableCard";
import { PageHeader } from "../components/PageHeader";
import { useHasPermission } from "../features/auth/useAuth";
import {
  useCreateRoleMutation,
  useDeleteRoleMutation,
  usePermissionsQuery,
  useRolesQuery,
  useSetRolePermissionsMutation,
  useUpdateRoleMutation,
} from "../features/rbac/useRbac";
import { useT } from "../i18n";
import {
  getModuleLabel,
  getPermissionText,
  getRoleText,
  getScopeLabel,
} from "../i18n/rbac-labels";

interface RoleFormValues {
  code: string;
  name: string;
  description?: string;
}

export function RolesPage() {
  const { message } = AntdApp.useApp();
  const { lang, bi } = useT();
  const { token } = theme.useToken();
  const canManage = useHasPermission(PERMISSIONS.ROLE_MANAGE);

  const rolesQuery = useRolesQuery();
  const permsQuery = usePermissionsQuery();

  const createMutation = useCreateRoleMutation();
  const updateMutation = useUpdateRoleMutation();
  const deleteMutation = useDeleteRoleMutation();
  const setPermsMutation = useSetRolePermissionsMutation();

  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [roleForm] = Form.useForm<RoleFormValues>();

  const [matrixRole, setMatrixRole] = useState<RoleItem | null>(null);
  const [draftMap, setDraftMap] = useState<Map<string, DataScope>>(new Map());

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, PermissionCatalogItem[]>();
    for (const perm of permsQuery.data ?? []) {
      const list = groups.get(perm.module) ?? [];
      list.push(perm);
      groups.set(perm.module, list);
    }
    return Array.from(groups.entries());
  }, [permsQuery.data]);

  const openCreateRole = () => {
    setEditingRole(null);
    roleForm.resetFields();
    setRoleModalOpen(true);
  };

  const openEditRole = (role: RoleItem) => {
    setEditingRole(role);
    roleForm.setFieldsValue({
      code: role.code,
      name: role.name,
      description: role.description ?? "",
    });
    setRoleModalOpen(true);
  };

  const handleSaveRole = async (values: RoleFormValues) => {
    try {
      if (editingRole) {
        await updateMutation.mutateAsync({
          id: editingRole.id,
          body: {
            name: values.name,
            description: values.description?.trim() || null,
          },
        });
        message.success(bi("อัปเดตบทบาทเรียบร้อยแล้ว", "Role updated"));
      } else {
        await createMutation.mutateAsync({
          code: values.code,
          name: values.name,
          description: values.description?.trim() || null,
        });
        message.success(bi("สร้างบทบาทเรียบร้อยแล้ว", "Role created"));
      }
      setRoleModalOpen(false);
      roleForm.resetFields();
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : bi("บันทึกบทบาทไม่สำเร็จ", "Failed to save role")
      );
    }
  };

  const handleDeleteRole = async (role: RoleItem) => {
    try {
      await deleteMutation.mutateAsync(role.id);
      message.success(bi(`ลบบทบาท '${role.code}' แล้ว`, `Deleted role '${role.code}'`));
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : bi("ลบบทบาทไม่สำเร็จ", "Failed to delete role")
      );
    }
  };

  const openMatrix = (role: RoleItem) => {
    setMatrixRole(role);
    const next = new Map<string, DataScope>();
    for (const p of role.permissions) {
      next.set(p.key, p.scope);
    }
    setDraftMap(next);
  };

  const togglePermission = (perm: PermissionCatalogItem, checked: boolean) => {
    setDraftMap((prev) => {
      const next = new Map(prev);
      if (checked) {
        next.set(perm.key, perm.defaultScope);
      } else {
        next.delete(perm.key);
      }
      return next;
    });
  };

  const updatePermissionScope = (key: string, scope: DataScope) => {
    setDraftMap((prev) => {
      const next = new Map(prev);
      if (next.has(key)) {
        next.set(key, scope);
      }
      return next;
    });
  };

  const handleSaveMatrix = async () => {
    if (!matrixRole) return;
    try {
      const permissions = Array.from(draftMap.entries()).map(
        ([permissionKey, scope]) => ({ permissionKey, scope })
      );
      await setPermsMutation.mutateAsync({ id: matrixRole.id, permissions });
      message.success(
        bi(`อัปเดตสิทธิ์ของ ${matrixRole.code} แล้ว`, `Updated permissions for ${matrixRole.code}`)
      );
      setMatrixRole(null);
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : bi("อัปเดตสิทธิ์ไม่สำเร็จ", "Failed to update permissions")
      );
    }
  };

  const columns: ColumnsType<RoleItem> = [
    {
      title: bi("รหัส", "Code"),
      dataIndex: "code",
      key: "code",
      width: 150,
      render: (code: string) => (
        <Tag color={code === "SUPER_ADMIN" ? "purple" : "blue"}>{code}</Tag>
      ),
    },
    {
      title: bi("ชื่อบทบาท", "Role Name"),
      dataIndex: "name",
      key: "name",
      render: (_: string, record: RoleItem) => {
        const info = getRoleText(record.code, record.name, record.description, lang);
        return (
          <div>
            <div className="font-medium">{info.name}</div>
            {info.description && (
              <Typography.Text type="secondary" className="block text-xs">
                {info.description}
              </Typography.Text>
            )}
          </div>
        );
      },
    },
    {
      title: bi("ประเภท", "Type"),
      dataIndex: "isSystem",
      key: "isSystem",
      width: 110,
      render: (isSystem: boolean) => (
        <Tag color={isSystem ? "gold" : "default"}>
          {isSystem ? bi("ระบบ", "System") : bi("กำหนดเอง", "Custom")}
        </Tag>
      ),
    },
    {
      title: bi("จำนวนสิทธิ์", "Permissions"),
      dataIndex: "permissionCount",
      key: "permissionCount",
      width: 120,
      render: (cnt: number) => <Tag>{cnt}</Tag>,
    },
    {
      title: bi("ผู้ใช้", "Users"),
      dataIndex: "userCount",
      key: "userCount",
      width: 100,
      render: (cnt: number) => <Tag color="cyan">{cnt}</Tag>,
    },
    {
      title: bi("จัดการ", "Actions"),
      key: "actions",
      width: 280,
      fixed: "right",
      render: (_, record) => (
        <Space size="small">
          <Button
            size="small"
            icon={<SafetyCertificateOutlined />}
            onClick={() => openMatrix(record)}
          >
            {bi("สิทธิ์", "Permissions")}
          </Button>
          {canManage && (
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => openEditRole(record)}
            >
              {bi("แก้ไข", "Edit")}
            </Button>
          )}
          {canManage && !record.isSystem && (
            <Popconfirm
              title={bi("ยืนยันลบบทบาทนี้?", "Delete this custom role?")}
              description={
                record.userCount > 0
                  ? bi("กรุณาย้ายผู้ใช้ออกจากบทบาทนี้ก่อนลบ", "Reassign users before deleting.")
                  : bi("การลบไม่สามารถย้อนกลับได้", "This action cannot be undone.")
              }
              onConfirm={() => void handleDeleteRole(record)}
              okButtonProps={{ disabled: record.userCount > 0 }}
            >
              <Button
                size="small"
                danger
                icon={<DeleteOutlined />}
                disabled={record.userCount > 0}
              >
                {bi("ลบ", "Delete")}
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const isSuperAdminMatrix = matrixRole?.code === "SUPER_ADMIN";

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <PageHeader
        title={bi("บทบาทและตารางสิทธิ์ (Roles)", "Roles & Access Matrix")}
        subtitle={bi(
          "จัดการบทบาทและกำหนดสิทธิ์การใช้งานจากทะเบียนสิทธิ์ของระบบ",
          "Manage roles and assign permissions from the developer-defined registry"
        )}
        extra={
          canManage && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={openCreateRole}
            >
              {bi("สร้างบทบาทใหม่", "New Role")}
            </Button>
          )
        }
      />

      <DataTableCard<RoleItem>
        rowKey="id"
        columns={columns}
        dataSource={rolesQuery.data ?? []}
        loading={rolesQuery.isLoading}
        pagination={false}
      />

      <Modal
        title={
          editingRole
            ? bi(`แก้ไขบทบาท: ${editingRole.code}`, `Edit Role: ${editingRole.code}`)
            : bi("สร้างบทบาทใหม่", "Create Role")
        }
        open={roleModalOpen}
        onCancel={() => setRoleModalOpen(false)}
        onOk={() => roleForm.submit()}
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        destroyOnHidden
      >
        <Form<RoleFormValues>
          form={roleForm}
          layout="vertical"
          onFinish={(values) => void handleSaveRole(values)}
        >
          <Form.Item
            label={bi("รหัสบทบาท", "Role Code")}
            name="code"
            rules={[
              { required: true, message: bi("กรุณากรอกรหัสบทบาท", "Role code is required") },
              { min: 2, message: bi("อย่างน้อย 2 ตัวอักษร", "Minimum 2 characters") },
            ]}
          >
            <Input
              placeholder="e.g. HR_COORDINATOR"
              disabled={Boolean(editingRole)}
            />
          </Form.Item>
          <Form.Item
            label={bi("ชื่อบทบาท", "Role Name")}
            name="name"
            rules={[{ required: true, message: bi("กรุณากรอกชื่อบทบาท", "Role name is required") }]}
          >
            <Input placeholder="e.g. HR Coordinator" />
          </Form.Item>
          <Form.Item label={bi("รายละเอียด", "Description")} name="description">
            <Input.TextArea
              rows={3}
              placeholder={bi("คำอธิบายบทบาท (ไม่บังคับ)", "Optional role description")}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title={bi(
          `กำหนดสิทธิ์สำหรับ ${matrixRole?.code ?? ""}`,
          `Permissions for ${matrixRole?.code ?? ""}`
        )}
        open={Boolean(matrixRole)}
        onClose={() => setMatrixRole(null)}
        size="large"
        destroyOnHidden
        extra={
          canManage && !isSuperAdminMatrix ? (
            <Button
              type="primary"
              onClick={() => void handleSaveMatrix()}
              loading={setPermsMutation.isPending}
            >
              {bi("บันทึกสิทธิ์", "Save Permissions")}
            </Button>
          ) : null
        }
      >
        <div className="space-y-5">
          {matrixRole && (() => {
            const roleInfo = getRoleText(
              matrixRole.code,
              matrixRole.name,
              matrixRole.description,
              lang
            );
            return roleInfo.description ? (
              <Alert
                type={isSuperAdminMatrix ? "info" : "success"}
                showIcon
                title={roleInfo.name}
                description={roleInfo.description}
              />
            ) : null;
          })()}

          {isSuperAdminMatrix && (
            <Alert
              type="info"
              showIcon
              title={bi(
                "SUPER_ADMIN มีสิทธิ์เต็มทุกระบบและไม่สามารถจำกัดสิทธิ์ได้",
                "SUPER_ADMIN retains full system permissions and cannot be restricted."
              )}
            />
          )}

          {groupedPermissions.map(([moduleName, perms]) => (
            <Card
              key={moduleName}
              size="small"
              title={
                <Typography.Text strong className="text-xs">
                  {bi("โมดูล:", "Module:")} {getModuleLabel(moduleName, lang)}
                </Typography.Text>
              }
            >
              <div className="space-y-3">
                {perms.map((perm, idx) => {
                  const checked = draftMap.has(perm.key);
                  const currentScope =
                    draftMap.get(perm.key) ?? perm.defaultScope;
                  const permText = getPermissionText(
                    perm.key,
                    perm.name,
                    perm.description,
                    lang
                  );
                  return (
                    <div
                      key={perm.id}
                      className="flex flex-wrap items-center justify-between gap-2 pb-2 last:pb-0"
                      style={
                        idx < perms.length - 1
                          ? { borderBottom: `1px solid ${token.colorBorderSecondary}` }
                          : undefined
                      }
                    >
                      <Checkbox
                        checked={checked}
                        disabled={!canManage || isSuperAdminMatrix}
                        onChange={(e) =>
                          togglePermission(perm, e.target.checked)
                        }
                      >
                        <div>
                          <div className="font-medium">
                            {permText.name} <CodeTag>{perm.key}</CodeTag>
                          </div>
                          {permText.description && (
                            <Typography.Text type="secondary" className="block text-xs">
                              {permText.description}
                            </Typography.Text>
                          )}
                        </div>
                      </Checkbox>

                      <Select<DataScope>
                        size="small"
                        className="w-40"
                        disabled={!canManage || isSuperAdminMatrix || !checked}
                        value={currentScope}
                        onChange={(val) =>
                          updatePermissionScope(perm.key, val)
                        }
                        options={DATA_SCOPES.map((s) => ({
                          label: `${bi("ขอบเขต", "Scope")}: ${getScopeLabel(s, lang)}`,
                          value: s,
                        }))}
                      />
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      </Drawer>
    </div>
  );
}
