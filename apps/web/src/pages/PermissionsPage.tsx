import { SearchOutlined } from "@ant-design/icons";
import type { DataScope, PermissionCatalogItem } from "@employee-platform/shared";
import { Input, Select, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useMemo, useState } from "react";
import { CodeTag } from "../components/CodeTag";
import { DataTableCard } from "../components/DataTableCard";
import { PageHeader } from "../components/PageHeader";
import { usePermissionsQuery } from "../features/rbac/useRbac";
import { useT } from "../i18n";
import {
  getModuleLabel,
  getPermissionText,
  getScopeLabel,
} from "../i18n/rbac-labels";

const SCOPE_COLORS: Record<DataScope, string> = {
  own: "cyan",
  department: "orange",
  all: "blue",
};

export function PermissionsPage() {
  const { lang, bi } = useT();
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState<string | undefined>();
  const query = usePermissionsQuery();

  const modules = useMemo(() => {
    const set = new Set((query.data ?? []).map((p) => p.module));
    return Array.from(set).sort();
  }, [query.data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (query.data ?? []).filter((p) => {
      if (moduleFilter && p.module !== moduleFilter) return false;
      if (!q) return true;
      return (
        p.key.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        (p.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [query.data, search, moduleFilter]);

  const columns: ColumnsType<PermissionCatalogItem> = [
    {
      title: bi("โมดูล", "Module"),
      dataIndex: "module",
      key: "module",
      width: 210,
      render: (mod: string) => <Tag>{getModuleLabel(mod, lang)}</Tag>,
    },
    {
      title: bi("รหัสสิทธิ์ (Permission Key)", "Permission Key"),
      dataIndex: "key",
      key: "key",
      width: 220,
      render: (key: string) => <CodeTag>{key}</CodeTag>,
    },
    {
      title: bi("ชื่อสิทธิ์", "Name"),
      dataIndex: "name",
      key: "name",
      width: 230,
      render: (_, r) => getPermissionText(r.key, r.name, r.description, lang).name,
    },
    {
      title: bi("คำอธิบาย", "Description"),
      dataIndex: "description",
      key: "description",
      width: 340,
      ellipsis: { showTitle: true },
      render: (_, r) =>
        getPermissionText(r.key, r.name, r.description, lang).description,
    },
    {
      title: bi("ขอบเขตเริ่มต้น", "Default Scope"),
      dataIndex: "defaultScope",
      key: "defaultScope",
      width: 130,
      render: (scope: DataScope) => (
        <Tag color={SCOPE_COLORS[scope]}>{getScopeLabel(scope, lang)}</Tag>
      ),
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <PageHeader
        title={bi("ทะเบียนสิทธิ์การใช้งาน (Permissions)", "Permission Registry")}
        subtitle={bi(
          "สิทธิ์มาตรฐานที่กำหนดโดยระบบ (อ่านอย่างเดียว) ใช้กำหนดให้บทบาทหรือผู้ใช้รายบุคคล",
          "System-defined permissions (read-only). Assign these permissions to roles or individual users."
        )}
      />

      <DataTableCard<PermissionCatalogItem>
        rowKey="id"
        columns={columns}
        dataSource={filtered}
        loading={query.isLoading}
        toolbar={
          <>
            <Input
              allowClear
              className="max-w-xs"
              prefix={<SearchOutlined className="text-slate-400" />}
              placeholder={bi("ค้นหารหัสหรือชื่อสิทธิ์...", "Search permission key or name...")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Select
              allowClear
              placeholder={bi("กรองตามโมดูล", "Filter by module")}
              className="w-44"
              value={moduleFilter}
              onChange={setModuleFilter}
              options={modules.map((m) => ({
                label: getModuleLabel(m, lang),
                value: m,
              }))}
            />
          </>
        }
        pagination={{
          pageSize: 25,
          pageSizeOptions: [10, 25, 50],
        }}
      />
    </div>
  );
}
