import { LockOutlined, UserOutlined } from "@ant-design/icons";
import { Alert, Button, Card, Checkbox, Form, Input, Typography } from "antd";
import { useLocation, useNavigate } from "react-router";
import { useLoginMutation } from "../features/auth/useAuth";

interface LoginFormValues {
  username: string;
  password: string;
  rememberMe: boolean;
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const loginMutation = useLoginMutation();

  const from =
    (location.state as { from?: string } | null)?.from ?? "/";

  const onFinish = async (values: LoginFormValues) => {
    try {
      await loginMutation.mutateAsync(values);
      navigate(from, { replace: true });
    } catch {
      // Error displayed via loginMutation.error
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <Card className="w-full max-w-md shadow-sm">
        <div className="mb-6 text-center">
          <Typography.Title level={3} className="!mb-1">
            Employee Platform
          </Typography.Title>
          <Typography.Text type="secondary">
            Sign in with your company username and password
          </Typography.Text>
        </div>

        {loginMutation.isError && (
          <Alert
            type="error"
            showIcon
            className="mb-4"
            title={
              loginMutation.error instanceof Error
                ? loginMutation.error.message
                : "Sign in failed"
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
            label="Username"
            name="username"
            rules={[
              { required: true, message: "Please enter your username" },
              { min: 3, message: "Username must be at least 3 characters" },
            ]}
          >
            <Input
              prefix={<UserOutlined className="text-slate-400" />}
              placeholder="e.g. somchai.k"
              autoComplete="username"
              size="large"
            />
          </Form.Item>

          <Form.Item
            label="Password"
            name="password"
            rules={[{ required: true, message: "Please enter your password" }]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-slate-400" />}
              placeholder="Enter password"
              autoComplete="current-password"
              size="large"
            />
          </Form.Item>

          <Form.Item name="rememberMe" valuePropName="checked">
            <Checkbox>Keep me signed in</Checkbox>
          </Form.Item>

          <Form.Item className="!mb-2">
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              block
              loading={loginMutation.isPending}
            >
              Sign In
            </Button>
          </Form.Item>
        </Form>

        <div className="mt-4 text-center">
          <Typography.Text type="secondary" className="text-xs">
            Accounts are provisioned by your system administrator. Public
            registration is disabled.
          </Typography.Text>
        </div>
      </Card>
    </div>
  );
}
