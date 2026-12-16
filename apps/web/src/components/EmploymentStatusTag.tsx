import type { EmploymentStatus } from "@employee-platform/shared";
import { Tag } from "antd";
import { useT } from "../i18n";

const STATUS_META: Record<
  EmploymentStatus,
  { th: string; en: string; color: string }
> = {
  ACTIVE: { th: "ปฏิบัติงาน", en: "Active", color: "green" },
  PROBATION: { th: "ทดลองงาน", en: "Probation", color: "cyan" },
  ON_LEAVE: { th: "ลาพักงาน", en: "On Leave", color: "orange" },
  RESIGNED: { th: "ลาออก", en: "Resigned", color: "default" },
  TERMINATED: { th: "เลิกจ้าง", en: "Terminated", color: "red" },
};

export function EmploymentStatusTag({ status }: { status: EmploymentStatus }) {
  const { bi } = useT();
  const meta = STATUS_META[status];
  return (
    <Tag color={meta.color} className="!m-0">
      {bi(meta.th, meta.en)}
    </Tag>
  );
}
