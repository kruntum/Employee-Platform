import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import type { PositionItem } from "@employee-platform/shared";
import { PERMISSIONS } from "@employee-platform/shared";
import {
  App as AntdApp,
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useState } from "react";
import { CodeTag } from "../components/CodeTag";
import { DataTableCard } from "../components/DataTableCard";
import { PageHeader } from "../components/PageHeader";
import { useHasPermission } from "../features/auth/useAuth";
import {
  useCreatePositionMutation,
  useDeletePositionMutation,
  usePositionsQuery,
  useUpdatePositionMutation,
} from "../features/organization/useOrganization";
import { useT } from "../i18n";

interface PositionFormValues {
  code: string;
  name: string;
  description?: string;
  isActive: boolean;
}

export function PositionsPage() {
  const { message } = AntdApp.useApp();
  const { bi } = useT();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [isActiveFilter, setIsActiveFilter] = useState<boolean | undefined>();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PositionItem | null>(null);
  const [form] = Form.useForm<PositionFormValues>();

  const canManage = useHasPermission(PERMISSIONS.POSITION_MANAGE);
  const query = usePositionsQuery({
    page,
    pageSize,
    search: search || undefined,
    isActive: isActiveFilter,
  });

  const createMutation = useCreatePositionMutation();
  const updateMutation = useUpdatePositionMutation();
  const deleteMutation = useDeletePositionMutation();

  const openCreate = () => {
    setEditing(null);
    form.setFieldsValue({ code: "", name: "", description: "", isActive: true });
    setModalOpen(true);
  };

  const openEdit = (item: PositionItem) => {
    setEditing(item);
    form.setFieldsValue({
      code: item.code,
      name: item.name,
      description: item.description ?? "",
      isActive: item.isActive,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (values: PositionFormValues) => {
    try {
      if (editing) {
        await updateMutation.mutateAsync({
          id: editing.id,
          body: {
            code: values.code,
            name: values.name,
            description: values.description || null,
            isActive: values.isActive,
          },
        });
        message.success(bi("อัปเดตตำแหน่งงานเรียบร้อยแล้ว", "Position updated"));
      } else {
        await createMutation.mutateAsync({
          code: values.code,
          name: values.name,
          description: values.description || null,
          isActive: values.isActive,
        });
        message.success(bi("สร้างตำแหน่งงานเรียบร้อยแล้ว", "Position created"));
      }
      setModalOpen(false);
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : bi("บันทึกตำแหน่งงานไม่สำเร็จ", "Failed to save position")
      );
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
      message.success(bi("ลบตำแหน่งงานเรียบร้อยแล้ว", "Position deleted"));
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : bi("ลบตำแหน่งงานไม่สำเร็จ", "Failed to delete position")
      );
    }
  };

  const columns: ColumnsType<PositionItem> = [
    {
      title: bi("รหัส", "Code"),
      dataIndex: "code",
      key: "code",
      render: (val: string) => <CodeTag>{val}</CodeTag>,
    },
    { title: bi("ชื่อตำแหน่ง", "Name"), dataIndex: "name", key: "name" },
    {
      title: bi("รายละเอียด", "Description"),
      dataIndex: "description",
      key: "description",
      render: (val: string | null) => val ?? "—",
    },
    {
      title: bi("พนักงาน", "Employees"),
      dataIndex: "employeeCount",
      key: "employeeCount",
      render: (val: number) => <Tag>{val}</Tag>,
    },
    {
      title: bi("สถานะ", "Status"),
      dataIndex: "isActive",
      key: "isActive",
      render: (val: boolean) => (
        <Tag color={val ? "green" : "default"}>
          {val ? bi("ใช้งานอยู่", "Active") : bi("ปิดใช้งาน", "Inactive")}
        </Tag>
      ),
    },
    ...(canManage
      ? [
          {
            title: bi("จัดการ", "Actions"),
            key: "actions",
            fixed: "right" as const,
            render: (_: unknown, record: PositionItem) => (
              <Space>
                <Button
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => openEdit(record)}
                >
                  {bi("แก้ไข", "Edit")}
                </Button>
                <Popconfirm
                  title={bi("ยืนยันลบตำแหน่งนี้?", "Delete this position?")}
                  description={bi(
                    "สามารถลบได้เฉพาะตำแหน่งที่ไม่มีพนักงานดำรงตำแหน่งอยู่",
                    "Only positions with 0 employees can be deleted."
                  )}
                  onConfirm={() => void handleDelete(record.id)}
                  disabled={record.employeeCount > 0}
                >
                  <Button
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    disabled={record.employeeCount > 0}
                  >
                    {bi("ลบ", "Delete")}
                  </Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <PageHeader
        title={bi("ตำแหน่งงาน", "Positions")}
        subtitle={bi(
          "จัดการตำแหน่งงานมาตรฐานภายในบริษัท",
          "Manage job titles and positions across the company"
        )}
        extra={
          canManage && (
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              {bi("เพิ่มตำแหน่ง", "New Position")}
            </Button>
          )
        }
      />

      <DataTableCard<PositionItem>
        rowKey="id"
        columns={columns}
        dataSource={query.data?.data ?? []}
        loading={query.isLoading}
        toolbar={
          <>
            <Input
              allowClear
              className="max-w-xs"
              prefix={<SearchOutlined className="text-slate-400" />}
              placeholder={bi("ค้นหารหัสหรือชื่อตำแหน่ง...", "Search code or name...")}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <Select
              allowClear
              placeholder={bi("สถานะ", "Status")}
              className="w-36"
              value={isActiveFilter}
              onChange={(val) => {
                setIsActiveFilter(val);
                setPage(1);
              }}
              options={[
                { label: bi("ใช้งานอยู่", "Active"), value: true },
                { label: bi("ปิดใช้งาน", "Inactive"), value: false },
              ]}
            />
          </>
        }
        pagination={{
          current: page,
          pageSize,
          total: query.data?.meta.total ?? 0,
          onChange: (next, nextSize) => {
            setPage(next);
            if (nextSize !== pageSize) setPageSize(nextSize);
          },
        }}
      />

      <Modal
        title={
          editing
            ? bi(`แก้ไขตำแหน่ง: ${editing.code}`, `Edit Position: ${editing.code}`)
            : bi("เพิ่มตำแหน่งใหม่", "New Position")
        }
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        destroyOnHidden
      >
        <Form<PositionFormValues>
          form={form}
          layout="vertical"
          onFinish={(v) => void handleSubmit(v)}
        >
          <Form.Item
            label={bi("รหัสตำแหน่ง", "Code")}
            name="code"
            rules={[
              { required: true, message: bi("กรุณากรอกรหัสตำแหน่ง", "Code is required") },
              { min: 2, message: bi("อย่างน้อย 2 ตัวอักษร", "Minimum 2 characters") },
            ]}
          >
            <Input placeholder="e.g. SWE, CS, SPEC" />
          </Form.Item>
          <Form.Item
            label={bi("ชื่อตำแหน่ง", "Position Name")}
            name="name"
            rules={[{ required: true, message: bi("กรุณากรอกชื่อตำแหน่ง", "Name is required") }]}
          >
            <Input placeholder={bi("เช่น เจ้าหน้าที่ส่งออก", "e.g. Software Engineer")} />
          </Form.Item>
          <Form.Item label={bi("รายละเอียด", "Description")} name="description">
            <Input.TextArea rows={3} placeholder={bi("ไม่บังคับ", "Optional")} />
          </Form.Item>
          <Form.Item label={bi("เปิดใช้งาน", "Active")} name="isActive" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
