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

interface RoleFormValues {
  code: string;
  name: string;
  description?: string;
}

export function RolesPage() {
  const { message } = AntdApp.useApp();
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
        message.success("Role updated");
      } else {
        await createMutation.mutateAsync({
          code: values.code,
          name: values.name,
          description: values.description?.trim() || null,
        });
        message.success("Role created");
      }
      setRoleModalOpen(false);
      roleForm.resetFields();
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to save role"
      );
    }
  };

  const handleDeleteRole = async (role: RoleItem) => {
    try {
      await deleteMutation.mutateAsync(role.id);
      message.success(`Deleted role '${role.code}'`);
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to delete role"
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
      message.success(`Updated permissions for ${matrixRole.code}`);
      setMatrixRole(null);
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to update permissions"
      );
    }
  };

  const columns: ColumnsType<RoleItem> = [
    {
      title: "Code",
      dataIndex: "code",
      key: "code",
      width: 150,
      render: (code: string) => (
        <Tag color={code === "SUPER_ADMIN" ? "purple" : "blue"}>{code}</Tag>
      ),
    },
    {
      title: "Role Name",
      dataIndex: "name",
      key: "name",
    },
    {
      title: "Type",
      dataIndex: "isSystem",
      key: "isSystem",
      width: 110,
      render: (isSystem: boolean) => (
        <Tag color={isSystem ? "gold" : "default"}>
          {isSystem ? "System" : "Custom"}
        </Tag>
      ),
    },
    {
      title: "Permissions",
      dataIndex: "permissionCount",
      key: "permissionCount",
      width: 120,
      render: (cnt: number) => <Tag>{cnt}</Tag>,
    },
    {
      title: "Users",
      dataIndex: "userCount",
      key: "userCount",
      width: 100,
      render: (cnt: number) => <Tag color="cyan">{cnt}</Tag>,
    },
    {
      title: "Actions",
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
            Permissions
          </Button>
          {canManage && (
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => openEditRole(record)}
            >
              Edit
            </Button>
          )}
          {canManage && !record.isSystem && (
            <Popconfirm
              title="Delete this custom role?"
              description={
                record.userCount > 0
                  ? "Reassign users before deleting."
                  : "This action cannot be undone."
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
                Delete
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
        title="Roles & Access Matrix"
        subtitle="Manage roles and assign permissions from the developer-defined registry"
        extra={
          canManage && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={openCreateRole}
            >
              New Role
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
        title={editingRole ? `Edit Role: ${editingRole.code}` : "Create Role"}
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
            label="Role Code"
            name="code"
            rules={[
              { required: true, message: "Role code is required" },
              { min: 2, message: "Minimum 2 characters" },
            ]}
          >
            <Input
              placeholder="e.g. HR_COORDINATOR"
              disabled={Boolean(editingRole)}
            />
          </Form.Item>
          <Form.Item
            label="Role Name"
            name="name"
            rules={[{ required: true, message: "Role name is required" }]}
          >
            <Input placeholder="e.g. HR Coordinator" />
          </Form.Item>
          <Form.Item label="Description" name="description">
            <Input.TextArea rows={3} placeholder="Optional role description" />
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title={`Permissions for ${matrixRole?.code ?? ""}`}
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
              Save Permissions
            </Button>
          ) : null
        }
      >
        <div className="space-y-5">
          {isSuperAdminMatrix && (
            <Alert
              type="info"
              showIcon
              title="SUPER_ADMIN retains full system permissions and cannot be restricted."
            />
          )}

          {groupedPermissions.map(([moduleName, perms]) => (
            <Card
              key={moduleName}
              size="small"
              title={
                <span className="uppercase tracking-wide text-xs font-semibold text-slate-600">
                  Module: {moduleName}
                </span>
              }
            >
              <div className="space-y-3">
                {perms.map((perm) => {
                  const checked = draftMap.has(perm.key);
                  const currentScope =
                    draftMap.get(perm.key) ?? perm.defaultScope;
                  return (
                    <div
                      key={perm.id}
                      className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 last:border-b-0 last:pb-0"
                    >
                      <Checkbox
                        checked={checked}
                        disabled={!canManage || isSuperAdminMatrix}
                        onChange={(e) =>
                          togglePermission(perm, e.target.checked)
                        }
                      >
                        <div>
                          <div className="font-medium text-slate-800">
                            {perm.name} <CodeTag>{perm.key}</CodeTag>
                          </div>
                          {perm.description && (
                            <div className="text-xs text-slate-500">
                              {perm.description}
                            </div>
                          )}
                        </div>
                      </Checkbox>

                      <Select<DataScope>
                        size="small"
                        className="w-32"
                        disabled={!canManage || isSuperAdminMatrix || !checked}
                        value={currentScope}
                        onChange={(val) =>
                          updatePermissionScope(perm.key, val)
                        }
                        options={DATA_SCOPES.map((s) => ({
                          label: `scope: ${s}`,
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
