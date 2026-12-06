import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import type { DepartmentItem } from "@employee-platform/shared";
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
  useCreateDepartmentMutation,
  useDeleteDepartmentMutation,
  useDepartmentsQuery,
  useUpdateDepartmentMutation,
} from "../features/organization/useOrganization";

interface DepartmentFormValues {
  code: string;
  name: string;
  description?: string;
  isActive: boolean;
}

export function DepartmentsPage() {
  const { message } = AntdApp.useApp();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [isActiveFilter, setIsActiveFilter] = useState<boolean | undefined>();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DepartmentItem | null>(null);
  const [form] = Form.useForm<DepartmentFormValues>();

  const canManage = useHasPermission(PERMISSIONS.DEPARTMENT_MANAGE);
  const query = useDepartmentsQuery({
    page,
    pageSize,
    search: search || undefined,
    isActive: isActiveFilter,
  });

  const createMutation = useCreateDepartmentMutation();
  const updateMutation = useUpdateDepartmentMutation();
  const deleteMutation = useDeleteDepartmentMutation();

  const openCreate = () => {
    setEditing(null);
    form.setFieldsValue({ code: "", name: "", description: "", isActive: true });
    setModalOpen(true);
  };

  const openEdit = (item: DepartmentItem) => {
    setEditing(item);
    form.setFieldsValue({
      code: item.code,
      name: item.name,
      description: item.description ?? "",
      isActive: item.isActive,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (values: DepartmentFormValues) => {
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
        message.success("Department updated");
      } else {
        await createMutation.mutateAsync({
          code: values.code,
          name: values.name,
          description: values.description || null,
          isActive: values.isActive,
        });
        message.success("Department created");
      }
      setModalOpen(false);
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to save department"
      );
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
      message.success("Department deleted");
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to delete department"
      );
    }
  };

  const columns: ColumnsType<DepartmentItem> = [
    {
      title: "Code",
      dataIndex: "code",
      key: "code",
      render: (val: string) => <CodeTag>{val}</CodeTag>,
    },
    { title: "Name", dataIndex: "name", key: "name" },
    {
      title: "Description",
      dataIndex: "description",
      key: "description",
      render: (val: string | null) => val ?? "—",
    },
    {
      title: "Employees",
      dataIndex: "employeeCount",
      key: "employeeCount",
      render: (val: number) => <Tag>{val}</Tag>,
    },
    {
      title: "Status",
      dataIndex: "isActive",
      key: "isActive",
      render: (val: boolean) => (
        <Tag color={val ? "green" : "default"}>
          {val ? "Active" : "Inactive"}
        </Tag>
      ),
    },
    ...(canManage
      ? [
          {
            title: "Actions",
            key: "actions",
            fixed: "right" as const,
            render: (_: unknown, record: DepartmentItem) => (
              <Space>
                <Button
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => openEdit(record)}
                >
                  Edit
                </Button>
                <Popconfirm
                  title="Delete this department?"
                  description="Only departments with 0 employees can be deleted."
                  onConfirm={() => void handleDelete(record.id)}
                  disabled={record.employeeCount > 0}
                >
                  <Button
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    disabled={record.employeeCount > 0}
                  >
                    Delete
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
        title="Departments"
        subtitle="Manage company departments (each employee belongs to one department)"
        extra={
          canManage && (
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              New Department
            </Button>
          )
        }
      />

      <DataTableCard<DepartmentItem>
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
              placeholder="Search code or name..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <Select
              allowClear
              placeholder="Status"
              className="w-36"
              value={isActiveFilter}
              onChange={(val) => {
                setIsActiveFilter(val);
                setPage(1);
              }}
              options={[
                { label: "Active", value: true },
                { label: "Inactive", value: false },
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
        title={editing ? `Edit Department: ${editing.code}` : "New Department"}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        destroyOnHidden
      >
        <Form<DepartmentFormValues>
          form={form}
          layout="vertical"
          onFinish={(v) => void handleSubmit(v)}
        >
          <Form.Item
            label="Code"
            name="code"
            rules={[
              { required: true, message: "Code is required" },
              { min: 2, message: "Minimum 2 characters" },
            ]}
          >
            <Input placeholder="e.g. ENG, HR, FIN" />
          </Form.Item>
          <Form.Item
            label="Department Name"
            name="name"
            rules={[{ required: true, message: "Name is required" }]}
          >
            <Input placeholder="e.g. Engineering" />
          </Form.Item>
          <Form.Item label="Description" name="description">
            <Input.TextArea rows={3} placeholder="Optional" />
          </Form.Item>
          <Form.Item label="Active" name="isActive" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
