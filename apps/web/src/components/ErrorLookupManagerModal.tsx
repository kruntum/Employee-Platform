import { CheckOutlined, CloseOutlined, EditOutlined } from "@ant-design/icons";
import type { ErrorLookupOption } from "@employee-platform/shared";
import {
  Button,
  Form,
  Input,
  Modal,
  Space,
  Switch,
  Table,
  Tabs,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useState } from "react";
import { CodeTag } from "./CodeTag";
import {
  useCreateErrorCostTypeMutation,
  useCreateErrorDocumentTypeMutation,
  useErrorCostTypesQuery,
  useErrorDocumentTypesQuery,
  useUpdateErrorCostTypeMutation,
  useUpdateErrorDocumentTypeMutation,
} from "../features/error-reporting/useErrorReporting";
import { useT } from "../i18n";
import { useUiStore } from "../stores/ui.store";

interface ErrorLookupManagerModalProps {
  open: boolean;
  onClose: () => void;
}

export function ErrorLookupManagerModal({
  open,
  onClose,
}: ErrorLookupManagerModalProps) {
  const { t, bi } = useT();
  const tableDensity = useUiStore((s) => s.tableDensity);
  const [docForm] = Form.useForm();
  const [costForm] = Form.useForm();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");

  const { data: docTypes = [], isLoading: docLoading } =
    useErrorDocumentTypesQuery();
  const { data: costTypes = [], isLoading: costLoading } =
    useErrorCostTypesQuery();

  const createDocMutation = useCreateErrorDocumentTypeMutation();
  const updateDocMutation = useUpdateErrorDocumentTypeMutation();
  const createCostMutation = useCreateErrorCostTypeMutation();
  const updateCostMutation = useUpdateErrorCostTypeMutation();

  const handleAddDoc = async () => {
    try {
      const v = await docForm.validateFields();
      await createDocMutation.mutateAsync({
        code: (v.code as string).trim().toUpperCase(),
        name: (v.name as string).trim(),
        description: v.description?.trim() || null,
      });
      docForm.resetFields();
      message.success(bi("เพิ่มประเภทเอกสารเรียบร้อยแล้ว", "Document type added"));
    } catch (err) {
      if (err instanceof Error) message.error(err.message);
    }
  };

  const handleAddCost = async () => {
    try {
      const v = await costForm.validateFields();
      await createCostMutation.mutateAsync({
        code: (v.code as string).trim().toUpperCase(),
        name: (v.name as string).trim(),
        description: v.description?.trim() || null,
      });
      costForm.resetFields();
      message.success(bi("เพิ่มประเภทค่าใช้จ่ายเรียบร้อยแล้ว", "Cost type added"));
    } catch (err) {
      if (err instanceof Error) message.error(err.message);
    }
  };

  const buildColumns = (
    kind: "doc" | "cost"
  ): ColumnsType<ErrorLookupOption> => {
    const updateMut = kind === "doc" ? updateDocMutation : updateCostMutation;
    return [
      {
        title: t("common.code"),
        dataIndex: "code",
        width: 120,
        render: (v: string) => <CodeTag>{v}</CodeTag>,
      },
      {
        title: t("common.name"),
        dataIndex: "name",
        render: (val: string, record) =>
          editingId === record.id ? (
            <Input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
            />
          ) : (
            val
          ),
      },
      {
        title: t("common.description"),
        dataIndex: "description",
        render: (val: string | null, record) =>
          editingId === record.id ? (
            <Input
              value={editDesc}
              placeholder={bi("คำอธิบาย (ไม่บังคับ)", "Description (optional)")}
              onChange={(e) => setEditDesc(e.target.value)}
            />
          ) : (
            val || "—"
          ),
      },
      {
        title: t("common.status"),
        dataIndex: "isActive",
        width: 90,
        render: (active: boolean, record) => (
          <Switch
            checked={active}
            loading={updateMut.isPending}
            onChange={(checked) => {
              updateMut.mutate(
                { id: record.id, body: { isActive: checked } },
                {
                  onSuccess: () => message.success(t("common.savedSuccess")),
                  onError: (e) => message.error(e.message),
                }
              );
            }}
          />
        ),
      },
      {
        title: t("common.actions"),
        key: "actions",
        width: 90,
        render: (_, record) =>
          editingId === record.id ? (
            <Space size={4}>
              <Button
                type="primary"
                icon={<CheckOutlined />}
                loading={updateMut.isPending}
                onClick={() => {
                  if (!editName.trim()) return;
                  updateMut.mutate(
                    {
                      id: record.id,
                      body: {
                        name: editName.trim(),
                        description: editDesc.trim() || null,
                      },
                    },
                    {
                      onSuccess: () => {
                        message.success(t("common.savedSuccess"));
                        setEditingId(null);
                      },
                      onError: (e) => message.error(e.message),
                    }
                  );
                }}
              />
              <Button
                icon={<CloseOutlined />}
                onClick={() => setEditingId(null)}
              />
            </Space>
          ) : (
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => {
                setEditingId(record.id);
                setEditName(record.name);
                setEditDesc(record.description ?? "");
              }}
            />
          ),
      },
    ];
  };

  return (
    <Modal
      title={t("err.jobs.lookups")}
      open={open}
      onCancel={() => {
        setEditingId(null);
        onClose();
      }}
      footer={null}
      width={720}
      destroyOnClose
    >
      <Tabs
        onChange={() => setEditingId(null)}
        items={[
          {
            key: "docTypes",
            label: `${t("err.reports.docType")} (${docTypes.length})`,
            children: (
              <div className="flex flex-col gap-3">
                <Form
                  form={docForm}
                  layout="inline"
                  onFinish={() => void handleAddDoc()}
                  className="gap-y-2"
                >
                  <Form.Item
                    name="code"
                    rules={[{ required: true, message: t("common.code") }]}
                  >
                    <Input placeholder="Code (e.g. FORM_E)" className="w-36" />
                  </Form.Item>
                  <Form.Item
                    name="name"
                    rules={[{ required: true, message: t("common.name") }]}
                  >
                    <Input
                      placeholder={bi("ชื่อประเภทเอกสาร", "Document Type Name")}
                      className="w-56"
                    />
                  </Form.Item>
                  <Button
                    type="primary"
                    htmlType="submit"
                    loading={createDocMutation.isPending}
                  >
                    {t("common.add")}
                  </Button>
                </Form>
                <Table<ErrorLookupOption>
                  rowKey="id"
                  size={tableDensity}
                  loading={docLoading}
                  dataSource={docTypes}
                  columns={buildColumns("doc")}
                  pagination={false}
                  scroll={{ y: 320 }}
                />
              </div>
            ),
          },
          {
            key: "costTypes",
            label: `${bi("ประเภทค่าใช้จ่าย", "Cost Types")} (${costTypes.length})`,
            children: (
              <div className="flex flex-col gap-3">
                <Form
                  form={costForm}
                  layout="inline"
                  onFinish={() => void handleAddCost()}
                  className="gap-y-2"
                >
                  <Form.Item
                    name="code"
                    rules={[{ required: true, message: t("common.code") }]}
                  >
                    <Input placeholder="Code (e.g. STORAGE)" className="w-36" />
                  </Form.Item>
                  <Form.Item
                    name="name"
                    rules={[{ required: true, message: t("common.name") }]}
                  >
                    <Input
                      placeholder={bi("ชื่อประเภทค่าใช้จ่าย", "Cost Type Name")}
                      className="w-56"
                    />
                  </Form.Item>
                  <Button
                    type="primary"
                    htmlType="submit"
                    loading={createCostMutation.isPending}
                  >
                    {t("common.add")}
                  </Button>
                </Form>
                <Table<ErrorLookupOption>
                  rowKey="id"
                  size={tableDensity}
                  loading={costLoading}
                  dataSource={costTypes}
                  columns={buildColumns("cost")}
                  pagination={false}
                  scroll={{ y: 320 }}
                />
              </div>
            ),
          },
        ]}
      />
    </Modal>
  );
}
