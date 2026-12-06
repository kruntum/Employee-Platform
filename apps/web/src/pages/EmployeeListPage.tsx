import {
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
  SearchOutlined,
  UserDeleteOutlined,
} from "@ant-design/icons";
import type {
  EmployeeMemberItem,
  EmploymentStatus,
} from "@employee-platform/shared";
import { EMPLOYMENT_STATUSES, PERMISSIONS } from "@employee-platform/shared";
import {
  App as AntdApp,
  Button,
  DatePicker,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Switch,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs, { type Dayjs } from "dayjs";
import { useState } from "react";
import { useNavigate } from "react-router";
import { CodeTag } from "../components/CodeTag";
import { DataTableCard } from "../components/DataTableCard";
import { EmploymentStatusTag } from "../components/EmploymentStatusTag";
import { PageHeader } from "../components/PageHeader";
import { useHasPermission } from "../features/auth/useAuth";
import {
  useDepartmentsQuery,
  useMembersQuery,
  useOffboardMemberMutation,
  usePositionsQuery,
} from "../features/organization/useOrganization";

interface OffboardFormValues {
  employmentStatus: "RESIGNED" | "TERMINATED";
  resignedAt: Dayjs;
  disableLogin: boolean;
  reason?: string;
}

export function EmployeeListPage() {
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [departmentId, setDepartmentId] = useState<string | undefined>();
  const [positionId, setPositionId] = useState<string | undefined>();
  const [employmentStatus, setEmploymentStatus] = useState<
    EmploymentStatus | undefined
  >();

  const [offboarding, setOffboarding] = useState<EmployeeMemberItem | null>(
    null
  );
  const [offboardForm] = Form.useForm<OffboardFormValues>();

  const canCreate = useHasPermission(PERMISSIONS.MEMBER_CREATE);
  const canUpdate = useHasPermission(PERMISSIONS.MEMBER_UPDATE);
  const canDelete = useHasPermission(PERMISSIONS.MEMBER_DELETE);

  const membersQuery = useMembersQuery({
    page,
    pageSize,
    search: search || undefined,
    departmentId,
    positionId,
    employmentStatus,
  });

  const deptsQuery = useDepartmentsQuery({ page: 1, pageSize: 100 });
  const positionsQuery = usePositionsQuery({ page: 1, pageSize: 100 });
  const offboardMutation = useOffboardMemberMutation();

  const openOffboardModal = (record: EmployeeMemberItem) => {
    setOffboarding(record);
    offboardForm.setFieldsValue({
      employmentStatus: "RESIGNED",
      resignedAt: dayjs(),
      disableLogin: true,
      reason: "",
    });
  };

  const handleOffboard = async (values: OffboardFormValues) => {
    if (!offboarding) return;
    try {
      await offboardMutation.mutateAsync({
        id: offboarding.id,
        body: {
          employmentStatus: values.employmentStatus,
          resignedAt: values.resignedAt.format("YYYY-MM-DD"),
          disableLogin: values.disableLogin,
          reason: values.reason?.trim() || undefined,
        },
      });
      message.success(
        `Offboarded ${offboarding.firstName} ${offboarding.lastName} (history preserved)`
      );
      setOffboarding(null);
      offboardForm.resetFields();
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to offboard employee"
      );
    }
  };

  const columns: ColumnsType<EmployeeMemberItem> = [
    {
      title: "Code",
      dataIndex: "employeeCode",
      key: "employeeCode",
      width: 110,
      render: (val: string) => <CodeTag>{val}</CodeTag>,
    },
    {
      title: "Employee",
      key: "name",
      render: (_, r) => (
        <div>
          <div className="font-medium text-slate-800">
            {r.firstName} {r.lastName}
            {r.nickname ? ` (${r.nickname})` : ""}
          </div>
          <div className="text-xs text-slate-500">
            @{r.username ?? "—"} · {r.email}
          </div>
        </div>
      ),
    },
    {
      title: "Department",
      key: "department",
      render: (_, r) => (
        <span className="inline-flex items-center gap-1.5">
          <CodeTag>{r.department.code}</CodeTag>
          <span>{r.department.name}</span>
        </span>
      ),
    },
    {
      title: "Position",
      key: "position",
      render: (_, r) => r.position.name,
    },
    {
      title: "Employment",
      dataIndex: "employmentStatus",
      key: "employmentStatus",
      width: 120,
      render: (status: EmploymentStatus) => (
        <EmploymentStatusTag status={status} />
      ),
    },
    {
      title: "Login",
      dataIndex: "isActive",
      key: "isActive",
      width: 100,
      render: (active: boolean) => (
        <Tag color={active ? "green" : "default"} className="!m-0">
          {active ? "Enabled" : "Disabled"}
        </Tag>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      width: 240,
      fixed: "right",
      render: (_, record) => (
        <Space size="small">
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/employees/${record.id}`)}
          >
            View
          </Button>
          {canUpdate && (
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => navigate(`/employees/${record.id}/edit`)}
            >
              Edit
            </Button>
          )}
          {canDelete &&
            record.employmentStatus !== "RESIGNED" &&
            record.employmentStatus !== "TERMINATED" && (
              <Button
                size="small"
                danger
                icon={<UserDeleteOutlined />}
                onClick={() => openOffboardModal(record)}
              >
                Offboard
              </Button>
            )}
        </Space>
      ),
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <PageHeader
        title="Employees"
        subtitle="Directory of active and historical company employees"
        extra={
          canCreate && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate("/employees/new")}
            >
              Add Employee
            </Button>
          )
        }
      />

      <DataTableCard<EmployeeMemberItem>
        rowKey="id"
        columns={columns}
        dataSource={membersQuery.data?.data ?? []}
        loading={membersQuery.isLoading}
        toolbar={
          <>
            <Input
              allowClear
              className="max-w-xs"
              prefix={<SearchOutlined className="text-slate-400" />}
              placeholder="Search code, name, username..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <Select
              allowClear
              placeholder="Department"
              className="w-48"
              value={departmentId}
              onChange={(val) => {
                setDepartmentId(val);
                setPage(1);
              }}
              options={(deptsQuery.data?.data ?? []).map((d) => ({
                label: `${d.code} — ${d.name}`,
                value: d.id,
              }))}
            />
            <Select
              allowClear
              placeholder="Position"
              className="w-48"
              value={positionId}
              onChange={(val) => {
                setPositionId(val);
                setPage(1);
              }}
              options={(positionsQuery.data?.data ?? []).map((p) => ({
                label: p.name,
                value: p.id,
              }))}
            />
            <Select
              allowClear
              placeholder="Employment Status"
              className="w-44"
              value={employmentStatus}
              onChange={(val) => {
                setEmploymentStatus(val);
                setPage(1);
              }}
              options={EMPLOYMENT_STATUSES.map((s) => ({ label: s, value: s }))}
            />
          </>
        }
        pagination={{
          current: page,
          pageSize,
          total: membersQuery.data?.meta.total ?? 0,
          onChange: (next, nextSize) => {
            setPage(next);
            if (nextSize !== pageSize) setPageSize(nextSize);
          },
        }}
      />

      <Modal
        title={`Offboard Employee: ${offboarding ? `${offboarding.firstName} ${offboarding.lastName}` : ""}`}
        open={Boolean(offboarding)}
        onCancel={() => setOffboarding(null)}
        onOk={() => offboardForm.submit()}
        okText="Confirm Offboard"
        okButtonProps={{ danger: true }}
        confirmLoading={offboardMutation.isPending}
        destroyOnHidden
      >
        <Typography.Paragraph type="secondary" className="text-sm">
          Employment history will be preserved. You can optionally disable login
          access and revoke all active sessions immediately.
        </Typography.Paragraph>
        <Form<OffboardFormValues>
          form={offboardForm}
          layout="vertical"
          onFinish={(values) => void handleOffboard(values)}
        >
          <Form.Item
            label="Final Employment Status"
            name="employmentStatus"
            rules={[{ required: true }]}
          >
            <Select
              options={[
                { label: "RESIGNED", value: "RESIGNED" },
                { label: "TERMINATED", value: "TERMINATED" },
              ]}
            />
          </Form.Item>
          <Form.Item
            label="Effective Date"
            name="resignedAt"
            rules={[{ required: true, message: "Effective date is required" }]}
          >
            <DatePicker className="w-full" format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item
            label="Disable Login & Revoke Active Sessions"
            name="disableLogin"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
          <Form.Item label="Reason / Notes" name="reason">
            <Input.TextArea rows={3} placeholder="Optional audit note" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
