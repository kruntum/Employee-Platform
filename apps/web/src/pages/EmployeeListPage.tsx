import {
  DownloadOutlined,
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
import { EmployeeDetailDrawer } from "../components/EmployeeDetailDrawer";
import { EmployeeFormDrawer } from "../components/EmployeeFormDrawer";
import { EmploymentStatusTag } from "../components/EmploymentStatusTag";
import { PageHeader } from "../components/PageHeader";
import { useHasPermission } from "../features/auth/useAuth";
import { exportEmployeesToExcel } from "../features/organization/employee-excel-export";
import {
  useDepartmentsQuery,
  useMembersQuery,
  useOffboardMemberMutation,
  usePositionsQuery,
} from "../features/organization/useOrganization";
import { useT } from "../i18n";
import { apiClient } from "../services/api";

interface OffboardFormValues {
  employmentStatus: "RESIGNED" | "TERMINATED";
  resignedAt: Dayjs;
  disableLogin: boolean;
  reason?: string;
}

export function EmployeeListPage() {
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const { bi } = useT();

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
  const [formDrawerOpen, setFormDrawerOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] =
    useState<EmployeeMemberItem | null>(null);
  const [viewingEmployee, setViewingEmployee] =
    useState<EmployeeMemberItem | null>(null);
  const [exporting, setExporting] = useState(false);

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

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const all: EmployeeMemberItem[] = [];
      let p = 1;
      let totalPages = 1;
      do {
        const res = await apiClient.members.list({
          page: p,
          pageSize: 100,
          search: search || undefined,
          departmentId,
          positionId,
          employmentStatus,
        });
        all.push(...res.data);
        totalPages = res.meta.totalPages;
        p += 1;
      } while (p <= totalPages && p <= 20);

      if (all.length === 0) {
        message.warning(bi("ไม่พบข้อมูลพนักงานสำหรับส่งออก", "No employees to export"));
        return;
      }
      exportEmployeesToExcel(all);
      message.success(
        bi(`ส่งออกข้อมูลพนักงานเป็น Excel เรียบร้อยแล้ว (${all.length} คน)`, `Exported ${all.length} employees`)
      );
    } catch {
      message.error(bi("ส่งออกไฟล์ Excel ไม่สำเร็จ", "Failed to export Excel"));
    } finally {
      setExporting(false);
    }
  };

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
        bi(
          `บันทึกการพ้นสภาพของ ${offboarding.firstName} ${offboarding.lastName} แล้ว (เก็บรักษาประวัติเดิม)`,
          `Offboarded ${offboarding.firstName} ${offboarding.lastName} (history preserved)`
        )
      );
      setOffboarding(null);
      offboardForm.resetFields();
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : bi("บันทึกการพ้นสภาพไม่สำเร็จ", "Failed to offboard employee")
      );
    }
  };

  const columns: ColumnsType<EmployeeMemberItem> = [
    {
      title: bi("รหัสพนักงาน", "Code"),
      dataIndex: "employeeCode",
      key: "employeeCode",
      width: 110,
      render: (val: string) => <CodeTag>{val}</CodeTag>,
    },
    {
      title: bi("พนักงาน", "Employee"),
      key: "name",
      render: (_, r) => (
        <div>
          <div className="flex items-center gap-1.5">
            <Typography.Text strong>
              {r.firstName} {r.lastName}
              {r.nickname ? ` (${r.nickname})` : ""}
            </Typography.Text>
            {r.workScheduleMode === "FLEXIBLE" && (
              <Tag color="cyan" className="!m-0 !text-[10px]">
                {bi("ยืดหยุ่น/หลายรอบ", "Flexible")}
              </Tag>
            )}
          </div>
          <Typography.Text type="secondary" className="block text-xs">
            @{r.username ?? "—"} · {r.email}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: bi("แผนก / ทีม", "Department"),
      key: "department",
      render: (_, r) => (
        <span className="inline-flex items-center gap-1.5">
          <CodeTag>{r.department.code}</CodeTag>
          <span>{r.department.name}</span>
        </span>
      ),
    },
    {
      title: bi("ตำแหน่ง", "Position"),
      key: "position",
      render: (_, r) => r.position.name,
    },
    {
      title: bi("สถานะการทำงาน", "Employment"),
      dataIndex: "employmentStatus",
      key: "employmentStatus",
      width: 120,
      render: (status: EmploymentStatus) => (
        <EmploymentStatusTag status={status} />
      ),
    },
    {
      title: bi("บัญชีล็อกอิน", "Login"),
      dataIndex: "isActive",
      key: "isActive",
      width: 100,
      render: (active: boolean) => (
        <Tag color={active ? "green" : "default"} className="!m-0">
          {active ? bi("เปิดใช้งาน", "Enabled") : bi("ปิดใช้งาน", "Disabled")}
        </Tag>
      ),
    },
    {
      title: bi("จัดการ", "Actions"),
      key: "actions",
      width: 240,
      fixed: "right",
      render: (_, record) => (
        <Space size="small">
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => setViewingEmployee(record)}
          >
            {bi("ดูข้อมูล", "View")}
          </Button>
          {canUpdate && (
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => {
                setEditingEmployee(record);
                setFormDrawerOpen(true);
              }}
            >
              {bi("แก้ไข", "Edit")}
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
                {bi("พ้นสภาพ", "Offboard")}
              </Button>
            )}
        </Space>
      ),
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <PageHeader
        title={bi("พนักงาน", "Employees")}
        subtitle={bi(
          "ทะเบียนพนักงานที่ปฏิบัติงานอยู่และประวัติพนักงานเดิมทั้งหมด",
          "Directory of active and historical company employees"
        )}
        extra={
          <Space>
            <Button
              icon={<DownloadOutlined />}
              loading={exporting}
              onClick={() => void handleExportExcel()}
            >
              {bi("ส่งออก Excel", "Export Excel")}
            </Button>
            {canCreate && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => {
                  setEditingEmployee(null);
                  setFormDrawerOpen(true);
                }}
              >
                {bi("เพิ่มพนักงาน", "Add Employee")}
              </Button>
            )}
          </Space>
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
              placeholder={bi(
                "ค้นหารหัส, ชื่อ, ชื่อผู้ใช้...",
                "Search code, name, username..."
              )}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <Select
              allowClear
              placeholder={bi("แผนก / ทีม", "Department")}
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
              placeholder={bi("ตำแหน่ง", "Position")}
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
              placeholder={bi("สถานะการทำงาน", "Employment Status")}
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
        title={bi(
          `บันทึกการพ้นสภาพ: ${offboarding ? `${offboarding.firstName} ${offboarding.lastName}` : ""}`,
          `Offboard Employee: ${offboarding ? `${offboarding.firstName} ${offboarding.lastName}` : ""}`
        )}
        open={Boolean(offboarding)}
        onCancel={() => setOffboarding(null)}
        onOk={() => offboardForm.submit()}
        okText={bi("ยืนยันการพ้นสภาพ", "Confirm Offboard")}
        okButtonProps={{ danger: true }}
        confirmLoading={offboardMutation.isPending}
        destroyOnHidden
      >
        <Typography.Paragraph type="secondary" className="text-sm">
          {bi(
            "ประวัติการทำงานจะยังคงถูกเก็บรักษาไว้ในระบบ และคุณสามารถเลือกปิดสิทธิ์ล็อกอินพร้อมยกเลิกเซสชันทั้งหมดได้ทันที",
            "Employment history will be preserved. You can optionally disable login access and revoke all active sessions immediately."
          )}
        </Typography.Paragraph>
        <Form<OffboardFormValues>
          form={offboardForm}
          layout="vertical"
          onFinish={(values) => void handleOffboard(values)}
        >
          <Form.Item
            label={bi("สถานะพ้นสภาพ", "Final Employment Status")}
            name="employmentStatus"
            rules={[{ required: true }]}
          >
            <Select
              options={[
                { label: bi("ลาออก (RESIGNED)", "RESIGNED"), value: "RESIGNED" },
                { label: bi("เลิกจ้าง (TERMINATED)", "TERMINATED"), value: "TERMINATED" },
              ]}
            />
          </Form.Item>
          <Form.Item
            label={bi("วันที่มีผล", "Effective Date")}
            name="resignedAt"
            rules={[
              {
                required: true,
                message: bi("กรุณาระบุวันที่มีผล", "Effective date is required"),
              },
            ]}
          >
            <DatePicker className="w-full" format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item
            label={bi(
              "ปิดสิทธิ์เข้าสู่ระบบและยกเลิกเซสชันทั้งหมด",
              "Disable Login & Revoke Active Sessions"
            )}
            name="disableLogin"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
          <Form.Item label={bi("เหตุผล / หมายเหตุ", "Reason / Notes")} name="reason">
            <Input.TextArea rows={3} placeholder={bi("หมายเหตุเพิ่มเติม (ไม่บังคับ)", "Optional audit note")} />
          </Form.Item>
        </Form>
      </Modal>
      <EmployeeDetailDrawer
        open={Boolean(viewingEmployee)}
        employee={viewingEmployee}
        onClose={() => setViewingEmployee(null)}
        onEdit={(emp) => {
          setEditingEmployee(emp);
          setFormDrawerOpen(true);
        }}
      />
      <EmployeeFormDrawer
        open={formDrawerOpen}
        employee={editingEmployee}
        onClose={() => {
          setFormDrawerOpen(false);
          setEditingEmployee(null);
        }}
      />
    </div>
  );
}
