import {
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
  TagsOutlined,
  ThunderboltOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import {
  PERMISSIONS,
  type ErrorReportItem,
  type ErrorReportStatus,
  type ResponsiblePartyType,
} from "@employee-platform/shared";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Input,
  Popconfirm,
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
import { ErrorReportDetailDrawer } from "../components/ErrorReportDetailDrawer";
import { PageHeader } from "../components/PageHeader";
import { useHasPermission } from "../features/auth/useAuth";
import {
  ERROR_STATUS_META,
  RESPONSIBLE_PARTY_META,
  formatEmployeeLabel,
  formatMoney,
  getErrorStatusOptions,
  getResponsiblePartyOptions,
} from "../features/error-reporting/constants";
import {
  useCreateErrorReportMutation,
  useDeleteErrorReportMutation,
  useDuplicateCheckQuery,
  useErrorDocumentTypesQuery,
  useErrorReportsQuery,
  useUpdateErrorReportMutation,
} from "../features/error-reporting/useErrorReporting";
import {
  useDepartmentsQuery,
  useMembersQuery,
} from "../features/organization/useOrganization";
import { useT } from "../i18n";

const { RangePicker } = DatePicker;

interface InlineEditDraft {
  reportedDate: string;
  documentTypeId: string;
  responsiblePartyType: ResponsiblePartyType;
  responsibleDepartmentId: string | null;
  responsibleEmployeeId: string | null;
  responsibleExternalName: string;
  errorSummary: string;
  status: ErrorReportStatus;
}

export function ErrorReportsPage() {
  const { lang, t, bi } = useT();
  const canCreate = useHasPermission(PERMISSIONS.ERROR_RECORD_CREATE);
  const canManage = useHasPermission(PERMISSIONS.ERROR_RECORD_MANAGE);
  const responsiblePartyOptions = getResponsiblePartyOptions(lang);
  const errorStatusOptions = getErrorStatusOptions(lang);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [year, setYear] = useState<number | undefined>();
  const [dateRange, setDateRange] = useState<[string, string] | null>(null);
  const [departmentId, setDepartmentId] = useState<string | undefined>();
  const [employeeId, setEmployeeId] = useState<string | undefined>();
  const [documentTypeId, setDocumentTypeId] = useState<string | undefined>();
  const [responsiblePartyType, setResponsiblePartyType] = useState<
    ResponsiblePartyType | undefined
  >();
  const [status, setStatus] = useState<ErrorReportStatus | undefined>();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lookupModalOpen, setLookupModalOpen] = useState(false);
  const [activeReport, setActiveReport] = useState<ErrorReportItem | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<InlineEditDraft | null>(null);

  const [quickOpen, setQuickOpen] = useState(false);
  const [quickInvoiceNo, setQuickInvoiceNo] = useState("");
  const [quickContainerNo, setQuickContainerNo] = useState("");
  const [quickDate, setQuickDate] = useState<string>(dayjs().format("YYYY-MM-DD"));
  const [quickDocTypeId, setQuickDocTypeId] = useState<string | undefined>();
  const [quickPartyType, setQuickPartyType] =
    useState<ResponsiblePartyType>("COMPANY_CUSTOMS");
  const [quickDeptId, setQuickDeptId] = useState<string | undefined>();
  const [quickEmpId, setQuickEmpId] = useState<string | undefined>();
  const [quickExternalName, setQuickExternalName] = useState("");
  const [quickSummary, setQuickSummary] = useState("");

  const { data: docTypes = [] } = useErrorDocumentTypesQuery();
  const activeDocTypes = docTypes.filter((d) => d.isActive);
  const { data: deptRes } = useDepartmentsQuery({ page: 1, pageSize: 100 });
  const { data: memberRes } = useMembersQuery({ page: 1, pageSize: 100 });

  const reportsQuery = useErrorReportsQuery({
    page,
    pageSize,
    search: search.trim() || undefined,
    year,
    from: dateRange?.[0],
    to: dateRange?.[1],
    departmentId,
    employeeId,
    documentTypeId,
    responsiblePartyType,
    status,
  });

  const createMutation = useCreateErrorReportMutation();
  const updateMutation = useUpdateErrorReportMutation();
  const deleteMutation = useDeleteErrorReportMutation();

  const quickDupQuery = useDuplicateCheckQuery(
    quickOpen && quickInvoiceNo.trim()
      ? {
          invoiceNo: quickInvoiceNo.trim(),
          containerNo: quickContainerNo.trim() || undefined,
        }
      : null
  );

  const departments = deptRes?.data ?? [];
  const members = memberRes?.data ?? [];

  const handleQuickSubmit = async () => {
    if (!quickInvoiceNo.trim()) {
      message.warning(bi("กรุณากรอกเลข Invoice", "Please enter an Invoice No."));
      return;
    }
    if (!quickDocTypeId) {
      message.warning(bi("กรุณาเลือกประเภทเอกสาร", "Please select a Document Type"));
      return;
    }
    if (!quickSummary.trim()) {
      message.warning(bi("กรุณากรอกรายละเอียดข้อผิดพลาด", "Please enter an Error Summary"));
      return;
    }
    const isInternal = RESPONSIBLE_PARTY_META[quickPartyType].isInternal;
    try {
      await createMutation.mutateAsync({
        invoiceNo: quickInvoiceNo.trim(),
        containerNo: quickContainerNo.trim() || null,
        reportedDate: quickDate,
        responsiblePartyType: quickPartyType,
        responsibleDepartmentId: isInternal ? (quickDeptId ?? null) : null,
        responsibleEmployeeId: isInternal ? (quickEmpId ?? null) : null,
        responsibleExternalName: !isInternal
          ? quickExternalName.trim() || null
          : null,
        documentTypeId: quickDocTypeId,
        errorSummary: quickSummary.trim(),
        status: "OPEN",
      });
      message.success(bi("เพิ่มรายการแล้ว — พร้อมกรอกแถวถัดไป", "Error report added — ready for next row"));
      setQuickInvoiceNo("");
      setQuickContainerNo("");
      setQuickSummary("");
      setQuickExternalName("");
    } catch (err) {
      if (err instanceof Error) message.error(err.message);
    }
  };

  const startInlineEdit = (record: ErrorReportItem) => {
    setEditingId(record.id);
    setEditDraft({
      reportedDate: record.reportedDate,
      documentTypeId: record.documentType.id,
      responsiblePartyType: record.responsiblePartyType,
      responsibleDepartmentId: record.responsibleDepartment?.id ?? null,
      responsibleEmployeeId: record.responsibleEmployee?.id ?? null,
      responsibleExternalName: record.responsibleExternalName ?? "",
      errorSummary: record.errorSummary,
      status: record.status,
    });
  };

  const saveInlineEdit = async (id: string) => {
    if (!editDraft) return;
    if (!editDraft.errorSummary.trim()) {
      message.warning("Error summary cannot be empty");
      return;
    }
    const isInternal =
      RESPONSIBLE_PARTY_META[editDraft.responsiblePartyType].isInternal;
    try {
      await updateMutation.mutateAsync({
        id,
        body: {
          reportedDate: editDraft.reportedDate,
          documentTypeId: editDraft.documentTypeId,
          responsiblePartyType: editDraft.responsiblePartyType,
          responsibleDepartmentId: isInternal
            ? editDraft.responsibleDepartmentId
            : null,
          responsibleEmployeeId: isInternal
            ? editDraft.responsibleEmployeeId
            : null,
          responsibleExternalName: !isInternal
            ? editDraft.responsibleExternalName.trim() || null
            : null,
          errorSummary: editDraft.errorSummary.trim(),
          status: editDraft.status,
        },
      });
      message.success(bi("บันทึกแถวเรียบร้อยแล้ว", "Row saved"));
      setEditingId(null);
      setEditDraft(null);
    } catch (err) {
      if (err instanceof Error) message.error(err.message);
    }
  };

  const columns: ColumnsType<ErrorReportItem> = [
    {
      title: t("err.reports.reportedDate"),
      dataIndex: "reportedDate",
      width: 120,
      render: (val: string, record) =>
        editingId === record.id && editDraft ? (
          <DatePicker
            format="YYYY-MM-DD"
            value={dayjs(editDraft.reportedDate)}
            onChange={(d) =>
              d &&
              setEditDraft({
                ...editDraft,
                reportedDate: d.format("YYYY-MM-DD"),
              })
            }
          />
        ) : (
          val
        ),
    },
    {
      title: t("err.reports.invoice"),
      key: "invoiceNo",
      width: 140,
      render: (_, r) => <CodeTag>{r.exportJob.invoiceNo}</CodeTag>,
    },
    {
      title: t("err.reports.container"),
      key: "containerNo",
      width: 130,
      render: (_, r) =>
        r.exportJob.containerNo ? <CodeTag>{r.exportJob.containerNo}</CodeTag> : "—",
    },
    {
      title: t("err.reports.docType"),
      key: "documentType",
      width: 115,
      render: (_, record) =>
        editingId === record.id && editDraft ? (
          <Select
            className="w-28"
            value={editDraft.documentTypeId}
            options={docTypes.map((d) => ({ value: d.id, label: d.code }))}
            onChange={(v) => setEditDraft({ ...editDraft, documentTypeId: v })}
          />
        ) : (
          <Tooltip title={record.documentType.name}>
            <Tag>{record.documentType.code}</Tag>
          </Tooltip>
        ),
    },
    {
      title: t("err.reports.jobOperator"),
      key: "operator",
      width: 185,
      ellipsis: { showTitle: true },
      render: (_, r) => {
        const emp = r.exportJob.operatorEmployee;
        const dept = r.exportJob.operatorDepartment;
        if (emp) {
          return `${emp.employeeCode} · ${emp.firstName}${dept ? ` (${dept.code})` : ""}`;
        }
        return dept?.name || "—";
      },
    },
    {
      title: t("err.reports.reporter"),
      key: "reporter",
      width: 155,
      ellipsis: { showTitle: true },
      render: (_, r) =>
        r.reporterEmployee
          ? formatEmployeeLabel(r.reporterEmployee)
          : r.reporterExternalName || "—",
    },
    {
      title: t("err.reports.responsibleParty"),
      dataIndex: "responsiblePartyType",
      width: 165,
      render: (val: ResponsiblePartyType, record) => {
        if (editingId === record.id && editDraft) {
          return (
            <Select
              className="w-40"
              value={editDraft.responsiblePartyType}
              options={responsiblePartyOptions}
              onChange={(v) =>
                setEditDraft({ ...editDraft, responsiblePartyType: v })
              }
            />
          );
        }
        const meta = RESPONSIBLE_PARTY_META[val];
        return <Tag color={meta.color}>{bi(meta.shortTh, meta.shortEn)}</Tag>;
      },
    },
    {
      title: t("err.reports.responsiblePerson"),
      key: "responsibleDetail",
      width: 215,
      ellipsis: { showTitle: true },
      render: (_, r) => {
        if (editingId === r.id && editDraft) {
          const isInternal =
            RESPONSIBLE_PARTY_META[editDraft.responsiblePartyType].isInternal;
          if (!isInternal) {
            return (
              <Input
                value={editDraft.responsibleExternalName}
                placeholder={bi("ชื่อภายนอก", "External name")}
                onChange={(e) =>
                  setEditDraft({
                    ...editDraft,
                    responsibleExternalName: e.target.value,
                  })
                }
              />
            );
          }
          return (
            <Space size={4}>
              <Select
                allowClear
                className="w-24"
                placeholder={bi("ทีม", "Team")}
                value={editDraft.responsibleDepartmentId ?? undefined}
                options={departments.map((d) => ({
                  value: d.id,
                  label: d.code,
                }))}
                onChange={(v) =>
                  setEditDraft({
                    ...editDraft,
                    responsibleDepartmentId: v ?? null,
                  })
                }
              />
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                className="w-28"
                placeholder={bi("พนักงาน", "Emp")}
                value={editDraft.responsibleEmployeeId ?? undefined}
                options={members.map((m) => ({
                  value: m.id,
                  label: `${m.employeeCode} ${m.nickname || m.firstName}`,
                }))}
                onChange={(v) =>
                  setEditDraft({
                    ...editDraft,
                    responsibleEmployeeId: v ?? null,
                  })
                }
              />
            </Space>
          );
        }
        if (!RESPONSIBLE_PARTY_META[r.responsiblePartyType].isInternal) {
          return r.responsibleExternalName || "—";
        }
        const parts = [
          r.responsibleDepartment?.name,
          r.responsibleEmployee
            ? `${r.responsibleEmployee.employeeCode} ${r.responsibleEmployee.firstName}`
            : null,
        ].filter(Boolean);
        return parts.length > 0 ? parts.join(" · ") : "—";
      },
    },
    {
      title: t("err.reports.summary"),
      dataIndex: "errorSummary",
      width: 240,
      ellipsis: { showTitle: true },
      render: (val: string, record) =>
        editingId === record.id && editDraft ? (
          <Input
            value={editDraft.errorSummary}
            onChange={(e) =>
              setEditDraft({ ...editDraft, errorSummary: e.target.value })
            }
          />
        ) : (
          val
        ),
    },
    {
      title: t("err.reports.costSummary"),
      key: "costs",
      width: 165,
      render: (_, r) => {
        if (r.costTotals.length === 0) {
          return <Typography.Text type="secondary">—</Typography.Text>;
        }
        const parts = r.costTotals.map((ct) => {
          const base = formatMoney(ct.totalAmount, ct.currency);
          return ct.unknownCostCount > 0
            ? `${base} (+${ct.unknownCostCount} TBD)`
            : base;
        });
        return <span className="font-mono text-xs">{parts.join(" | ")}</span>;
      },
    },
    {
      title: t("err.reports.status"),
      dataIndex: "status",
      width: 115,
      render: (val: ErrorReportStatus, record) =>
        editingId === record.id && editDraft ? (
          <Select
            className="w-28"
            value={editDraft.status}
            options={errorStatusOptions}
            onChange={(v) => setEditDraft({ ...editDraft, status: v })}
          />
        ) : (
          <Tag color={ERROR_STATUS_META[val].color}>
            {bi(ERROR_STATUS_META[val].labelTh, ERROR_STATUS_META[val].labelEn)}
          </Tag>
        ),
    },
    {
      title: t("common.actions"),
      key: "actions",
      fixed: "right",
      width: 130,
      render: (_, record) => {
        if (editingId === record.id) {
          return (
            <Space size={4}>
              <Tooltip title={t("common.save")}>
                <Button
                  type="primary"
                  icon={<CheckOutlined />}
                  loading={updateMutation.isPending}
                  onClick={() => void saveInlineEdit(record.id)}
                />
              </Tooltip>
              <Tooltip title={t("common.cancel")}>
                <Button
                  icon={<CloseOutlined />}
                  onClick={() => {
                    setEditingId(null);
                    setEditDraft(null);
                  }}
                />
              </Tooltip>
            </Space>
          );
        }
        return (
          <Space size={4}>
            <Tooltip title={t("err.reports.detailsCosts")}>
              <Button
                type="text"
                icon={<EyeOutlined />}
                onClick={() => {
                  setActiveReport(record);
                  setDrawerOpen(true);
                }}
              />
            </Tooltip>
            {canManage && (
              <>
                <Tooltip title={t("err.reports.inlineEdit")}>
                  <Button
                    type="text"
                    icon={<EditOutlined />}
                    onClick={() => startInlineEdit(record)}
                  />
                </Tooltip>
                <Popconfirm
                  title={t("common.confirmDelete")}
                  onConfirm={() => {
                    deleteMutation.mutate(record.id, {
                      onSuccess: () => message.success(t("common.deletedSuccess")),
                      onError: (e) => message.error(e.message),
                    });
                  }}
                >
                  <Button type="text" danger icon={<DeleteOutlined />} />
                </Popconfirm>
              </>
            )}
          </Space>
        );
      },
    },
  ];

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 6 }, (_, i) => ({
    value: currentYear - i,
    label: String(currentYear - i),
  }));

  const isQuickInternal = RESPONSIBLE_PARTY_META[quickPartyType].isInternal;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <PageHeader
        title={t("err.reports.title")}
        subtitle={t("err.reports.subtitle")}
        extra={
          <Space>
            {canManage && (
              <Button
                icon={<TagsOutlined />}
                onClick={() => setLookupModalOpen(true)}
              >
                {t("err.jobs.lookups")}
              </Button>
            )}
            {canCreate && (
              <>
                <Button
                  icon={<ThunderboltOutlined />}
                  type={quickOpen ? "primary" : "default"}
                  onClick={() => setQuickOpen((v) => !v)}
                >
                  {quickOpen ? t("err.reports.hideQuickEntry") : t("err.reports.quickEntry")}
                </Button>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    setActiveReport(null);
                    setDrawerOpen(true);
                  }}
                >
                  {t("err.reports.new")}
                </Button>
              </>
            )}
          </Space>
        }
      />

      {quickOpen && canCreate && (
        <Card className="shrink-0">
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-1 gap-2 md:grid-cols-12">
              <div className="md:col-span-2">
                <Input
                  placeholder={bi("เลข Invoice *", "Invoice No. *")}
                  value={quickInvoiceNo}
                  onChange={(e) => setQuickInvoiceNo(e.target.value)}
                />
              </div>
              <div className="md:col-span-2">
                <Input
                  placeholder={bi("เบอร์ตู้ (ไม่บังคับ)", "Container (opt.)")}
                  value={quickContainerNo}
                  onChange={(e) => setQuickContainerNo(e.target.value)}
                />
              </div>
              <div className="md:col-span-2">
                <DatePicker
                  className="w-full"
                  format="YYYY-MM-DD"
                  value={dayjs(quickDate)}
                  onChange={(d) => d && setQuickDate(d.format("YYYY-MM-DD"))}
                />
              </div>
              <div className="md:col-span-2">
                <Select
                  className="w-full"
                  placeholder={t("err.reports.docType")}
                  value={quickDocTypeId}
                  options={activeDocTypes.map((d) => ({
                    value: d.id,
                    label: `${d.code} · ${d.name}`,
                  }))}
                  onChange={setQuickDocTypeId}
                />
              </div>
              <div className="md:col-span-2">
                <Select
                  className="w-full"
                  value={quickPartyType}
                  options={responsiblePartyOptions}
                  onChange={setQuickPartyType}
                />
              </div>
              <div className="md:col-span-2">
                {isQuickInternal ? (
                  <Space.Compact className="w-full">
                    <Select
                      allowClear
                      className="w-1/2"
                      placeholder={bi("ทีม", "Team")}
                      value={quickDeptId}
                      options={departments.map((d) => ({
                        value: d.id,
                        label: d.code,
                      }))}
                      onChange={setQuickDeptId}
                    />
                    <Select
                      allowClear
                      showSearch
                      optionFilterProp="label"
                      className="w-1/2"
                      placeholder={bi("คน", "Emp")}
                      value={quickEmpId}
                      options={members.map((m) => ({
                        value: m.id,
                        label: `${m.employeeCode} ${m.nickname || m.firstName}`,
                      }))}
                      onChange={setQuickEmpId}
                    />
                  </Space.Compact>
                ) : (
                  <Input
                    placeholder={bi("ชื่อภายนอก", "External name")}
                    value={quickExternalName}
                    onChange={(e) => setQuickExternalName(e.target.value)}
                  />
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Input
                className="min-w-64 flex-1"
                placeholder={bi(
                  "รายละเอียดข้อผิดพลาด (กด Enter หรือคลิก เพิ่มแถว เพื่อบันทึกและกรอกต่อทันที)",
                  "Error summary (press Enter or click Add Row to save and continue)"
                )}
                value={quickSummary}
                onChange={(e) => setQuickSummary(e.target.value)}
                onPressEnter={() => void handleQuickSubmit()}
              />
              <Button
                type="primary"
                icon={<PlusOutlined />}
                loading={createMutation.isPending}
                onClick={() => void handleQuickSubmit()}
              >
                {t("err.reports.addRow")}
              </Button>
            </div>

            {quickDupQuery.data && quickDupQuery.data.hasDuplicates && (
              <Alert
                type="warning"
                showIcon
                icon={<WarningOutlined />}
                message={t("err.reports.dupWarning", {
                  count: quickDupQuery.data.matches.length,
                })}
              />
            )}
          </div>
        </Card>
      )}

      <DataTableCard<ErrorReportItem>
        rowKey="id"
        columns={columns}
        dataSource={reportsQuery.data?.data ?? []}
        loading={reportsQuery.isLoading}
        pagination={{
          current: page,
          pageSize,
          total: reportsQuery.data?.meta.total ?? 0,
          onChange: (p, ps) => {
            setPage(p);
            setPageSize(ps);
          },
        }}
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <Input.Search
              allowClear
              className="w-56"
              placeholder={bi("Invoice, เบอร์ตู้, รายละเอียด...", "Invoice, Container, Summary...")}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <Select
              allowClear
              className="w-24"
              placeholder={bi("ปี", "Year")}
              value={year}
              options={yearOptions}
              onChange={(v) => {
                setYear(v);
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
              className="w-36"
              placeholder={bi("ทีม / แผนก", "Team / Dept")}
              value={departmentId}
              options={departments.map((d) => ({
                value: d.id,
                label: `${d.code} · ${d.name}`,
              }))}
              onChange={(v) => {
                setDepartmentId(v);
                setPage(1);
              }}
            />
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-40"
              placeholder={bi("พนักงาน", "Employee")}
              value={employeeId}
              options={members.map((m) => ({
                value: m.id,
                label: `${m.employeeCode} · ${m.firstName}`,
              }))}
              onChange={(v) => {
                setEmployeeId(v);
                setPage(1);
              }}
            />
            <Select
              allowClear
              className="w-32"
              placeholder={t("err.reports.docType")}
              value={documentTypeId}
              options={docTypes.map((d) => ({
                value: d.id,
                label: d.code,
              }))}
              onChange={(v) => {
                setDocumentTypeId(v);
                setPage(1);
              }}
            />
            <Select
              allowClear
              className="w-40"
              placeholder={t("err.reports.responsibleParty")}
              value={responsiblePartyType}
              options={responsiblePartyOptions}
              onChange={(v) => {
                setResponsiblePartyType(v);
                setPage(1);
              }}
            />
            <Select
              allowClear
              className="w-28"
              placeholder={t("err.reports.status")}
              value={status}
              options={errorStatusOptions}
              onChange={(v) => {
                setStatus(v);
                setPage(1);
              }}
            />
          </div>
        }
      />

      <ErrorReportDetailDrawer
        open={drawerOpen}
        report={activeReport}
        canEdit={activeReport ? canManage : canCreate}
        onClose={() => {
          setDrawerOpen(false);
          setActiveReport(null);
        }}
      />

      <ErrorLookupManagerModal
        open={lookupModalOpen}
        onClose={() => setLookupModalOpen(false)}
      />
    </div>
  );
}
