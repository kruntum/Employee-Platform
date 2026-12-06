import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import type { DataScope, PermissionEffect } from "@employee-platform/shared";
import { DATA_SCOPES, PERMISSIONS } from "@employee-platform/shared";
import {
  App as AntdApp,
  Button,
  Divider,
  Drawer,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
} from "antd";
import { useEffect, useState } from "react";
import { CodeTag } from "./CodeTag";
import { useHasPermission } from "../features/auth/useAuth";
import {
  usePermissionsQuery,
  useRolesQuery,
  useSetUserPermissionsMutation,
  useSetUserRolesMutation,
  useUserAccessQuery,
} from "../features/rbac/useRbac";

interface UserAccessDrawerProps {
  userId: string | null;
  displayName?: string;
  onClose: () => void;
}

interface DraftOverride {
  permissionKey: string;
  effect: PermissionEffect;
  scope: DataScope;
}

export function UserAccessDrawer({
  userId,
  displayName,
  onClose,
}: UserAccessDrawerProps) {
  const { message } = AntdApp.useApp();
  const canManage = useHasPermission(PERMISSIONS.ROLE_MANAGE);

  const accessQuery = useUserAccessQuery(userId);
  const rolesQuery = useRolesQuery();
  const permsQuery = usePermissionsQuery();

  const setRolesMutation = useSetUserRolesMutation();
  const setPermsMutation = useSetUserPermissionsMutation();

  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [overrides, setOverrides] = useState<DraftOverride[]>([]);
  const [newPermKey, setNewPermKey] = useState<string | undefined>();
  const [newEffect, setNewEffect] = useState<PermissionEffect>("ALLOW");
  const [newScope, setNewScope] = useState<DataScope>("all");

  useEffect(() => {
    if (accessQuery.data) {
      setSelectedRoleIds(accessQuery.data.roles.map((r) => r.id));
      setOverrides(
        accessQuery.data.overrides.map((o) => ({
          permissionKey: o.key,
          effect: o.effect,
          scope: o.scope,
        }))
      );
    }
  }, [accessQuery.data]);

  const handleSaveRoles = async () => {
    if (!userId) return;
    try {
      await setRolesMutation.mutateAsync({ userId, roleIds: selectedRoleIds });
      message.success("User roles updated");
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to update user roles"
      );
    }
  };

  const handleAddOverride = () => {
    if (!newPermKey) return;
    setOverrides((prev) => [
      ...prev.filter((o) => o.permissionKey !== newPermKey),
      { permissionKey: newPermKey, effect: newEffect, scope: newScope },
    ]);
    setNewPermKey(undefined);
  };

  const handleRemoveOverride = (key: string) => {
    setOverrides((prev) => prev.filter((o) => o.permissionKey !== key));
  };

  const handleSaveOverrides = async () => {
    if (!userId) return;
    try {
      await setPermsMutation.mutateAsync({ userId, overrides });
      message.success("User permission overrides saved");
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : "Failed to save permission overrides"
      );
    }
  };

  return (
    <Drawer
      title={`Access Control: ${displayName ?? accessQuery.data?.name ?? ""}`}
      open={Boolean(userId)}
      onClose={onClose}
      size="large"
      destroyOnHidden
    >
      {accessQuery.isLoading ? (
        <div className="flex justify-center py-12">
          <Spin />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Assigned Roles */}
          <div className="space-y-3">
            <Typography.Title level={5} className="!mb-0">
              Assigned Roles
            </Typography.Title>
            <Select
              mode="multiple"
              className="w-full"
              disabled={!canManage}
              placeholder="Select roles"
              value={selectedRoleIds}
              onChange={setSelectedRoleIds}
              loading={rolesQuery.isLoading}
              options={(rolesQuery.data ?? []).map((r) => ({
                label: `${r.code} — ${r.name}`,
                value: r.id,
              }))}
            />
            {canManage && (
              <Button
                type="primary"
                onClick={() => void handleSaveRoles()}
                loading={setRolesMutation.isPending}
                disabled={selectedRoleIds.length === 0}
              >
                Save Roles
              </Button>
            )}
          </div>

          <Divider />

          {/* Per-User Permission Overrides */}
          <div className="space-y-3">
            <div>
              <Typography.Title level={5} className="!mb-0">
                Per-User Permission Overrides
              </Typography.Title>
              <Typography.Text type="secondary" className="text-xs">
                Grant extra permissions (ALLOW) or explicitly block role
                permissions (DENY) for this user.
              </Typography.Text>
            </div>

            {canManage && (
              <div className="flex flex-wrap gap-2">
                <Select
                  showSearch
                  className="min-w-52 flex-1"
                  placeholder="Select permission from registry"
                  value={newPermKey}
                  onChange={setNewPermKey}
                  options={(permsQuery.data ?? []).map((p) => ({
                    label: `${p.key} (${p.name})`,
                    value: p.key,
                  }))}
                />
                <Select<PermissionEffect>
                  className="w-28"
                  value={newEffect}
                  onChange={setNewEffect}
                  options={[
                    { label: "ALLOW", value: "ALLOW" },
                    { label: "DENY", value: "DENY" },
                  ]}
                />
                <Select<DataScope>
                  className="w-32"
                  value={newScope}
                  onChange={setNewScope}
                  options={DATA_SCOPES.map((s) => ({ label: s, value: s }))}
                />
                <Button
                  icon={<PlusOutlined />}
                  onClick={handleAddOverride}
                  disabled={!newPermKey}
                >
                  Add
                </Button>
              </div>
            )}

            <div className="space-y-2">
              {overrides.length === 0 ? (
                <Typography.Text type="secondary" className="text-sm">
                  No per-user overrides configured.
                </Typography.Text>
              ) : (
                overrides.map((ov) => (
                  <div
                    key={ov.permissionKey}
                    className="flex items-center justify-between rounded border border-slate-200 px-3 py-2"
                  >
                    <Space wrap>
                      <Tag color={ov.effect === "ALLOW" ? "green" : "red"}>
                        {ov.effect}
                      </Tag>
                      <CodeTag>{ov.permissionKey}</CodeTag>
                      <Tag>{ov.scope}</Tag>
                    </Space>
                    {canManage && (
                      <Button
                        size="small"
                        type="text"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => handleRemoveOverride(ov.permissionKey)}
                      />
                    )}
                  </div>
                ))
              )}
            </div>

            {canManage && (
              <Button
                type="primary"
                onClick={() => void handleSaveOverrides()}
                loading={setPermsMutation.isPending}
              >
                Save Overrides
              </Button>
            )}
          </div>

          <Divider />

          {/* Effective Permissions */}
          <div className="space-y-2">
            <Typography.Title level={5} className="!mb-0">
              Effective Permissions (
              {accessQuery.data?.effectivePermissions.length ?? 0})
            </Typography.Title>
            <div className="flex flex-wrap gap-1.5">
              {(accessQuery.data?.effectivePermissions ?? []).map((key) => (
                <Tag key={key} color="blue">
                  {key}
                </Tag>
              ))}
            </div>
          </div>
        </div>
      )}
    </Drawer>
  );
}
