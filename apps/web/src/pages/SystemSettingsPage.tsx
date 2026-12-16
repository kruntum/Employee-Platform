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
import { useT } from "../i18n";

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
  const { bi } = useT();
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
      message.success(bi("บันทึกการตั้งค่าระบบเรียบร้อยแล้ว", "System settings saved"));
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : bi("บันทึกการตั้งค่าไม่สำเร็จ", "Failed to save settings")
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
        bi(
          `ส่งประกาศแจ้งเตือนไปยังผู้ใช้ที่ใช้งานอยู่ ${res.data.sentCount} คนแล้ว`,
          `Announcement sent to ${res.data.sentCount} active user(s)`
        )
      );
      broadcastForm.resetFields();
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : bi("ส่งประกาศไม่สำเร็จ", "Failed to send announcement")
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
          {bi("ตั้งค่าระบบ", "System Settings")}
        </Typography.Title>
        <Typography.Text type="secondary">
          {bi(
            "กำหนดค่าพื้นฐานขององค์กรและส่งประกาศแจ้งเตือนถึงพนักงานทุกคน",
            "Configure company-wide preferences and send system announcements"
          )}
        </Typography.Text>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={13}>
          <Card title={bi("ตั้งค่าองค์กร", "Organization Preferences")}>
            <Form<SettingsFormValues>
              form={settingsForm}
              layout="vertical"
              onFinish={(values) => void handleSaveSettings(values)}
            >
              <Form.Item
                label={bi("ชื่อบริษัท / องค์กร", "Company Name")}
                name="companyName"
                rules={[
                  {
                    required: true,
                    message: bi("กรุณากรอกชื่อบริษัท", "Company name is required"),
                  },
                ]}
              >
                <Input placeholder="e.g. Acme Thailand Co., Ltd." />
              </Form.Item>

              <Form.Item
                label={bi("เขตเวลาเริ่มต้น", "Default Timezone")}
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
                label={bi("รูปแบบการแสดงวันที่", "Date Display Format")}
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
                label={bi("เปิดใช้งานการแจ้งเตือนในระบบ", "In-App Notifications Enabled")}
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
                {bi("บันทึกการตั้งค่า", "Save Settings")}
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={11}>
          <Card title={bi("ส่งประกาศแจ้งเตือนทั้งบริษัท", "Broadcast Company Announcement")}>
            <Form<BroadcastFormValues>
              form={broadcastForm}
              layout="vertical"
              initialValues={{ type: "announcement" }}
              onFinish={(values) => void handleBroadcast(values)}
            >
              <Form.Item
                label={bi("ประเภท", "Type")}
                name="type"
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    { label: bi("ประกาศ", "Announcement"), value: "announcement" },
                    { label: bi("ข้อมูลทั่วไป", "Info"), value: "info" },
                    { label: bi("คำเตือน", "Warning"), value: "warning" },
                  ]}
                />
              </Form.Item>
              <Form.Item
                label={bi("หัวข้อ", "Title")}
                name="title"
                rules={[
                  {
                    required: true,
                    message: bi("กรุณากรอกหัวข้อ", "Title is required"),
                  },
                ]}
              >
                <Input
                  placeholder={bi(
                    "เช่น แจ้งปิดปรับปรุงระบบคืนนี้",
                    "e.g. Scheduled Maintenance Tonight"
                  )}
                />
              </Form.Item>
              <Form.Item
                label={bi("ข้อความ", "Message")}
                name="body"
                rules={[
                  {
                    required: true,
                    message: bi("กรุณากรอกข้อความ", "Message is required"),
                  },
                ]}
              >
                <Input.TextArea
                  rows={3}
                  placeholder={bi("รายละเอียดประกาศ...", "Write announcement details...")}
                />
              </Form.Item>
              <Form.Item label={bi("ลิงก์ภายใน (ไม่บังคับ)", "Optional Internal Link")} name="link">
                <Input placeholder="e.g. /profile or /employees" />
              </Form.Item>

              <Button
                type="primary"
                htmlType="submit"
                icon={<NotificationOutlined />}
                loading={broadcastMutation.isPending}
              >
                {bi("ส่งถึงผู้ใช้ที่ใช้งานอยู่ทั้งหมด", "Send to All Active Users")}
              </Button>
            </Form>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
