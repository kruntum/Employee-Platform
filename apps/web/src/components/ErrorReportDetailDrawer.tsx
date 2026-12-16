import {
  DeleteOutlined,
  PlusOutlined,
  SaveOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import type {
  ErrorReportItem,
  ErrorReportStatus,
  ResponsiblePartyType,
} from "@employee-platform/shared";
import {
  Alert,
  Button,
  DatePicker,
  Descriptions,
  Divider,
  Drawer,
  Form,
  Input,
  InputNumber,
  Radio,
  Select,
  Space,
  Tag,
  Typography,
  message,
  theme,
} from "antd";
import dayjs from "dayjs";
import { useEffect, useState } from "react";
import { CodeTag } from "./CodeTag";
import {
  CURRENCY_OPTIONS,
  RESPONSIBLE_PARTY_META,
  formatEmployeeLabel,
  getErrorStatusOptions,
  getResponsiblePartyOptions,
} from "../features/error-reporting/constants";
import {
  useCreateErrorReportMutation,
  useDuplicateCheckQuery,
  useErrorCostTypesQuery,
  useErrorDocumentTypesQuery,
  useExportJobsQuery,
  useUpdateErrorReportMutation,
} from "../features/error-reporting/useErrorReporting";
import {
  useDepartmentsQuery,
  useMembersQuery,
} from "../features/organization/useOrganization";
import { useT } from "../i18n";

interface CostDraftRow {
  key: string;
  costTypeId?: string;
  amount: number | null;
  currency: string;
  incurredDate: string | null;
  note: string;
}

interface ErrorReportDetailDrawerProps {
  open: boolean;
  report: ErrorReportItem | null;
  canEdit: boolean;
  onClose: () => void;
}

export function ErrorReportDetailDrawer({
  open,
  report,
  canEdit,
  onClose,
}: ErrorReportDetailDrawerProps) {
  const { lang, t, bi } = useT();
  const { token } = theme.useToken();
  const [form] = Form.useForm();
  const [jobInputMode, setJobInputMode] = useState<"DIRECT" | "EXISTING">(
    "DIRECT"
  );
  const [jobSearch, setJobSearch] = useState("");
  const [costRows, setCostRows] = useState<CostDraftRow[]>([]);

  const { data: docTypes = [] } = useErrorDocumentTypesQuery();
  const { data: costTypes = [] } = useErrorCostTypesQuery();
  const activeDocTypes = docTypes.filter((d) => d.isActive);
  const activeCostTypes = costTypes.filter((c) => c.isActive);
  const { data: deptRes } = useDepartmentsQuery({ page: 1, pageSize: 100 });
  const { data: memberRes } = useMembersQuery({ page: 1, pageSize: 100 });
  const { data: jobsRes, isLoading: jobsLoading } = useExportJobsQuery(
    { page: 1, pageSize: 50, search: jobSearch || undefined },
    open && (Boolean(report) || jobInputMode === "EXISTING")
  );

  const createMutation = useCreateErrorReportMutation();
  const updateMutation = useUpdateErrorReportMutation();

  const selectedJobId: string | undefined = Form.useWatch("exportJobId", form);
  const directInvoiceNo: string | undefined = Form.useWatch("invoiceNo", form);
  const directContainerNo: string | undefined = Form.useWatch("containerNo", form);
  const responsiblePartyType: ResponsiblePartyType | undefined = Form.useWatch(
    "responsiblePartyType",
    form
  );
  const reporterMode: "EMPLOYEE" | "EXTERNAL" =
    Form.useWatch("reporterMode", form) ?? "EMPLOYEE";

  const selectedJob =
    jobsRes?.data.find((j) => j.id === selectedJobId) ??
    (report && report.exportJob.id === selectedJobId ? report.exportJob : null);

  const dupInvoice =
    !report && jobInputMode === "DIRECT"
      ? directInvoiceNo?.trim() || ""
      : selectedJob?.invoiceNo || "";
  const dupContainer =
    !report && jobInputMode === "DIRECT"
      ? directContainerNo?.trim() || undefined
      : selectedJob?.containerNo ?? undefined;

  const dupQuery = useDuplicateCheckQuery(
    open && dupInvoice
      ? {
          invoiceNo: dupInvoice,
          containerNo: dupContainer,
          excludeId: report?.id,
        }
      : null
  );

  useEffect(() => {
    if (!open) return;
    if (report) {
      setJobInputMode("EXISTING");
      form.setFieldsValue({
        exportJobId: report.exportJob.id,
        reportedDate: dayjs(report.reportedDate),
        reporterMode: report.reporterEmployee ? "EMPLOYEE" : "EXTERNAL",
        reporterEmployeeId: report.reporterEmployee?.id ?? undefined,
        reporterExternalName: report.reporterExternalName ?? "",
        responsiblePartyType: report.responsiblePartyType,
        responsibleDepartmentId: report.responsibleDepartment?.id ?? undefined,
        responsibleEmployeeId: report.responsibleEmployee?.id ?? undefined,
        responsibleExternalName: report.responsibleExternalName ?? "",
        documentTypeId: report.documentType.id,
        errorSummary: report.errorSummary,
        errorDescription: report.errorDescription ?? "",
        correctiveAction: report.correctiveAction ?? "",
        status: report.status,
      });
      setCostRows(
        report.costs.map((c) => ({
          key: c.id,
          costTypeId: c.costType.id,
          amount: c.amount === null ? null : Number(c.amount),
          currency: c.currency || "THB",
          incurredDate: c.incurredDate,
          note: c.note ?? "",
        }))
      );
    } else {
      setJobInputMode("DIRECT");
      form.resetFields();
      form.setFieldsValue({
        reportedDate: dayjs(),
        exportDate: dayjs(),
        reporterMode: "EMPLOYEE",
        responsiblePartyType: "COMPANY_CUSTOMS",
        status: "OPEN",
      });
      setCostRows([]);
    }
  }, [open, report, form]);

  const isInternalParty = responsiblePartyType
    ? RESPONSIBLE_PARTY_META[responsiblePartyType].isInternal
    : true;

  const handleAddCost = () => {
    setCostRows((prev) => [
      ...prev,
      {
        key: `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        costTypeId: costTypes[0]?.id,
        amount: null,
        currency: "THB",
        incurredDate: dayjs().format("YYYY-MM-DD"),
        note: "",
      },
    ]);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const validCosts = costRows
        .filter((c) => Boolean(c.costTypeId))
        .map((c) => ({
          costTypeId: c.costTypeId!,
          amount: c.amount === undefined ? null : c.amount,
          currency: (c.currency || "THB").toUpperCase(),
          incurredDate: c.incurredDate || null,
          note: c.note.trim() || null,
        }));

      const isDirectCreate = !report && jobInputMode === "DIRECT";
      const payload = {
        ...(isDirectCreate
          ? {
              invoiceNo: (values.invoiceNo as string).trim(),
              containerNo: values.containerNo?.trim() || null,
              exportDate: values.exportDate
                ? (values.exportDate as dayjs.Dayjs).format("YYYY-MM-DD")
                : null,
              operatorDepartmentId: values.operatorDepartmentId ?? null,
              operatorEmployeeId: values.operatorEmployeeId ?? null,
            }
          : {
              exportJobId: values.exportJobId as string,
            }),
        reportedDate: (values.reportedDate as dayjs.Dayjs).format("YYYY-MM-DD"),
        reporterEmployeeId:
          values.reporterMode === "EMPLOYEE"
            ? (values.reporterEmployeeId ?? null)
            : null,
        reporterExternalName:
          values.reporterMode === "EXTERNAL"
            ? (values.reporterExternalName?.trim() || null)
            : null,
        responsiblePartyType:
          values.responsiblePartyType as ResponsiblePartyType,
        responsibleDepartmentId: isInternalParty
          ? (values.responsibleDepartmentId ?? null)
          : null,
        responsibleEmployeeId: isInternalParty
          ? (values.responsibleEmployeeId ?? null)
          : null,
        responsibleExternalName: !isInternalParty
          ? (values.responsibleExternalName?.trim() || null)
          : null,
        documentTypeId: values.documentTypeId as string,
        errorSummary: (values.errorSummary as string).trim(),
        errorDescription: values.errorDescription?.trim() || null,
        correctiveAction: values.correctiveAction?.trim() || null,
        status: values.status as ErrorReportStatus,
        costs: validCosts,
      };

      if (report) {
        await updateMutation.mutateAsync({ id: report.id, body: payload });
        message.success(bi("อัปเดตรายงานความผิดพลาดแล้ว", "Error report updated"));
      } else {
        await createMutation.mutateAsync(payload);
        message.success(bi("บันทึกรายงานความผิดพลาดแล้ว", "Error report created"));
      }
      onClose();
    } catch (err) {
      if (err instanceof Error) {
        message.error(err.message);
      }
    }
  };

  const departments = deptRes?.data ?? [];
  const members = memberRes?.data ?? [];
  const jobs = jobsRes?.data ?? [];

  const jobOptions = jobs.map((j) => ({
    value: j.id,
    label: `${j.invoiceNo}${j.containerNo ? ` / ${j.containerNo}` : ""} (${j.jobCode} · ${j.exportDate})`,
  }));
  if (
    report &&
    !jobOptions.some((o) => o.value === report.exportJob.id)
  ) {
    jobOptions.unshift({
      value: report.exportJob.id,
      label: `${report.exportJob.invoiceNo}${report.exportJob.containerNo ? ` / ${report.exportJob.containerNo}` : ""} (${report.exportJob.jobCode} · ${report.exportJob.exportDate})`,
    });
  }

  return (
    <Drawer
      title={
        report
          ? `${bi("รายงานความผิดพลาด", "Error Report")} — ${report.exportJob.invoiceNo}`
          : t("err.reports.new")
      }
      open={open}
      onClose={onClose}
      width={680}
      destroyOnClose
      extra={
        canEdit && (
          <Space>
            <Button onClick={onClose}>{t("common.cancel")}</Button>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              loading={createMutation.isPending || updateMutation.isPending}
              onClick={() => void handleSave()}
            >
              {t("common.save")}
            </Button>
          </Space>
        )
      }
    >
      <Form form={form} layout="vertical" disabled={!canEdit}>
        {!report && (
          <div className="mb-3">
            <Radio.Group
              value={jobInputMode}
              onChange={(e) => setJobInputMode(e.target.value)}
              optionType="button"
              options={[
                {
                  label: bi("กรอก Invoice / เบอร์ตู้ โดยตรง", "Enter Invoice / Container Directly"),
                  value: "DIRECT",
                },
                {
                  label: bi("เลือกจากทะเบียนงานส่งออก", "Select Existing Export Job"),
                  value: "EXISTING",
                },
              ]}
            />
          </div>
        )}

        {!report && jobInputMode === "DIRECT" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
            <Form.Item name="exportDate" label={t("err.jobs.exportDate")}>
              <DatePicker className="w-full" format="YYYY-MM-DD" />
            </Form.Item>
            <Form.Item
              name="operatorDepartmentId"
              label={t("err.jobs.operatorTeam")}
            >
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder={bi("ทีมที่ทำเอกสาร", "Operator team")}
                options={departments.map((d) => ({
                  value: d.id,
                  label: `${d.code} · ${d.name}`,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="operatorEmployeeId"
              label={t("err.reports.jobOperator")}
              className="sm:col-span-2"
            >
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder={bi("พนักงานผู้ปฏิบัติงานของงานนี้", "Job operator employee")}
                options={members.map((m) => ({
                  value: m.id,
                  label: formatEmployeeLabel(m),
                }))}
              />
            </Form.Item>
          </div>
        ) : (
          <>
            <Form.Item
              name="exportJobId"
              label={bi(
                "งานส่งออก (ค้นหาจาก Invoice / เบอร์ตู้ / รหัสงาน)",
                "Export Job (Search by Invoice / Container / Job Code)"
              )}
              rules={[
                {
                  required: true,
                  message: bi("กรุณาเลือกงานส่งออก", "Please select an export job"),
                },
              ]}
            >
              <Select
                showSearch
                filterOption={false}
                onSearch={setJobSearch}
                loading={jobsLoading}
                placeholder={bi(
                  "พิมพ์เลข Invoice, เบอร์ตู้ หรือรหัสงาน...",
                  "Type Invoice No., Container No., or Job Code..."
                )}
                options={jobOptions}
                onChange={(val) => {
                  const found = jobs.find((j) => j.id === val);
                  if (
                    found?.documentType?.id &&
                    !form.getFieldValue("documentTypeId")
                  ) {
                    form.setFieldValue("documentTypeId", found.documentType.id);
                  }
                }}
              />
            </Form.Item>

            {selectedJob && (
              <Descriptions
                bordered
                column={2}
                className="mb-3"
                items={[
                  {
                    key: "jobCode",
                    label: t("err.jobs.jobCode"),
                    children: <CodeTag>{selectedJob.jobCode}</CodeTag>,
                  },
                  {
                    key: "exportDate",
                    label: t("err.jobs.exportDate"),
                    children: selectedJob.exportDate,
                  },
                  {
                    key: "operatorDept",
                    label: t("err.jobs.operatorTeam"),
                    children: selectedJob.operatorDepartment?.name || "—",
                  },
                  {
                    key: "operatorEmp",
                    label: t("err.reports.jobOperator"),
                    children: formatEmployeeLabel(selectedJob.operatorEmployee),
                  },
                ]}
              />
            )}
          </>
        )}

        {dupQuery.data && dupQuery.data.hasDuplicates && (
          <Alert
            type="warning"
            showIcon
            icon={<WarningOutlined />}
            className="mb-3"
            message={t("err.reports.dupWarning", {
              count: dupQuery.data.matches.length,
            })}
            description={
              <ul className="m-0 list-disc pl-4 text-xs">
                {dupQuery.data.matches.slice(0, 4).map((m) => (
                  <li key={m.id}>
                    <strong>{m.reportedDate}</strong> — {m.errorSummary} (
                    {m.status})
                  </li>
                ))}
              </ul>
            }
          />
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Form.Item
            name="reportedDate"
            label={t("err.reports.reportedDate")}
            rules={[{ required: true, message: t("common.required") }]}
          >
            <DatePicker className="w-full" format="YYYY-MM-DD" />
          </Form.Item>

          <Form.Item
            name="documentTypeId"
            label={t("err.reports.docType")}
            rules={[{ required: true, message: t("common.required") }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={(report ? docTypes : activeDocTypes).map((d) => ({
                value: d.id,
                label: `${d.code} — ${d.name}`,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="status"
            label={t("err.reports.status")}
            rules={[{ required: true, message: t("common.required") }]}
          >
            <Select options={getErrorStatusOptions(lang)} />
          </Form.Item>
        </div>

        <Divider titlePlacement="start" plain className="my-2">
          {bi("ผู้แจ้งความผิดพลาด (Reporter)", "Reporter (Who Reported)")}
        </Divider>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Form.Item name="reporterMode" label={bi("ประเภทผู้แจ้ง", "Reporter Source")}>
            <Select
              options={[
                { value: "EMPLOYEE", label: bi("พนักงานในระบบ", "Internal Employee") },
                { value: "EXTERNAL", label: bi("CS / ลูกค้า / ภายนอก", "CS / External / Customer") },
              ]}
            />
          </Form.Item>

          {reporterMode === "EMPLOYEE" ? (
            <Form.Item
              name="reporterEmployeeId"
              label={bi("พนักงานผู้แจ้ง", "Reporter Employee")}
              className="sm:col-span-2"
            >
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder={bi("เลือกพนักงาน", "Select employee")}
                options={members.map((m) => ({
                  value: m.id,
                  label: formatEmployeeLabel(m),
                }))}
              />
            </Form.Item>
          ) : (
            <Form.Item
              name="reporterExternalName"
              label={bi("ชื่อผู้แจ้ง (CS / ภายนอก)", "External Reporter Name")}
              className="sm:col-span-2"
            >
              <Input placeholder={bi("เช่น ทีม CS / ชื่อลูกค้า", "e.g. CS Team / Customer Name")} />
            </Form.Item>
          )}
        </div>

        <Divider titlePlacement="start" plain className="my-2">
          {bi(
            "ผู้รับผิดชอบหลัก (1 ประเภทต่อ 1 ข้อผิดพลาด เพื่อกันนับซ้ำ)",
            "Primary Responsible Party (1 per error — prevents double counting)"
          )}
        </Divider>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Form.Item
            name="responsiblePartyType"
            label={t("err.reports.responsibleParty")}
            rules={[{ required: true, message: t("common.required") }]}
          >
            <Select options={getResponsiblePartyOptions(lang)} />
          </Form.Item>

          {isInternalParty ? (
            <>
              <Form.Item
                name="responsibleDepartmentId"
                label={bi("ทีม / แผนกผู้รับผิดชอบ", "Responsible Team / Dept")}
              >
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder={bi("เลือกแผนก", "Select department")}
                  options={departments.map((d) => ({
                    value: d.id,
                    label: `${d.code} · ${d.name}`,
                  }))}
                />
              </Form.Item>
              <Form.Item
                name="responsibleEmployeeId"
                label={bi("พนักงานผู้รับผิดชอบ (ถ้าระบุได้)", "Responsible Employee (optional)")}
                className="sm:col-span-2"
              >
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder={bi(
                    "เลือกพนักงานผู้รับผิดชอบ (ระบบจะบันทึกตำแหน่ง ณ เวลานั้นให้อัตโนมัติ)",
                    "Select responsible employee (auto-snapshots position)"
                  )}
                  options={members.map((m) => ({
                    value: m.id,
                    label: formatEmployeeLabel(m),
                  }))}
                />
              </Form.Item>
            </>
          ) : (
            <Form.Item
              name="responsibleExternalName"
              label={bi("ชื่อบุคคล / หน่วยงานภายนอก", "External Party / Agency Name")}
            >
              <Input
                placeholder={bi(
                  "เช่น ชื่อลูกค้า / ด่านศุลกากรแหลมฉบัง",
                  "e.g. Customer Co. / Laem Chabang Customs"
                )}
              />
            </Form.Item>
          )}
        </div>

        <Divider titlePlacement="start" plain className="my-2">
          {bi("รายละเอียดข้อผิดพลาดและวิธีแก้ไข", "Error Details & Corrective Action")}
        </Divider>

        <Form.Item
          name="errorSummary"
          label={bi("สรุปข้อผิดพลาด", "Error Summary")}
          rules={[{ required: true, message: bi("กรุณากรอกสรุปข้อผิดพลาด", "Please enter error summary") }]}
        >
          <Input
            placeholder={bi("สรุปสั้น ๆ ว่าเกิดข้อผิดพลาดอะไร", "Short description of what went wrong")}
            maxLength={500}
          />
        </Form.Item>

        <Form.Item name="errorDescription" label={bi("รายละเอียดเพิ่มเติม", "Full Error Description")}>
          <Input.TextArea
            rows={3}
            placeholder={bi("สาเหตุหรือรายละเอียดเชิงลึก", "Detailed root cause or context")}
          />
        </Form.Item>

        <Form.Item name="correctiveAction" label={bi("วิธีแก้ไข / ป้องกัน", "Corrective / Preventive Action")}>
          <Input.TextArea
            rows={2}
            placeholder={bi("แนวทางแก้ไขหรือป้องกันไม่ให้เกิดซ้ำ", "How it was resolved or prevented")}
          />
        </Form.Item>

        <Divider titlePlacement="start" plain className="my-2">
          {bi(
            "ค่าใช้จ่ายที่เกิดขึ้น (เพิ่มได้หลายรายการ · เว้นว่างหากยังไม่ทราบยอด ห้ามใส่ 0 แทน)",
            "Error Costs (Multi-item · leave Amount blank if unknown — never auto-zeroed)"
          )}
        </Divider>

        <div className="flex flex-col gap-2">
          {costRows.length === 0 ? (
            <Typography.Text type="secondary" className="text-xs">
              {bi(
                "ไม่มีรายการค่าใช้จ่าย — เพิ่มรายการเฉพาะกรณีที่ความผิดพลาดนี้มีหรือคาดว่าจะมีค่าใช้จ่าย",
                "No cost items recorded. Add a row only when this error incurred or is expected to incur a cost."
              )}
            </Typography.Text>
          ) : (
            costRows.map((row, idx) => (
              <div
                key={row.key}
                className="rounded p-2"
                style={{
                  border: `1px solid ${token.colorBorderSecondary}`,
                  background: token.colorFillAlter,
                }}
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <Select
                      className="w-full"
                      placeholder={bi("ประเภทค่าใช้จ่าย", "Cost Type")}
                      value={row.costTypeId}
                      disabled={!canEdit}
                      options={(report ? costTypes : activeCostTypes).map((ct) => ({
                        value: ct.id,
                        label: `${ct.code} · ${ct.name}`,
                      }))}
                      onChange={(val) =>
                        setCostRows((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, costTypeId: val } : r
                          )
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <InputNumber
                      className="w-full"
                      min={0}
                      precision={2}
                      placeholder={bi("ยังไม่ทราบยอด", "Unknown")}
                      value={row.amount}
                      disabled={!canEdit}
                      onChange={(val) =>
                        setCostRows((prev) =>
                          prev.map((r, i) =>
                            i === idx
                              ? { ...r, amount: val === null ? null : Number(val) }
                              : r
                          )
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Select
                      className="w-full"
                      value={row.currency}
                      disabled={!canEdit}
                      options={CURRENCY_OPTIONS}
                      onChange={(val) =>
                        setCostRows((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, currency: val } : r
                          )
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <DatePicker
                      className="w-full"
                      format="YYYY-MM-DD"
                      disabled={!canEdit}
                      value={row.incurredDate ? dayjs(row.incurredDate) : null}
                      onChange={(d) =>
                        setCostRows((prev) =>
                          prev.map((r, i) =>
                            i === idx
                              ? { ...r, incurredDate: d ? d.format("YYYY-MM-DD") : null }
                              : r
                          )
                        )
                      }
                    />
                  </div>
                  <div className="flex items-center justify-end sm:col-span-1">
                    {canEdit && (
                      <Button
                        type="text"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() =>
                          setCostRows((prev) => prev.filter((_, i) => i !== idx))
                        }
                      />
                    )}
                  </div>
                </div>
                <Input
                  className="mt-2"
                  placeholder={bi("หมายเหตุค่าใช้จ่าย (ไม่บังคับ)", "Cost note (optional)")}
                  value={row.note}
                  disabled={!canEdit}
                  onChange={(e) =>
                    setCostRows((prev) =>
                      prev.map((r, i) =>
                        i === idx ? { ...r, note: e.target.value } : r
                      )
                    )
                  }
                />
              </div>
            ))
          )}

          {canEdit && (
            <div>
              <Button
                type="dashed"
                icon={<PlusOutlined />}
                onClick={handleAddCost}
              >
                {bi("เพิ่มรายการค่าใช้จ่าย", "Add Cost Item")}
              </Button>
            </div>
          )}
        </div>

        {report && (
          <Typography.Text type="secondary" className="mt-4 flex flex-wrap gap-2 text-xs">
            <Tag>
              {t("common.createdAt")}: {dayjs(report.createdAt).format("YYYY-MM-DD HH:mm")}
            </Tag>
            <Tag>
              {t("common.updatedAt")}: {dayjs(report.updatedAt).format("YYYY-MM-DD HH:mm")}
            </Tag>
          </Typography.Text>
        )}
      </Form>
    </Drawer>
  );
}
