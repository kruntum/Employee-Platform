import {
  EditOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from "@ant-design/icons";
import type { EmployeeMemberItem } from "@employee-platform/shared";
import { PERMISSIONS } from "@employee-platform/shared";
import {
  Avatar,
  Button,
  Descriptions,
  Divider,
  Drawer,
  Space,
  Tag,
  Typography,
} from "antd";
import { useState } from "react";
import { useHasPermission } from "../features/auth/useAuth";
import { useT } from "../i18n";
import { CodeTag } from "./CodeTag";
import { EmploymentStatusTag } from "./EmploymentStatusTag";
import { UserAccessDrawer } from "./UserAccessDrawer";

interface EmployeeDetailDrawerProps {
  open: boolean;
  employee: EmployeeMemberItem | null;
  onClose: () => void;
  onEdit?: (employee: EmployeeMemberItem) => void;
}

export function EmployeeDetailDrawer({
  open,
  employee,
  onClose,
  onEdit,
}: EmployeeDetailDrawerProps) {
  const { bi } = useT();
  const [accessOpen, setAccessOpen] = useState(false);
  const canUpdate = useHasPermission(PERMISSIONS.MEMBER_UPDATE);
  const canViewRoles = useHasPermission(PERMISSIONS.ROLE_VIEW);

  return (
    <>
      <Drawer
        title={
          employee ? (
            <div className="flex items-center gap-2.5">
              <Avatar
                size={36}
                src={employee.profileImageUrl}
                icon={<UserOutlined />}
              />
              <div className="min-w-0 leading-tight">
                <div className="truncate text-sm font-bold">
                  {employee.firstName} {employee.lastName}
                  {employee.nickname ? ` (${employee.nickname})` : ""}
                </div>
                <Typography.Text type="secondary" className="text-xs">
                  {employee.employeeCode} · {employee.position.name} ·{" "}
                  {employee.department.name}
                </Typography.Text>
              </div>
            </div>
          ) : (
            bi("ข้อมูลพนักงาน", "Employee Detail")
          )
        }
        open={open}
        onClose={onClose}
        size="large"
        extra={
          employee && (
            <Space size="small">
              {canViewRoles && (
                <Button
                  size="small"
                  icon={<SafetyCertificateOutlined />}
                  onClick={() => setAccessOpen(true)}
                >
                  {bi("จัดการสิทธิ์", "Manage Access")}
                </Button>
              )}
              {canUpdate && onEdit && (
                <Button
                  size="small"
                  type="primary"
                  icon={<EditOutlined />}
                  onClick={() => {
                    onClose();
                    onEdit(employee);
                  }}
                >
                  {bi("แก้ไขข้อมูล", "Edit")}
                </Button>
              )}
            </Space>
          )
        }
      >
        {employee && (
          <div className="space-y-4">
            <Typography.Title level={5} className="!mt-0">
              {bi("ข้อมูลพนักงานและการจ้างงาน", "Employment & Profile Details")}
            </Typography.Title>
            <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
              <Descriptions.Item label={bi("รหัสพนักงาน (HR ID)", "Employee Code")}>
                <CodeTag>{employee.employeeCode}</CodeTag>
              </Descriptions.Item>
              <Descriptions.Item label={bi("สถานะการทำงาน", "Employment Status")}>
                <EmploymentStatusTag status={employee.employmentStatus} />
              </Descriptions.Item>
              <Descriptions.Item label={bi("ชื่อ-นามสกุล", "Full Name")}>
                {employee.firstName} {employee.lastName}
              </Descriptions.Item>
              <Descriptions.Item label={bi("ชื่อเล่น", "Nickname")}>
                {employee.nickname ?? "—"}
              </Descriptions.Item>
              <Descriptions.Item label={bi("แผนก / ทีม", "Department")}>
                {employee.department.name} ({employee.department.code})
              </Descriptions.Item>
              <Descriptions.Item label={bi("ตำแหน่ง", "Position")}>
                {employee.position.name} ({employee.position.code})
              </Descriptions.Item>
              <Descriptions.Item
                label={bi("รูปแบบเวลาทำงาน / คิด OT", "Work Schedule & OT Mode")}
                span={2}
              >
                <Tag
                  color={employee.workScheduleMode === "FLEXIBLE" ? "cyan" : "default"}
                  className="!m-0"
                >
                  {employee.workScheduleMode === "FLEXIBLE"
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
              <Descriptions.Item label={bi("อีเมล", "Email")}>
                {employee.email}
              </Descriptions.Item>
              <Descriptions.Item label={bi("เบอร์โทรศัพท์", "Phone")}>
                {employee.phone ?? "—"}
              </Descriptions.Item>
              <Descriptions.Item label={bi("วันที่เริ่มงาน", "Hire Date")}>
                {employee.hireDate}
              </Descriptions.Item>
              <Descriptions.Item
                label={bi("วันที่ลาออก / พ้นสภาพ", "Resigned / End Date")}
              >
                {employee.resignedAt ?? "—"}
              </Descriptions.Item>
            </Descriptions>

            <Divider className="my-3" />

            <Typography.Title level={5} className="!mt-0">
              {bi("บัญชีเข้าสู่ระบบและบทบาท", "Login Account & Roles")}
            </Typography.Title>
            <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
              <Descriptions.Item label={bi("ชื่อผู้ใช้", "Username")}>
                <CodeTag>{employee.displayUsername ?? employee.username ?? "—"}</CodeTag>
              </Descriptions.Item>
              <Descriptions.Item label={bi("สถานะบัญชี", "Account Status")}>
                <Tag color={employee.isActive ? "green" : "default"} className="!m-0">
                  {employee.isActive
                    ? bi("เปิดใช้งาน", "Active")
                    : bi("ปิดใช้งาน", "Disabled")}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={bi("บทบาทที่ได้รับ", "Assigned Roles")} span={2}>
                <Space size={4} wrap>
                  {employee.roles.length > 0 ? (
                    employee.roles.map((r) => (
                      <Tag key={r.id} color="blue" className="!m-0">
                        {r.code}
                      </Tag>
                    ))
                  ) : (
                    <Typography.Text type="secondary">—</Typography.Text>
                  )}
                </Space>
              </Descriptions.Item>
            </Descriptions>
          </div>
        )}
      </Drawer>

      {employee && (
        <UserAccessDrawer
          userId={accessOpen ? employee.userId : null}
          displayName={`${employee.firstName} ${employee.lastName}`}
          onClose={() => setAccessOpen(false)}
        />
      )}
    </>
  );
}
