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

export function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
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
        title="Employee not found"
        extra={
          <Button type="primary" onClick={() => navigate("/employees")}>
            Back to Employees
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
            Employees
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
              Manage Access
            </Button>
          )}
          {canUpdate && (
            <Button
              type="primary"
              icon={<EditOutlined />}
              onClick={() => navigate(`/employees/${member.id}/edit`)}
            >
              Edit Employee
            </Button>
          )}
        </Space>
      </div>

      <Card title="Employment & Profile Details">
        <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
          <Descriptions.Item label="Employee Code">
            <CodeTag>{member.employeeCode}</CodeTag>
          </Descriptions.Item>
          <Descriptions.Item label="Employment Status">
            <EmploymentStatusTag status={member.employmentStatus} />
          </Descriptions.Item>
          <Descriptions.Item label="Full Name">
            {member.firstName} {member.lastName}
          </Descriptions.Item>
          <Descriptions.Item label="Nickname">
            {member.nickname ?? "—"}
          </Descriptions.Item>
          <Descriptions.Item label="Department">
            {member.department.name} ({member.department.code})
          </Descriptions.Item>
          <Descriptions.Item label="Position">
            {member.position.name} ({member.position.code})
          </Descriptions.Item>
          <Descriptions.Item label="Email">{member.email}</Descriptions.Item>
          <Descriptions.Item label="Phone">
            {member.phone ?? "—"}
          </Descriptions.Item>
          <Descriptions.Item label="Hire Date">
            {member.hireDate}
          </Descriptions.Item>
          <Descriptions.Item label="Resigned / End Date">
            {member.resignedAt ?? "—"}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title="Login Account & Access">
        <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
          <Descriptions.Item label="Username">
            <CodeTag>{member.username ?? "—"}</CodeTag>
          </Descriptions.Item>
          <Descriptions.Item label="Login Status">
            <Tag color={member.isActive ? "green" : "default"}>
              {member.isActive ? "Enabled" : "Disabled"}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Assigned Roles" span={2}>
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
