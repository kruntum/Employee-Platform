import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  SyncOutlined,
} from "@ant-design/icons";
import { Tag } from "antd";
import { useHealthQuery } from "../features/system/useHealthQuery";
import { useT } from "../i18n";

export function HealthStatusBadge() {
  const { data, isLoading, isError } = useHealthQuery();
  const { t } = useT();

  if (isLoading) {
    return (
      <Tag icon={<SyncOutlined spin />} color="processing">
        {t("common.health.checking")}
      </Tag>
    );
  }

  if (isError || !data || data.status !== "ok") {
    return (
      <Tag icon={<CloseCircleOutlined />} color="error">
        {t("common.health.offline")}
      </Tag>
    );
  }

  return (
    <Tag icon={<CheckCircleOutlined />} color="success">
      {t("common.health.online")}
      {data.database.latencyMs !== undefined
        ? ` (${data.database.latencyMs}ms)`
        : ""}
    </Tag>
  );
}
