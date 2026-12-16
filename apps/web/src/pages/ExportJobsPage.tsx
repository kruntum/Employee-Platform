import {
  EditOutlined,
  EyeOutlined,
  FileExcelOutlined,
  PlusOutlined,
  TagsOutlined,
} from "@ant-design/icons";
import {
  PERMISSIONS,
  type ExportJobCompleteness,
  type ExportJobItem,
} from "@employee-platform/shared";
import {
  Button,
  DatePicker,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Tag,
  Tooltip,
  Typography,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { useState } from "react";
import { CodeTag } from "../components/CodeTag";
import { DataTableCard } from "../components/DataTableCard";
import { ErrorLookupManagerModal } from "../components/ErrorLookupManagerModal";
import { ExportJobsExcelImportModal } from "../components/ExportJobsExcelImportModal";
import { PageHeader } from "../components/PageHeader";
import { useHasPermission } from "../features/auth/useAuth";
import {
  COMPLETENESS_META,
  getCompletenessOptions,
} from "../features/error-reporting/constants";
import { EXPORT_JOBS_EXCEL_TEMPLATE_HEADERS } from "../features/error-reporting/excel-import";
import {
  useCreateExportJobMutation,
  useExportJobsQuery,
  useUpdateExportJobMutation,
} from "../features/error-reporting/useErrorReporting";
import { useT } from "../i18n";

const { RangePicker } = DatePicker;

export function ExportJobsPage() {
  const { lang, t, bi } = useT();
  const canManageErrorOptions = useHasPermission(PERMISSIONS.ERROR_RECORD_MANAGE);
  const canManageExportJobs = useHasPermission(PERMISSIONS.EXPORT_JOB_MANAGE);
  const canImport = useHasPermission(PERMISSIONS.EXPORT_JOB_IMPORT);
  const completenessOptions = getCompletenessOptions(lang);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [dateRange, setDateRange] = useState<[string, string] | null>(null);
  const [completeness, setCompleteness] = useState<
    ExportJobCompleteness | undefined
  >();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<ExportJobItem | null>(null);
  const [form] = Form.useForm();

  const [lookupModalOpen, setLookupModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [viewingJob, setViewingJob] = useState<ExportJobItem | null>(null);

  const jobsQuery = useExportJobsQuery({
    page,
    pageSize,
    search: search.trim() || undefined,
    from: dateRange?.[0],
    to: dateRange?.[1],
    dataCompleteness: completeness,
  });

  const createJobMutation = useCreateExportJobMutation();
  const updateJobMutation = useUpdateExportJobMutation();

  const openCreateModal = () => {
    setEditingJob(null);
    form.resetFields();
    form.setFieldsValue({
      exportDate: dayjs(),
      dataCompleteness: "COMPLETE",
    });
    setModalOpen(true);
  };

  const openEditModal = (job: ExportJobItem) => {
    setEditingJob(job);
    form.setFieldsValue({
      jobCode: job.jobCode,
      exportDate: dayjs(job.exportDate),
      invoiceNo: job.invoiceNo,
      containerNo: job.containerNo ?? "",
      shipmentRef: job.shipmentRef ?? "",
      dataCompleteness: job.dataCompleteness,
    });
    setModalOpen(true);
  };

  const handleSaveJob = async () => {
    try {
      const values = await form.validateFields();
      const payload = {
        jobCode: (values.jobCode as string).trim(),
        exportDate: (values.exportDate as dayjs.Dayjs).format("YYYY-MM-DD"),
        invoiceNo: (values.invoiceNo as string).trim(),
        containerNo: values.containerNo?.trim() || null,
        shipmentRef: values.shipmentRef?.trim() || null,
        dataCompleteness: values.dataCompleteness as ExportJobCompleteness,
      };
      if (editingJob) {
        await updateJobMutation.mutateAsync({
          id: editingJob.id,
          body: payload,
        });
        message.success(bi("อัปเดตงานส่งออกแล้ว", "Export job updated"));
      } else {
        await createJobMutation.mutateAsync(payload);
        message.success(bi("เพิ่มงานส่งออกแล้ว", "Export job created"));
      }
      setModalOpen(false);
    } catch (err) {
      if (err instanceof Error) message.error(err.message);
    }
  };

  const columns: ColumnsType<ExportJobItem> = [
    {
      title: t("err.jobs.jobCode"),
      dataIndex: "jobCode",
      width: 150,
      render: (v: string) => <CodeTag>{v}</CodeTag>,
    },
    {
      title: t("err.jobs.exportDate"),
      dataIndex: "exportDate",
      width: 115,
    },
    {
      title: t("err.reports.invoice"),
      dataIndex: "invoiceNo",
      width: 145,
      render: (v: string) => <CodeTag>{v}</CodeTag>,
    },
    {
      title: t("err.reports.container"),
      dataIndex: "containerNo",
      width: 150,
      render: (v: string | null) => (v ? <CodeTag>{v}</CodeTag> : "—"),
    },
    {
      title: t("err.jobs.completeness"),
      dataIndex: "dataCompleteness",
      width: 155,
      render: (v: ExportJobCompleteness) => (
        <Tag color={COMPLETENESS_META[v].color}>
          {bi(COMPLETENESS_META[v].labelTh, COMPLETENESS_META[v].labelEn)}
        </Tag>
      ),
    },
    {
      title: t("common.actions"),
      key: "actions",
      fixed: "right",
      width: 96,
      render: (_, record) => (
        <Space size={4}>
          <Tooltip title={t("err.jobs.excelDetails")}>
            <Button
              type="text"
              icon={<EyeOutlined />}
              onClick={() => setViewingJob(record)}
            />
          </Tooltip>
          {canManageExportJobs && (
            <Tooltip title={t("common.edit")}>
              <Button
                type="text"
                icon={<EditOutlined />}
                onClick={() => openEditModal(record)}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <PageHeader
        title={t("err.jobs.title")}
        subtitle={t("err.jobs.subtitle")}
        extra={
          <Space>
            {canManageErrorOptions && (
              <Button
                icon={<TagsOutlined />}
                onClick={() => setLookupModalOpen(true)}
              >
                {t("err.jobs.lookups")}
              </Button>
            )}
            {canImport && (
              <Button
                icon={<FileExcelOutlined />}
                onClick={() => setImportModalOpen(true)}
              >
                {t("err.jobs.importExcel")}
              </Button>
            )}
            {canManageExportJobs && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={openCreateModal}
              >
                {t("err.jobs.add")}
              </Button>
            )}
          </Space>
        }
      />

      <DataTableCard<ExportJobItem>
        rowKey="id"
        columns={columns}
        dataSource={jobsQuery.data?.data ?? []}
        loading={jobsQuery.isLoading}
        pagination={{
          current: page,
          pageSize,
          total: jobsQuery.data?.meta.total ?? 0,
          onChange: (p, ps) => {
            setPage(p);
            setPageSize(ps);
          },
        }}
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <Input.Search
              allowClear
              className="w-60"
              placeholder={bi("รหัสงาน, Invoice, เบอร์ตู้...", "Job Code, Invoice, Container...")}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <RangePicker
              format="YYYY-MM-DD"
              onChange={(dates) => {
                if (dates?.[0] && dates?.[1]) {
                  setDateRange([
                    dates[0].format("YYYY-MM-DD"),
                    dates[1].format("YYYY-MM-DD"),
                  ]);
                } else {
                  setDateRange(null);
                }
                setPage(1);
              }}
            />
            <Select
              allowClear
              className="w-44"
              placeholder={t("err.jobs.completeness")}
              value={completeness}
              options={completenessOptions}
              onChange={(v) => {
                setCompleteness(v);
                setPage(1);
              }}
            />
          </div>
        }
      />

      <Modal
        title={
          editingJob
            ? `${bi("แก้ไขงานส่งออก", "Edit Export Job")} — ${editingJob.jobCode}`
            : t("err.jobs.add")
        }
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => void handleSaveJob()}
        confirmLoading={createJobMutation.isPending || updateJobMutation.isPending}
        destroyOnClose
      >
        <Form form={form} layout="vertical" className="mt-2">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Form.Item
              name="jobCode"
              label={bi("รหัสงาน (ไม่ซ้ำ)", "Job Code (Unique Unit ID)")}
              rules={[{ required: true, message: t("common.required") }]}
            >
              <Input placeholder="e.g. JOB-2026-0001" />
            </Form.Item>
            <Form.Item
              name="exportDate"
              label={t("err.jobs.exportDate")}
              rules={[{ required: true, message: t("common.required") }]}
            >
              <DatePicker className="w-full" format="YYYY-MM-DD" />
            </Form.Item>
            <Form.Item
              name="invoiceNo"
              label={t("err.reports.invoice")}
              rules={[{ required: true, message: t("common.required") }]}
            >
              <Input placeholder="e.g. INV-2026-001" />
            </Form.Item>
            <Form.Item name="containerNo" label={t("err.reports.container")}>
              <Input placeholder="e.g. MSKU1234567" />
            </Form.Item>
            <Form.Item name="shipmentRef" label={bi("รหัส Shipment / อ้างอิงเดิม", "Shipment / Legacy Ref")}>
              <Input placeholder={bi("ไม่บังคับ", "Optional reference")} />
            </Form.Item>
            <Form.Item name="dataCompleteness" label={t("err.jobs.completeness")}>
              <Select options={completenessOptions} />
            </Form.Item>
          </div>
        </Form>
      </Modal>

      <ErrorLookupManagerModal
        open={lookupModalOpen}
        onClose={() => setLookupModalOpen(false)}
      />

      <ExportJobsExcelImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
      />

      <Drawer
        title={
          viewingJob
            ? `${t("err.jobs.excelDetails")} — ${viewingJob.jobCode}`
            : t("err.jobs.excelDetails")
        }
        open={Boolean(viewingJob)}
        onClose={() => setViewingJob(null)}
        size="large"
      >
        {viewingJob && (
          <div className="flex flex-col gap-4">
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label={t("err.jobs.jobCode")}>
                <CodeTag>{viewingJob.jobCode}</CodeTag>
              </Descriptions.Item>
              <Descriptions.Item label={t("err.jobs.exportDate")}>
                {viewingJob.exportDate}
              </Descriptions.Item>
              <Descriptions.Item label={t("err.reports.invoice")}>
                <CodeTag>{viewingJob.invoiceNo}</CodeTag>
              </Descriptions.Item>
              <Descriptions.Item label={t("err.reports.container")}>
                {viewingJob.containerNo ? (
                  <CodeTag>{viewingJob.containerNo}</CodeTag>
                ) : (
                  "—"
                )}
              </Descriptions.Item>
              <Descriptions.Item label={bi("เลขอ้างอิง B/L / Shipment", "Shipment / B/L Ref")}>
                {viewingJob.shipmentRef || "—"}
              </Descriptions.Item>
              <Descriptions.Item label={bi("แหล่งที่มา", "Source")}>
                <Tag>{viewingJob.source}</Tag>
              </Descriptions.Item>
            </Descriptions>

            <div>
              <Typography.Title level={5} className="mb-2 mt-0">
                {bi("ข้อมูลต้นฉบับจากไฟล์ Excel", "Raw Excel Columns")}
              </Typography.Title>
              {viewingJob.rawImportData &&
              Object.keys(viewingJob.rawImportData).length > 0 ? (
                <Descriptions bordered size="small" column={1}>
                  {(() => {
                    const raw = viewingJob.rawImportData;
                    const templateOrder = new Set<string>(
                      EXPORT_JOBS_EXCEL_TEMPLATE_HEADERS
                    );
                    const orderedKeys = [
                      ...EXPORT_JOBS_EXCEL_TEMPLATE_HEADERS.filter(
                        (k) => k in raw
                      ),
                      ...Object.keys(raw).filter((k) => !templateOrder.has(k)),
                    ];
                    return orderedKeys
                      .filter((k) => {
                        const v = raw[k];
                        return v !== null && v !== undefined && String(v).trim() !== "";
                      })
                      .map((k) => (
                        <Descriptions.Item key={k} label={k}>
                          {String(raw[k])}
                        </Descriptions.Item>
                      ));
                  })()}
                </Descriptions>
              ) : (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={bi(
                    "รายการนี้ไม่ได้นำเข้าจาก Excel (ไม่มีข้อมูลดิบเพิ่มเติม)",
                    "No raw Excel data attached to this export job"
                  )}
                />
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
