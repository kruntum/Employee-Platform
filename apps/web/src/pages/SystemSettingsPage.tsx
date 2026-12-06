import { NotificationOutlined, SaveOutlined } from "@ant-design/icons";
import {
  App as AntdApp,
  Button,
  Card,
  Col,
  Form,
  Input,
  Row,
  Select,
  Spin,
  Switch,
  Typography,
} from "antd";
import { useEffect } from "react";
import {
  useBroadcastNotificationMutation,
  useSystemSettingsQuery,
  useUpdateSystemSettingsMutation,
} from "../features/system/useSystemCore";

interface SettingsFormValues {
  companyName: string;
  timezone: string;
  dateFormat: "YYYY-MM-DD" | "DD/MM/YYYY" | "MM/DD/YYYY";
  notificationsEnabled: boolean;
}

interface BroadcastFormValues {
  title: string;
  body: string;
  type: "info" | "warning" | "announcement";
  link?: string;
}

const TIMEZONE_OPTIONS = [
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Tokyo",
  "UTC",
];

export function SystemSettingsPage() {
  const { message } = AntdApp.useApp();
  const settingsQuery = useSystemSettingsQuery();
  const updateSettingsMutation = useUpdateSystemSettingsMutation();
  const broadcastMutation = useBroadcastNotificationMutation();

  const [settingsForm] = Form.useForm<SettingsFormValues>();
  const [broadcastForm] = Form.useForm<BroadcastFormValues>();

  useEffect(() => {
    if (settingsQuery.data) {
      settingsForm.setFieldsValue({
        companyName: settingsQuery.data.companyName,
        timezone: settingsQuery.data.timezone,
        dateFormat: settingsQuery.data
          .dateFormat as SettingsFormValues["dateFormat"],
        notificationsEnabled: settingsQuery.data.notificationsEnabled,
      });
    }
  }, [settingsQuery.data, settingsForm]);

  const handleSaveSettings = async (values: SettingsFormValues) => {
    try {
      await updateSettingsMutation.mutateAsync(values);
      message.success("System settings saved");
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to save settings"
      );
    }
  };

  const handleBroadcast = async (values: BroadcastFormValues) => {
    try {
      const res = await broadcastMutation.mutateAsync({
        title: values.title,
        body: values.body,
        type: values.type,
        link: values.link?.trim() || null,
      });
      message.success(
        `Announcement sent to ${res.data.sentCount} active user(s)`
      );
      broadcastForm.resetFields();
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to send announcement"
      );
    }
  };

  if (settingsQuery.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Typography.Title level={3} className="!mb-0">
          System Settings
        </Typography.Title>
        <Typography.Text type="secondary">
          Configure company-wide preferences and send system announcements
        </Typography.Text>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={13}>
          <Card title="Organization Preferences">
            <Form<SettingsFormValues>
              form={settingsForm}
              layout="vertical"
              onFinish={(values) => void handleSaveSettings(values)}
            >
              <Form.Item
                label="Company Name"
                name="companyName"
                rules={[{ required: true, message: "Company name is required" }]}
              >
                <Input placeholder="e.g. Acme Thailand Co., Ltd." />
              </Form.Item>

              <Form.Item
                label="Default Timezone"
                name="timezone"
                rules={[{ required: true }]}
              >
                <Select
                  options={TIMEZONE_OPTIONS.map((tz) => ({
                    label: tz,
                    value: tz,
                  }))}
                />
              </Form.Item>

              <Form.Item
                label="Date Display Format"
                name="dateFormat"
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    { label: "YYYY-MM-DD (ISO)", value: "YYYY-MM-DD" },
                    { label: "DD/MM/YYYY", value: "DD/MM/YYYY" },
                    { label: "MM/DD/YYYY", value: "MM/DD/YYYY" },
                  ]}
                />
              </Form.Item>

              <Form.Item
                label="In-App Notifications Enabled"
                name="notificationsEnabled"
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>

              <Button
                type="primary"
                htmlType="submit"
                icon={<SaveOutlined />}
                loading={updateSettingsMutation.isPending}
              >
                Save Settings
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={11}>
          <Card title="Broadcast Company Announcement">
            <Form<BroadcastFormValues>
              form={broadcastForm}
              layout="vertical"
              initialValues={{ type: "announcement" }}
              onFinish={(values) => void handleBroadcast(values)}
            >
              <Form.Item
                label="Type"
                name="type"
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    { label: "Announcement", value: "announcement" },
                    { label: "Info", value: "info" },
                    { label: "Warning", value: "warning" },
                  ]}
                />
              </Form.Item>
              <Form.Item
                label="Title"
                name="title"
                rules={[{ required: true, message: "Title is required" }]}
              >
                <Input placeholder="e.g. Scheduled Maintenance Tonight" />
              </Form.Item>
              <Form.Item
                label="Message"
                name="body"
                rules={[{ required: true, message: "Message is required" }]}
              >
                <Input.TextArea
                  rows={3}
                  placeholder="Write announcement details..."
                />
              </Form.Item>
              <Form.Item label="Optional Internal Link" name="link">
                <Input placeholder="e.g. /profile or /employees" />
              </Form.Item>

              <Button
                type="primary"
                htmlType="submit"
                icon={<NotificationOutlined />}
                loading={broadcastMutation.isPending}
              >
                Send to All Active Users
              </Button>
            </Form>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
