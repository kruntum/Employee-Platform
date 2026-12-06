import { CheckCircleOutlined, CloseCircleOutlined, SyncOutlined } from "@ant-design/icons";
import { Tag } from "antd";
import { useHealthQuery } from "../features/system/useHealthQuery";

export function HealthStatusBadge() {
  const { data, isLoading, isError } = useHealthQuery();

  if (isLoading) {
    return (
      <Tag icon={<SyncOutlined spin />} color="processing">
        Checking API...
      </Tag>
    );
  }

  if (isError || !data || data.status !== "ok") {
    return (
      <Tag icon={<CloseCircleOutlined />} color="error">
        API Degraded
      </Tag>
    );
  }

  return (
    <Tag icon={<CheckCircleOutlined />} color="success">
      API &amp; DB Connected
      {data.database.latencyMs !== undefined
        ? ` (${data.database.latencyMs}ms)`
        : ""}
    </Tag>
  );
}
