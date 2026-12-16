import { EyeOutlined, SearchOutlined } from "@ant-design/icons";
import type { AuditLogItem } from "@employee-platform/shared";
import {
  Button,
  DatePicker,
  Input,
  Modal,
  Select,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import type { Dayjs } from "dayjs";
import { useState } from "react";
import { CodeTag } from "../components/CodeTag";
import { DataTableCard } from "../components/DataTableCard";
import { PageHeader } from "../components/PageHeader";
import { useAuditLogsQuery } from "../features/system/useSystemCore";
import { useT } from "../i18n";

const RESOURCE_OPTIONS = [
  "user",
  "employee_profile",
  "department",
  "position",
  "role",
  "notification",
  "system_settings",
];

export function AuditLogsPage() {
  const { bi } = useT();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [resourceType, setResourceType] = useState<string | undefined>();
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(
    null
  );
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const query = useAuditLogsQuery({
    page,
    pageSize,
    search: search || undefined,
    resourceType,
    from: dateRange?.[0] ? dateRange[0].format("YYYY-MM-DD") : undefined,
    to: dateRange?.[1] ? dateRange[1].format("YYYY-MM-DD") : undefined,
  });

  const columns: ColumnsType<AuditLogItem> = [
    {
      title: bi("วัน-เวลา", "Timestamp"),
      dataIndex: "createdAt",
      key: "createdAt",
      width: 185,
      render: (val: string) => new Date(val).toLocaleString(),
    },
    {
      title: bi("ผู้ดำเนินการ", "Actor"),
      key: "actor",
      width: 150,
      render: (_, r) =>
        r.actor ? (
          <CodeTag>@{r.actor.username ?? r.actor.name}</CodeTag>
        ) : (
          <Tag>system</Tag>
        ),
    },
    {
      title: bi("การกระทำ", "Action"),
      dataIndex: "action",
      key: "action",
      width: 210,
      render: (action: string) => <Tag color="blue">{action}</Tag>,
    },
    {
      title: bi("ทรัพยากร", "Resource"),
      dataIndex: "resourceType",
      key: "resourceType",
      width: 145,
      render: (res: string) => <Tag>{res}</Tag>,
    },
    {
      title: bi("สรุปรายการ", "Summary"),
      dataIndex: "summary",
      key: "summary",
      width: 360,
      ellipsis: { showTitle: true },
    },
    {
      title: bi("รายละเอียด", "Details"),
      key: "details",
      width: 96,
      fixed: "right",
      render: (_, record) => (
        <Button
          size="small"
          icon={<EyeOutlined />}
          onClick={() => setSelectedLog(record)}
        >
          {bi("ดู", "View")}
        </Button>
      ),
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <PageHeader
        title={bi("ประวัติการใช้งานระบบ (Audit Logs)", "Audit Logs")}
        subtitle={bi(
          "บันทึกกิจกรรมการจัดการและความปลอดภัยของทุกโมดูลในระบบ",
          "Security and administrative activity trail across all modules"
        )}
      />

      <DataTableCard<AuditLogItem>
        rowKey="id"
        columns={columns}
        dataSource={query.data?.data ?? []}
        loading={query.isLoading}
        toolbar={
          <>
            <Input
              allowClear
              className="max-w-xs"
              prefix={<SearchOutlined className="text-slate-400" />}
              placeholder={bi(
                "ค้นหาการกระทำ สรุป ผู้ดำเนินการ...",
                "Search action, summary, actor..."
              )}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <Select
              allowClear
              placeholder={bi("ประเภททรัพยากร", "Resource type")}
              className="w-44"
              value={resourceType}
              onChange={(val) => {
                setResourceType(val);
                setPage(1);
              }}
              options={RESOURCE_OPTIONS.map((r) => ({ label: r, value: r }))}
            />
            <DatePicker.RangePicker
              format="YYYY-MM-DD"
              allowEmpty={[true, true]}
              value={dateRange}
              onChange={(values) => {
                setDateRange(values);
                setPage(1);
              }}
            />
          </>
        }
        pagination={{
          current: page,
          pageSize,
          total: query.data?.meta.total ?? 0,
          onChange: (next, nextSize) => {
            setPage(next);
            if (nextSize !== pageSize) setPageSize(nextSize);
          },
        }}
      />

      <Modal
        title={bi(
          `เหตุการณ์ระบบ: ${selectedLog?.action ?? ""}`,
          `Audit Event: ${selectedLog?.action ?? ""}`
        )}
        open={Boolean(selectedLog)}
        onCancel={() => setSelectedLog(null)}
        footer={null}
        width={640}
      >
        {selectedLog && (
          <div className="space-y-3 text-sm">
            <div>
              <strong>{bi("วัน-เวลา:", "Timestamp:")}</strong>{" "}
              {new Date(selectedLog.createdAt).toLocaleString()}
            </div>
            <div>
              <strong>{bi("ผู้ดำเนินการ:", "Actor:")}</strong>{" "}
              {selectedLog.actor
                ? `${selectedLog.actor.name} (@${selectedLog.actor.username ?? "—"})`
                : "System"}
            </div>
            <div>
              <strong>{bi("ทรัพยากร:", "Resource:")}</strong> {selectedLog.resourceType}{" "}
              {selectedLog.resourceId ? `(${selectedLog.resourceId})` : ""}
            </div>
            <div>
              <strong>IP Address:</strong> {selectedLog.ipAddress ?? "—"}
            </div>
            <div>
              <strong>{bi("สรุป:", "Summary:")}</strong> {selectedLog.summary}
            </div>
            <div>
              <strong>Metadata:</strong>
              <pre className="mt-1 max-h-64 overflow-auto rounded bg-slate-900 p-3 text-xs text-slate-100">
                {JSON.stringify(selectedLog.metadata ?? {}, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
