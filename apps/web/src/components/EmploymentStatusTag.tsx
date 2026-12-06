import type { EmploymentStatus } from "@employee-platform/shared";
import { Tag } from "antd";

const STATUS_META: Record<EmploymentStatus, { label: string; color: string }> =
  {
    ACTIVE: { label: "Active", color: "green" },
    PROBATION: { label: "Probation", color: "cyan" },
    ON_LEAVE: { label: "On Leave", color: "orange" },
    RESIGNED: { label: "Resigned", color: "default" },
    TERMINATED: { label: "Terminated", color: "red" },
  };

export function EmploymentStatusTag({ status }: { status: EmploymentStatus }) {
  const meta = STATUS_META[status];
  return (
    <Tag color={meta.color} className="!m-0">
      {meta.label}
    </Tag>
  );
}
