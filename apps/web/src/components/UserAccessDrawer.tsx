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
  theme,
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
import { useT } from "../i18n";
import {
  getPermissionText,
  getRoleText,
  getScopeLabel,
} from "../i18n/rbac-labels";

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
  const { lang, bi } = useT();
  const { token } = theme.useToken();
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
      message.success(bi("อัปเดตบทบาทผู้ใช้แล้ว", "User roles updated"));
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : bi("อัปเดตบทบาทไม่สำเร็จ", "Failed to update user roles")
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
      message.success(bi("บันทึกสิทธิ์เฉพาะบุคคลแล้ว", "User permission overrides saved"));
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : bi("บันทึกสิทธิ์เฉพาะบุคคลไม่สำเร็จ", "Failed to save permission overrides")
      );
    }
  };

  return (
    <Drawer
      title={bi(
        `จัดการสิทธิ์ผู้ใช้: ${displayName ?? accessQuery.data?.name ?? ""}`,
        `Access Control: ${displayName ?? accessQuery.data?.name ?? ""}`
      )}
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
              {bi("บทบาทที่ได้รับ", "Assigned Roles")}
            </Typography.Title>
            <Select
              mode="multiple"
              className="w-full"
              disabled={!canManage}
              placeholder={bi("เลือกบทบาท", "Select roles")}
              value={selectedRoleIds}
              onChange={setSelectedRoleIds}
              loading={rolesQuery.isLoading}
              options={(rolesQuery.data ?? []).map((r) => {
                const roleInfo = getRoleText(r.code, r.name, r.description, lang);
                return {
                  label: `${r.code} — ${roleInfo.name}`,
                  value: r.id,
                };
              })}
            />
            {canManage && (
              <Button
                type="primary"
                onClick={() => void handleSaveRoles()}
                loading={setRolesMutation.isPending}
                disabled={selectedRoleIds.length === 0}
              >
                {bi("บันทึกบทบาท", "Save Roles")}
              </Button>
            )}
          </div>

          <Divider />

          {/* Per-User Permission Overrides */}
          <div className="space-y-3">
            <div>
              <Typography.Title level={5} className="!mb-0">
                {bi("กำหนดสิทธิ์เฉพาะบุคคล (Overrides)", "Per-User Permission Overrides")}
              </Typography.Title>
              <Typography.Text type="secondary" className="text-xs">
                {bi(
                  "ให้สิทธิ์เพิ่ม (ALLOW) หรือระงับสิทธิ์จากบทบาท (DENY) เฉพาะผู้ใช้นี้",
                  "Grant extra permissions (ALLOW) or explicitly block role permissions (DENY) for this user."
                )}
              </Typography.Text>
            </div>

            {canManage && (
              <div className="flex flex-wrap gap-2">
                <Select
                  showSearch
                  className="min-w-52 flex-1"
                  placeholder={bi("เลือกสิทธิ์จากทะเบียน", "Select permission from registry")}
                  value={newPermKey}
                  onChange={setNewPermKey}
                  options={(permsQuery.data ?? []).map((p) => {
                    const text = getPermissionText(p.key, p.name, p.description, lang);
                    return {
                      label: `${p.key} (${text.name})`,
                      value: p.key,
                    };
                  })}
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
                  className="w-40"
                  value={newScope}
                  onChange={setNewScope}
                  options={DATA_SCOPES.map((s) => ({
                    label: `${bi("ขอบเขต", "Scope")}: ${getScopeLabel(s, lang)}`,
                    value: s,
                  }))}
                />
                <Button
                  icon={<PlusOutlined />}
                  onClick={handleAddOverride}
                  disabled={!newPermKey}
                >
                  {bi("เพิ่ม", "Add")}
                </Button>
              </div>
            )}

            <div className="space-y-2">
              {overrides.length === 0 ? (
                <Typography.Text type="secondary" className="text-sm">
                  {bi("ยังไม่มีการกำหนดสิทธิ์เฉพาะบุคคล", "No per-user overrides configured.")}
                </Typography.Text>
              ) : (
                overrides.map((ov) => {
                  const permMeta = (permsQuery.data ?? []).find(
                    (p) => p.key === ov.permissionKey
                  );
                  const permText = getPermissionText(
                    ov.permissionKey,
                    permMeta?.name ?? ov.permissionKey,
                    permMeta?.description ?? null,
                    lang
                  );
                  return (
                  <div
                    key={ov.permissionKey}
                    className="flex items-center justify-between rounded px-3 py-2"
                    style={{ border: `1px solid ${token.colorBorderSecondary}` }}
                  >
                    <Space wrap>
                      <Tag color={ov.effect === "ALLOW" ? "green" : "red"}>
                        {ov.effect}
                      </Tag>
                      <span className="text-sm font-medium">{permText.name}</span>
                      <CodeTag>{ov.permissionKey}</CodeTag>
                      <Tag>{getScopeLabel(ov.scope, lang)}</Tag>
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
                  );
                })
              )}
            </div>

            {canManage && (
              <Button
                type="primary"
                onClick={() => void handleSaveOverrides()}
                loading={setPermsMutation.isPending}
              >
                {bi("บันทึกสิทธิ์เฉพาะบุคคล", "Save Overrides")}
              </Button>
            )}
          </div>

          <Divider />

          {/* Effective Permissions */}
          <div className="space-y-2">
            <Typography.Title level={5} className="!mb-0">
              {bi("สิทธิ์ที่มีผลบังคับใช้", "Effective Permissions")} (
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
