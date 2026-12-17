import { LockOutlined, UserOutlined } from "@ant-design/icons";
import { Alert, Button, Card, Checkbox, Form, Input, Layout, Space, Typography } from "antd";
import { useLocation, useNavigate } from "react-router";
import { InAppBrowserBanner } from "../components/InAppBrowserBanner";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { ThemeSwitcher } from "../components/ThemeSwitcher";
import { getDefaultHomePath } from "../features/attendance/device";
import { useLoginMutation } from "../features/auth/useAuth";
import { useT } from "../i18n";

interface LoginFormValues {
  username: string;
  password: string;
  rememberMe: boolean;
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const loginMutation = useLoginMutation();
  const { t, bi } = useT();

  const explicitFrom = (location.state as { from?: string } | null)?.from;
  const from =
    explicitFrom && explicitFrom !== "/" ? explicitFrom : getDefaultHomePath();

  const onFinish = async (values: LoginFormValues) => {
    try {
      await loginMutation.mutateAsync(values);
      navigate(from, { replace: true });
    } catch {
      // Error displayed via loginMutation.error
    }
  };

  return (
    <Layout className="relative flex min-h-screen items-center justify-center p-4">
      <div className="absolute right-4 top-4">
        <Space size="small">
          <ThemeSwitcher />
          <LanguageSwitcher />
        </Space>
      </div>

      <Card className="w-full max-w-md shadow-sm">
        <div className="mb-6 text-center">
          <img
            src="/brand-logo.png"
            alt={t("common.appName")}
            className="mx-auto mb-3 h-14 w-auto object-contain"
          />
          <Typography.Title level={3} className="!mb-1">
            {t("common.appName")}
          </Typography.Title>
          <Typography.Text type="secondary">
            {t("login.subtitle")}
          </Typography.Text>
        </div>

        <InAppBrowserBanner compact />

        {loginMutation.isError && (
          <Alert
            type="error"
            showIcon
            className="mb-4"
            title={
              loginMutation.error instanceof Error
                ? loginMutation.error.message
                : t("login.failed")
            }
          />
        )}

        <Form<LoginFormValues>
          layout="vertical"
          initialValues={{ rememberMe: true }}
          onFinish={(values) => void onFinish(values)}
          autoComplete="on"
        >
          <Form.Item
            label={t("login.username")}
            name="username"
            rules={[
              {
                required: true,
                message: bi("กรุณากรอกชื่อผู้ใช้", "Please enter your username"),
              },
              {
                min: 2,
                message: bi(
                  "ชื่อผู้ใช้ต้องมีอย่างน้อย 2 ตัวอักษร",
                  "Username must be at least 2 characters"
                ),
              },
            ]}
          >
            <Input
              prefix={<UserOutlined className="text-slate-400" />}
              placeholder={t("login.usernamePlaceholder")}
              autoComplete="username"
              size="large"
            />
          </Form.Item>

          <Form.Item
            label={t("login.password")}
            name="password"
            rules={[
              {
                required: true,
                message: bi("กรุณากรอกรหัสผ่าน", "Please enter your password"),
              },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-slate-400" />}
              placeholder={t("login.passwordPlaceholder")}
              autoComplete="current-password"
              size="large"
            />
          </Form.Item>

          <Form.Item name="rememberMe" valuePropName="checked">
            <Checkbox>{t("login.rememberMe")}</Checkbox>
          </Form.Item>

          <Form.Item className="!mb-2">
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              block
              loading={loginMutation.isPending}
            >
              {t("login.submit")}
            </Button>
          </Form.Item>
        </Form>

        <div className="mt-4 text-center">
          <Typography.Text type="secondary" className="text-xs">
            {t("login.footer")}
          </Typography.Text>
        </div>
      </Card>
    </Layout>
  );
}
