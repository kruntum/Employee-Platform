import {
  ArrowLeftOutlined,
  EditOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from "@ant-design/icons";
import type { EmploymentStatus } from "@employee-platform/shared";
import { PERMISSIONS } from "@employee-platform/shared";
import {
  Avatar,
  Button,
  Card,
  Descriptions,
  Result,
  Space,
  Spin,
  Tag,
  Typography,
} from "antd";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { CodeTag } from "../components/CodeTag";
import { EmploymentStatusTag } from "../components/EmploymentStatusTag";
import { UserAccessDrawer } from "../components/UserAccessDrawer";
import { useHasPermission } from "../features/auth/useAuth";
import { useMemberQuery } from "../features/organization/useOrganization";
import { useT } from "../i18n";

export function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { bi } = useT();
  const [accessOpen, setAccessOpen] = useState(false);
  const canUpdate = useHasPermission(PERMISSIONS.MEMBER_UPDATE);
  const canViewRoles = useHasPermission(PERMISSIONS.ROLE_VIEW);
  const { data: member, isLoading, isError } = useMemberQuery(id);

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spin size="large" />
      </div>
    );
  }

  if (isError || !member) {
    return (
      <Result
        status="404"
        title={bi("ไม่พบข้อมูลพนักงาน", "Employee not found")}
        extra={
          <Button type="primary" onClick={() => navigate("/employees")}>
            {bi("กลับไปหน้ารายชื่อพนักงาน", "Back to Employees")}
          </Button>
        }
      />
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Space>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate("/employees")}
          >
            {bi("พนักงาน", "Employees")}
          </Button>
          <Avatar
            size={44}
            src={member.profileImageUrl}
            icon={<UserOutlined />}
          />
          <div>
            <Typography.Title level={3} className="!mb-0">
              {member.firstName} {member.lastName}
              {member.nickname ? ` (${member.nickname})` : ""}
            </Typography.Title>
            <Typography.Text type="secondary">
              {member.employeeCode} · {member.position.name} ·{" "}
              {member.department.name}
            </Typography.Text>
          </div>
        </Space>

        <Space>
          {canViewRoles && (
            <Button
              icon={<SafetyCertificateOutlined />}
              onClick={() => setAccessOpen(true)}
            >
              {bi("จัดการสิทธิ์", "Manage Access")}
            </Button>
          )}
          {canUpdate && (
            <Button
              type="primary"
              icon={<EditOutlined />}
              onClick={() => navigate(`/employees/${member.id}/edit`)}
            >
              {bi("แก้ไขข้อมูล", "Edit Employee")}
            </Button>
          )}
        </Space>
      </div>

      <Card title={bi("ข้อมูลพนักงานและการจ้างงาน", "Employment & Profile Details")}>
        <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
          <Descriptions.Item label={bi("รหัสพนักงาน (HR ID)", "Employee Code")}>
            <CodeTag>{member.employeeCode}</CodeTag>
          </Descriptions.Item>
          <Descriptions.Item label={bi("สถานะการทำงาน", "Employment Status")}>
            <EmploymentStatusTag status={member.employmentStatus} />
          </Descriptions.Item>
          <Descriptions.Item label={bi("ชื่อ-นามสกุล", "Full Name")}>
            {member.firstName} {member.lastName}
          </Descriptions.Item>
          <Descriptions.Item label={bi("ชื่อเล่น", "Nickname")}>
            {member.nickname ?? "—"}
          </Descriptions.Item>
          <Descriptions.Item label={bi("แผนก / ทีม", "Department")}>
            {member.department.name} ({member.department.code})
          </Descriptions.Item>
          <Descriptions.Item label={bi("ตำแหน่ง", "Position")}>
            {member.position.name} ({member.position.code})
          </Descriptions.Item>
          <Descriptions.Item
            label={bi("รูปแบบเวลาทำงาน / คิด OT", "Work Schedule & OT Mode")}
            span={2}
          >
            <Tag
              color={member.workScheduleMode === "FLEXIBLE" ? "cyan" : "default"}
              className="!m-0"
            >
              {member.workScheduleMode === "FLEXIBLE"
                ? bi(
                    "ยืดหยุ่น / หลายรอบ — หน้างาน/Shipping (ครบ 8 ชม. + Multi-Session)",
                    "Flexible / Split-Shift (8h threshold + Multi-Session)"
                  )
                : bi(
                    "ปกติ — ออฟฟิศ (08:30–17:30, OT 18:00)",
                    "Standard — Office (08:30–17:30)"
                  )}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label={bi("อีเมล", "Email")}>{member.email}</Descriptions.Item>
          <Descriptions.Item label={bi("เบอร์โทรศัพท์", "Phone")}>
            {member.phone ?? "—"}
          </Descriptions.Item>
          <Descriptions.Item label={bi("วันที่เริ่มงาน", "Hire Date")}>
            {member.hireDate}
          </Descriptions.Item>
          <Descriptions.Item label={bi("วันที่ลาออก / พ้นสภาพ", "Resigned / End Date")}>
            {member.resignedAt ?? "—"}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title={bi("บัญชีเข้าสู่ระบบและบทบาท", "Login Account & Access")}>
        <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
          <Descriptions.Item label={bi("ชื่อผู้ใช้", "Username")}>
            <CodeTag>{member.username ?? "—"}</CodeTag>
          </Descriptions.Item>
          <Descriptions.Item label={bi("สถานะบัญชี", "Login Status")}>
            <Tag color={member.isActive ? "green" : "default"}>
              {member.isActive ? bi("เปิดใช้งาน", "Enabled") : bi("ปิดใช้งาน", "Disabled")}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label={bi("บทบาทที่ได้รับ", "Assigned Roles")} span={2}>
            <Space wrap size={[4, 4]}>
              {member.roles.map((r) => (
                <Tag
                  key={r.id}
                  color={r.code === "SUPER_ADMIN" ? "purple" : "blue"}
                >
                  {r.code}
                </Tag>
              ))}
            </Space>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <UserAccessDrawer
        userId={accessOpen ? member.userId : null}
        displayName={`${member.firstName} ${member.lastName}`}
        onClose={() => setAccessOpen(false)}
      />
    </div>
  );
}
