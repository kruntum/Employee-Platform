import { BellOutlined, CheckOutlined } from "@ant-design/icons";
import type { NotificationItem } from "@employee-platform/shared";
import { Badge, Button, Empty, Popover, Space, Tag, Typography } from "antd";
import { useState } from "react";
import { useNavigate } from "react-router";
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsQuery,
} from "../features/system/useSystemCore";

const TYPE_COLORS: Record<string, string> = {
  announcement: "blue",
  warning: "orange",
  info: "cyan",
};

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const query = useNotificationsQuery(15);
  const markReadMutation = useMarkNotificationReadMutation();
  const markAllMutation = useMarkAllNotificationsReadMutation();

  const items = query.data?.items ?? [];
  const unreadCount = query.data?.unreadCount ?? 0;

  const handleClickItem = async (item: NotificationItem) => {
    if (!item.isRead) {
      await markReadMutation.mutateAsync(item.id);
    }
    if (item.link && item.link.startsWith("/")) {
      setOpen(false);
      navigate(item.link);
    }
  };

  const content = (
    <div className="w-80">
      <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
        <Typography.Text strong>Notifications</Typography.Text>
        {unreadCount > 0 && (
          <Button
            type="link"
            size="small"
            icon={<CheckOutlined />}
            loading={markAllMutation.isPending}
            onClick={() => void markAllMutation.mutateAsync()}
          >
            Mark all read
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="No notifications yet"
          className="my-4"
        />
      ) : (
        <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => void handleClickItem(item)}
              className={`w-full rounded border p-2.5 text-left transition-colors ${
                item.isRead
                  ? "border-slate-100 bg-white hover:bg-slate-50"
                  : "border-blue-100 bg-blue-50/50 hover:bg-blue-50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <Space size={6}>
                  <Tag
                    color={TYPE_COLORS[item.type] ?? "default"}
                    className="!m-0"
                  >
                    {item.type}
                  </Tag>
                  <Typography.Text strong={!item.isRead} className="text-xs">
                    {item.title}
                  </Typography.Text>
                </Space>
                {!item.isRead && (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                )}
              </div>
              <Typography.Paragraph
                type="secondary"
                ellipsis={{ rows: 2 }}
                className="!mb-1 !mt-1 text-xs"
              >
                {item.body}
              </Typography.Paragraph>
              <Typography.Text type="secondary" className="text-[11px]">
                {new Date(item.createdAt).toLocaleString()}
              </Typography.Text>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <Popover
      content={content}
      trigger="click"
      placement="bottomRight"
      open={open}
      onOpenChange={setOpen}
    >
      <Badge count={unreadCount} size="small" overflowCount={99}>
        <Button
          type="text"
          icon={<BellOutlined />}
          aria-label="Notifications"
        />
      </Badge>
    </Popover>
  );
}
