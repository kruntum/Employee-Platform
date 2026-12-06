import { ArrowLeftOutlined } from "@ant-design/icons";
import type { EmploymentStatus } from "@employee-platform/shared";
import { EMPLOYMENT_STATUSES, SYSTEM_ROLE_CODES } from "@employee-platform/shared";
import {
  App as AntdApp,
  Button,
  Card,
  Col,
  DatePicker,
  Divider,
  Form,
  Input,
  Row,
  Select,
  Space,
  Spin,
  Switch,
  Typography,
} from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useEffect } from "react";
import { useNavigate, useParams } from "react-router";
import {
  useCreateMemberMutation,
  useDepartmentsQuery,
  useMemberQuery,
  usePositionsQuery,
  useUpdateMemberMutation,
} from "../features/organization/useOrganization";

interface EmployeeFormValues {
  employeeCode: string;
  firstName: string;
  lastName: string;
  nickname?: string;
  username: string;
  email: string;
  phone?: string;
  password?: string;
  departmentId: string;
  positionId: string;
  employmentStatus: EmploymentStatus;
  hireDate: Dayjs;
  resignedAt?: Dayjs | null;
  profileImageUrl?: string;
  roleCodes: string[];
  isActive: boolean;
}

export function EmployeeFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const [form] = Form.useForm<EmployeeFormValues>();

  const memberQuery = useMemberQuery(id);
  const departmentsQuery = useDepartmentsQuery({
    page: 1,
    pageSize: 100,
    isActive: true,
  });
  const positionsQuery = usePositionsQuery({
    page: 1,
    pageSize: 100,
    isActive: true,
  });

  const createMutation = useCreateMemberMutation();
  const updateMutation = useUpdateMemberMutation();

  useEffect(() => {
    if (isEdit && memberQuery.data) {
      const m = memberQuery.data;
      form.setFieldsValue({
        employeeCode: m.employeeCode,
        firstName: m.firstName,
        lastName: m.lastName,
        nickname: m.nickname ?? "",
        username: m.displayUsername ?? m.username ?? "",
        email: m.email,
        phone: m.phone ?? "",
        departmentId: m.department.id,
        positionId: m.position.id,
        employmentStatus: m.employmentStatus,
        hireDate: dayjs(m.hireDate),
        resignedAt: m.resignedAt ? dayjs(m.resignedAt) : null,
        profileImageUrl: m.profileImageUrl ?? "",
        roleCodes: m.roles.map((r) => r.code),
        isActive: m.isActive,
        password: "",
      });
    } else if (!isEdit) {
      form.setFieldsValue({
        employmentStatus: "ACTIVE",
        hireDate: dayjs(),
        roleCodes: ["STAFF"],
        isActive: true,
      });
    }
  }, [isEdit, memberQuery.data, form]);

  const onFinish = async (values: EmployeeFormValues) => {
    try {
      if (isEdit && id) {
        await updateMutation.mutateAsync({
          id,
          body: {
            employeeCode: values.employeeCode,
            firstName: values.firstName,
            lastName: values.lastName,
            nickname: values.nickname || null,
            username: values.username,
            email: values.email,
            phone: values.phone || null,
            departmentId: values.departmentId,
            positionId: values.positionId,
            employmentStatus: values.employmentStatus,
            hireDate: values.hireDate.format("YYYY-MM-DD"),
            resignedAt: values.resignedAt
              ? values.resignedAt.format("YYYY-MM-DD")
              : null,
            profileImageUrl: values.profileImageUrl || null,
            isActive: values.isActive,
            ...(values.password ? { password: values.password } : {}),
          },
        });
        message.success("Employee updated");
        navigate(`/employees/${id}`);
      } else {
        const res = await createMutation.mutateAsync({
          employeeCode: values.employeeCode,
          firstName: values.firstName,
          lastName: values.lastName,
          nickname: values.nickname || null,
          username: values.username,
          email: values.email,
          phone: values.phone || null,
          password: values.password ?? "",
          departmentId: values.departmentId,
          positionId: values.positionId,
          employmentStatus: values.employmentStatus,
          hireDate: values.hireDate.format("YYYY-MM-DD"),
          profileImageUrl: values.profileImageUrl || null,
          roleCodes: values.roleCodes,
        });
        message.success("Employee created");
        navigate(`/employees/${res.data.id}`);
      }
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to save employee"
      );
    }
  };

  if (isEdit && memberQuery.isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Space>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate(isEdit && id ? `/employees/${id}` : "/employees")}
        >
          Back
        </Button>
        <Typography.Title level={3} className="!mb-0">
          {isEdit ? "Edit Employee" : "Add New Employee"}
        </Typography.Title>
      </Space>

      <Card>
        <Form<EmployeeFormValues>
          form={form}
          layout="vertical"
          onFinish={(v) => void onFinish(v)}
        >
          <Typography.Title level={5}>Employee Profile</Typography.Title>
          <Row gutter={16}>
            <Col xs={24} sm={8}>
              <Form.Item
                label="Employee Code"
                name="employeeCode"
                rules={[{ required: true, message: "Code is required" }]}
              >
                <Input placeholder="e.g. EMP-001" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                label="First Name"
                name="firstName"
                rules={[{ required: true, message: "First name is required" }]}
              >
                <Input placeholder="First name" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                label="Last Name"
                name="lastName"
                rules={[{ required: true, message: "Last name is required" }]}
              >
                <Input placeholder="Last name" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item label="Nickname" name="nickname">
                <Input placeholder="Optional" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                label="Company Email"
                name="email"
                rules={[
                  { required: true, message: "Email is required" },
                  { type: "email", message: "Invalid email" },
                ]}
              >
                <Input placeholder="employee@company.local" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item label="Phone" name="phone">
                <Input placeholder="e.g. 081-234-5678" />
              </Form.Item>
            </Col>
          </Row>

          <Divider />
          <Typography.Title level={5}>Organization &amp; Employment</Typography.Title>
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Department"
                name="departmentId"
                rules={[{ required: true, message: "Department is required" }]}
              >
                <Select
                  placeholder="Select department"
                  loading={departmentsQuery.isLoading}
                  options={(departmentsQuery.data?.data ?? []).map((d) => ({
                    label: `${d.code} — ${d.name}`,
                    value: d.id,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Position"
                name="positionId"
                rules={[{ required: true, message: "Position is required" }]}
              >
                <Select
                  placeholder="Select position"
                  loading={positionsQuery.isLoading}
                  options={(positionsQuery.data?.data ?? []).map((p) => ({
                    label: `${p.code} — ${p.name}`,
                    value: p.id,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                label="Employment Status"
                name="employmentStatus"
                rules={[{ required: true }]}
              >
                <Select
                  options={EMPLOYMENT_STATUSES.map((s) => ({
                    label: s,
                    value: s,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                label="Hire Date"
                name="hireDate"
                rules={[{ required: true, message: "Hire date is required" }]}
              >
                <DatePicker className="w-full" format="YYYY-MM-DD" />
              </Form.Item>
            </Col>
            {isEdit && (
              <Col xs={24} sm={8}>
                <Form.Item label="Resigned / End Date" name="resignedAt">
                  <DatePicker className="w-full" format="YYYY-MM-DD" />
                </Form.Item>
              </Col>
            )}
          </Row>

          <Divider />
          <Typography.Title level={5}>Login Account</Typography.Title>
          <Row gutter={16}>
            <Col xs={24} sm={8}>
              <Form.Item
                label="Username"
                name="username"
                rules={[
                  { required: true, message: "Username is required" },
                  { min: 3, message: "Minimum 3 characters" },
                ]}
              >
                <Input placeholder="e.g. somchai.k" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                label={isEdit ? "Reset Password (optional)" : "Initial Password"}
                name="password"
                rules={
                  isEdit
                    ? [
                        {
                          validator: (_, val: string | undefined) =>
                            !val || val.length >= 8
                              ? Promise.resolve()
                              : Promise.reject(
                                  new Error("Minimum 8 characters")
                                ),
                        },
                      ]
                    : [
                        { required: true, message: "Password is required" },
                        { min: 8, message: "Minimum 8 characters" },
                      ]
                }
              >
                <Input.Password
                  placeholder={
                    isEdit
                      ? "Leave blank to keep current password"
                      : "At least 8 characters"
                  }
                />
              </Form.Item>
            </Col>
            {!isEdit ? (
              <Col xs={24} sm={8}>
                <Form.Item
                  label="Initial Roles"
                  name="roleCodes"
                  rules={[
                    { required: true, message: "Select at least one role" },
                  ]}
                >
                  <Select
                    mode="multiple"
                    options={SYSTEM_ROLE_CODES.map((code) => ({
                      label: code,
                      value: code,
                    }))}
                  />
                </Form.Item>
              </Col>
            ) : (
              <Col xs={24} sm={8}>
                <Form.Item
                  label="Login Enabled"
                  name="isActive"
                  valuePropName="checked"
                >
                  <Switch />
                </Form.Item>
              </Col>
            )}
          </Row>

          <div className="mt-4 flex justify-end gap-2">
            <Button onClick={() => navigate("/employees")}>Cancel</Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={createMutation.isPending || updateMutation.isPending}
            >
              {isEdit ? "Save Changes" : "Create Employee"}
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  );
}
