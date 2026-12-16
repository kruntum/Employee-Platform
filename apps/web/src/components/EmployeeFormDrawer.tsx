import type {
  EmployeeMemberItem,
  EmploymentStatus,
  WorkScheduleMode,
} from "@employee-platform/shared";
import { EMPLOYMENT_STATUSES, SYSTEM_ROLE_CODES } from "@employee-platform/shared";
import {
  App as AntdApp,
  Button,
  Col,
  DatePicker,
  Divider,
  Drawer,
  Form,
  Input,
  Row,
  Select,
  Space,
  Switch,
  Typography,
} from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useEffect } from "react";
import {
  useCreateMemberMutation,
  useDepartmentsQuery,
  usePositionsQuery,
  useUpdateMemberMutation,
} from "../features/organization/useOrganization";
import { useT } from "../i18n";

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
  workScheduleMode: WorkScheduleMode;
  hireDate: Dayjs;
  resignedAt?: Dayjs | null;
  profileImageUrl?: string;
  roleCodes: string[];
  isActive: boolean;
}

interface EmployeeFormDrawerProps {
  open: boolean;
  employee: EmployeeMemberItem | null;
  onClose: () => void;
}

export function EmployeeFormDrawer({
  open,
  employee,
  onClose,
}: EmployeeFormDrawerProps) {
  const isEdit = Boolean(employee);
  const { message } = AntdApp.useApp();
  const { bi } = useT();
  const [form] = Form.useForm<EmployeeFormValues>();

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
    if (!open) return;
    if (employee) {
      form.setFieldsValue({
        employeeCode: employee.employeeCode,
        firstName: employee.firstName,
        lastName: employee.lastName,
        nickname: employee.nickname ?? "",
        username: employee.displayUsername ?? employee.username ?? "",
        email: employee.email,
        phone: employee.phone ?? "",
        departmentId: employee.department.id,
        positionId: employee.position.id,
        employmentStatus: employee.employmentStatus,
        workScheduleMode: employee.workScheduleMode ?? "STANDARD",
        hireDate: dayjs(employee.hireDate),
        resignedAt: employee.resignedAt ? dayjs(employee.resignedAt) : null,
        profileImageUrl: employee.profileImageUrl ?? "",
        roleCodes: employee.roles.map((r) => r.code),
        isActive: employee.isActive,
        password: "",
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        employmentStatus: "ACTIVE",
        workScheduleMode: "STANDARD",
        hireDate: dayjs(),
        roleCodes: ["STAFF"],
        isActive: true,
      });
    }
  }, [open, employee, form]);

  const onFinish = async (values: EmployeeFormValues) => {
    try {
      if (isEdit && employee) {
        await updateMutation.mutateAsync({
          id: employee.id,
          body: {
            employeeCode: values.employeeCode.trim(),
            firstName: values.firstName.trim(),
            lastName: values.lastName.trim(),
            nickname: values.nickname?.trim() || null,
            username: values.username.trim(),
            email: values.email.trim(),
            phone: values.phone?.trim() || null,
            departmentId: values.departmentId,
            positionId: values.positionId,
            employmentStatus: values.employmentStatus,
            workScheduleMode: values.workScheduleMode,
            hireDate: values.hireDate.format("YYYY-MM-DD"),
            resignedAt: values.resignedAt
              ? values.resignedAt.format("YYYY-MM-DD")
              : null,
            profileImageUrl: values.profileImageUrl?.trim() || null,
            isActive: values.isActive,
            ...(values.password ? { password: values.password } : {}),
          },
        });
        message.success(
          bi("อัปเดตข้อมูลพนักงานเรียบร้อยแล้ว", "Employee updated")
        );
      } else {
        await createMutation.mutateAsync({
          employeeCode: values.employeeCode.trim(),
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          nickname: values.nickname?.trim() || null,
          username: values.username.trim(),
          email: values.email.trim(),
          phone: values.phone?.trim() || null,
          password: values.password ?? "",
          departmentId: values.departmentId,
          positionId: values.positionId,
          employmentStatus: values.employmentStatus,
          workScheduleMode: values.workScheduleMode,
          hireDate: values.hireDate.format("YYYY-MM-DD"),
          profileImageUrl: values.profileImageUrl?.trim() || null,
          roleCodes: values.roleCodes,
        });
        message.success(bi("เพิ่มพนักงานเรียบร้อยแล้ว", "Employee created"));
      }
      onClose();
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : bi("บันทึกข้อมูลพนักงานไม่สำเร็จ", "Failed to save employee")
      );
    }
  };

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <Drawer
      title={
        isEdit && employee
          ? `${bi("แก้ไขข้อมูลพนักงาน", "Edit Employee")} — ${employee.employeeCode}`
          : bi("เพิ่มพนักงานใหม่", "Add New Employee")
      }
      open={open}
      onClose={onClose}
      size="large"
      destroyOnClose
      footer={
        <div className="flex justify-end">
          <Space>
            <Button onClick={onClose} disabled={saving}>
              {bi("ยกเลิก", "Cancel")}
            </Button>
            <Button
              type="primary"
              loading={saving}
              onClick={() => form.submit()}
            >
              {isEdit
                ? bi("บันทึกการเปลี่ยนแปลง", "Save Changes")
                : bi("เพิ่มพนักงาน", "Create Employee")}
            </Button>
          </Space>
        </div>
      }
    >
      <Form<EmployeeFormValues>
        form={form}
        layout="vertical"
        onFinish={(v) => void onFinish(v)}
      >
        <Typography.Title level={5} className="mt-0">
          {bi("ข้อมูลพนักงาน", "Employee Profile")}
        </Typography.Title>
        <Row gutter={12}>
          <Col xs={24} sm={8}>
            <Form.Item
              label={bi("รหัสพนักงาน (HR ID)", "Employee Code")}
              name="employeeCode"
              rules={[
                {
                  required: true,
                  message: bi("กรุณากรอกรหัสพนักงาน", "Code is required"),
                },
              ]}
            >
              <Input placeholder="e.g. HR-018" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item
              label={bi("ชื่อจริง", "First Name")}
              name="firstName"
              rules={[
                {
                  required: true,
                  message: bi("กรุณากรอกชื่อจริง", "First name is required"),
                },
              ]}
            >
              <Input placeholder={bi("ชื่อจริง", "First name")} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item
              label={bi("นามสกุล", "Last Name")}
              name="lastName"
              rules={[
                {
                  required: true,
                  message: bi("กรุณากรอกนามสกุล", "Last name is required"),
                },
              ]}
            >
              <Input placeholder={bi("นามสกุล", "Last name")} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item label={bi("ชื่อเล่น", "Nickname")} name="nickname">
              <Input placeholder={bi("ไม่บังคับ", "Optional")} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item
              label={bi("อีเมลบริษัท", "Company Email")}
              name="email"
              rules={[
                {
                  required: true,
                  message: bi("กรุณากรอกอีเมล", "Email is required"),
                },
                {
                  type: "email",
                  message: bi("รูปแบบอีเมลไม่ถูกต้อง", "Invalid email"),
                },
              ]}
            >
              <Input placeholder="employee@asia.local" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item label={bi("เบอร์โทรศัพท์", "Phone")} name="phone">
              <Input placeholder="e.g. 081-234-5678" />
            </Form.Item>
          </Col>
        </Row>

        <Divider className="my-3" />
        <Typography.Title level={5} className="mt-0">
          {bi("สังกัดและการจ้างงาน", "Organization & Employment")}
        </Typography.Title>
        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item
              label={bi("แผนก / ทีม", "Department")}
              name="departmentId"
              rules={[
                {
                  required: true,
                  message: bi("กรุณาเลือกแผนก", "Department is required"),
                },
              ]}
            >
              <Select
                placeholder={bi("เลือกแผนก", "Select department")}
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
              label={bi("ตำแหน่ง", "Position")}
              name="positionId"
              rules={[
                {
                  required: true,
                  message: bi("กรุณาเลือกตำแหน่ง", "Position is required"),
                },
              ]}
            >
              <Select
                placeholder={bi("เลือกตำแหน่ง", "Select position")}
                loading={positionsQuery.isLoading}
                options={(positionsQuery.data?.data ?? []).map((p) => ({
                  label: `${p.code} — ${p.name}`,
                  value: p.id,
                }))}
              />
            </Form.Item>
          </Col>
          <Col xs={24}>
            <Form.Item
              label={bi("รูปแบบเวลาทำงาน / คิด OT", "Work Schedule & OT Mode")}
              name="workScheduleMode"
              rules={[{ required: true }]}
            >
              <Select
                options={[
                  {
                    value: "STANDARD",
                    label: bi(
                      "ปกติ — ออฟฟิศ (08:30–17:30, OT 18:00)",
                      "Standard — Office (08:30–17:30)"
                    ),
                  },
                  {
                    value: "FLEXIBLE",
                    label: bi(
                      "ยืดหยุ่น / หลายรอบ — หน้างาน/Shipping (ครบ 8 ชม. + Multi-Session)",
                      "Flexible / Split-Shift (8h threshold + Multi-Session)"
                    ),
                  },
                ]}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item
              label={bi("สถานะการทำงาน", "Employment Status")}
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
              label={bi("วันที่เริ่มงาน", "Hire Date")}
              name="hireDate"
              rules={[
                {
                  required: true,
                  message: bi(
                    "กรุณาระบุวันที่เริ่มงาน",
                    "Hire date is required"
                  ),
                },
              ]}
            >
              <DatePicker className="w-full" format="YYYY-MM-DD" />
            </Form.Item>
          </Col>
          {isEdit && (
            <Col xs={24} sm={8}>
              <Form.Item
                label={bi("วันที่ลาออก / พ้นสภาพ", "Resigned / End Date")}
                name="resignedAt"
              >
                <DatePicker className="w-full" format="YYYY-MM-DD" />
              </Form.Item>
            </Col>
          )}
        </Row>

        <Divider className="my-3" />
        <Typography.Title level={5} className="mt-0">
          {bi("บัญชีเข้าสู่ระบบ", "Login Account")}
        </Typography.Title>
        <Row gutter={12}>
          <Col xs={24} sm={8}>
            <Form.Item
              label={bi("ชื่อผู้ใช้ (Username)", "Username")}
              name="username"
              rules={[
                {
                  required: true,
                  message: bi("กรุณากรอกชื่อผู้ใช้", "Username is required"),
                },
                {
                  min: 2,
                  message: bi("อย่างน้อย 2 ตัวอักษร", "Minimum 2 characters"),
                },
              ]}
            >
              <Input placeholder="e.g. nudang" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item
              label={
                isEdit
                  ? bi("รีเซ็ตรหัสผ่าน (ไม่บังคับ)", "Reset Password (optional)")
                  : bi("รหัสผ่านเริ่มต้น", "Initial Password")
              }
              name="password"
              rules={
                isEdit
                  ? [
                      {
                        validator: (_, val: string | undefined) =>
                          !val || val.length >= 8
                            ? Promise.resolve()
                            : Promise.reject(
                                new Error(
                                  bi(
                                    "อย่างน้อย 8 ตัวอักษร",
                                    "Minimum 8 characters"
                                  )
                                )
                              ),
                      },
                    ]
                  : [
                      {
                        required: true,
                        message: bi(
                          "กรุณากรอกรหัสผ่าน",
                          "Password is required"
                        ),
                      },
                      {
                        min: 8,
                        message: bi(
                          "อย่างน้อย 8 ตัวอักษร",
                          "Minimum 8 characters"
                        ),
                      },
                    ]
              }
            >
              <Input.Password
                placeholder={
                  isEdit
                    ? bi(
                        "เว้นว่างหากไม่ต้องการเปลี่ยน",
                        "Leave blank to keep current password"
                      )
                    : bi("อย่างน้อย 8 ตัวอักษร", "At least 8 characters")
                }
              />
            </Form.Item>
          </Col>
          {!isEdit ? (
            <Col xs={24} sm={8}>
              <Form.Item
                label={bi("บทบาทเริ่มต้น", "Initial Roles")}
                name="roleCodes"
                rules={[
                  {
                    required: true,
                    message: bi(
                      "กรุณาเลือกอย่างน้อย 1 บทบาท",
                      "Select at least one role"
                    ),
                  },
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
                label={bi("เปิดใช้งานการเข้าสู่ระบบ", "Login Enabled")}
                name="isActive"
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
            </Col>
          )}
        </Row>
      </Form>
    </Drawer>
  );
}
