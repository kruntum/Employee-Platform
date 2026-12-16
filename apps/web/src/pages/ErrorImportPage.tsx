import {
  CheckCircleOutlined,
  CloudUploadOutlined,
  DownloadOutlined,
  ReloadOutlined,
  UploadOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import {
  PERMISSIONS,
  type ImportCommitResponse,
  type ImportPreviewResponse,
  type ImportPreviewRowResult,
} from "@employee-platform/shared";

type ImportMode = "EXPORT_JOBS" | "ERROR_REPORTS";
import { useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Input,
  Progress,
  Radio,
  Result,
  Select,
  Space,
  Statistic,
  Steps,
  Table,
  Tag,
  Typography,
  Upload,
  message,
  theme,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useState } from "react";
import { useNavigate } from "react-router";
import * as XLSX from "xlsx";
import { PageHeader } from "../components/PageHeader";
import { useHasPermission } from "../features/auth/useAuth";
import {
  ERROR_REPORT_FIELDS,
  EXPORT_JOB_FIELDS,
  buildExportJobImportRows,
  detectImportSource,
  downloadErrorReportsExcelTemplate,
  downloadExportJobsExcelTemplate,
  guessColumnMapping,
  parseWorksheetRows,
  runChunkedImportCommit,
  runChunkedImportPreview,
  type ChunkProgress,
} from "../features/error-reporting/excel-import";
import {
  ERROR_ANALYTICS_KEY,
  ERROR_REPORTS_KEY,
  EXPORT_JOBS_KEY,
  useErrorCostTypesQuery,
  useErrorDocumentTypesQuery,
} from "../features/error-reporting/useErrorReporting";
import {
  useDepartmentsQuery,
  useMembersQuery,
} from "../features/organization/useOrganization";
import { useT } from "../i18n";
import { useUiStore } from "../stores/ui.store";

export function ErrorImportPage() {
  const navigate = useNavigate();
  const tableDensity = useUiStore((s) => s.tableDensity);
  const { lang, t, bi } = useT();
  const { token } = theme.useToken();
  const queryClient = useQueryClient();
  const canImportErrors = useHasPermission(PERMISSIONS.ERROR_RECORD_IMPORT);
  const canImportExportJobs = useHasPermission(PERMISSIONS.EXPORT_JOB_IMPORT);

  const { data: docTypes = [] } = useErrorDocumentTypesQuery();
  const { data: costTypes = [] } = useErrorCostTypesQuery();
  const { data: deptRes } = useDepartmentsQuery({ page: 1, pageSize: 100 });
  const { data: memberRes } = useMembersQuery({ page: 1, pageSize: 100 });

  const templateRefData = {
    documentTypes: docTypes,
    costTypes,
    departments: deptRes?.data ?? [],
    employees: memberRes?.data ?? [],
  };

  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<ImportMode>(
    canImportErrors ? "ERROR_REPORTS" : "EXPORT_JOBS"
  );
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [fileName, setFileName] = useState("");
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [columnMap, setColumnMap] = useState<Record<string, string | undefined>>({});

  // Mapped editable payload rows for Step 2
  const [mappedRows, setMappedRows] = useState<Record<string, unknown>[]>([]);
  const [skippedIndexes, setSkippedIndexes] = useState<Set<number>>(new Set());
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [commitResult, setCommitResult] = useState<ImportCommitResponse | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [progress, setProgress] = useState<ChunkProgress | null>(null);

  const targetFields =
    mode === "EXPORT_JOBS" ? EXPORT_JOB_FIELDS : ERROR_REPORT_FIELDS;

  const loadSheet = (wb: XLSX.WorkBook, sheetName: string, currentMode: ImportMode) => {
    const sheet = wb.Sheets[sheetName];
    if (!sheet) return;
    const parsed = parseWorksheetRows(sheet);
    setSelectedSheet(sheetName);
    setHeaders(parsed.headers);
    setRawRows(parsed.rows);
    setColumnMap(
      guessColumnMapping(
        parsed.headers,
        currentMode === "EXPORT_JOBS" ? EXPORT_JOB_FIELDS : ERROR_REPORT_FIELDS
      )
    );
  };

  const handleFileUpload = async (file: File) => {
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array", raw: false });
      const firstSheet = wb.SheetNames[0];
      if (!firstSheet) {
        message.error("Workbook has no sheets");
        return false;
      }
      setWorkbook(wb);
      setFileName(file.name);
      setSheetNames(wb.SheetNames);
      loadSheet(wb, firstSheet, mode);
      message.success(`Loaded "${file.name}" (${wb.SheetNames.length} sheet(s))`);
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to parse file"
      );
    }
    return false;
  };

  const buildPayloadRows = (): Record<string, unknown>[] => {
    if (mode === "EXPORT_JOBS") {
      return buildExportJobImportRows(rawRows, columnMap);
    }
    return rawRows.map((raw) => {
      const mapped: Record<string, unknown> = { raw };
      for (const field of targetFields) {
        const col = columnMap[field.key];
        if (!col) continue;
        const val = (raw[col] ?? "").trim();
        if (val !== "") {
          mapped[field.key] = val;
        }
      }
      return mapped;
    });
  };

  const runPreview = async (rowsToPreview: Record<string, unknown>[]) => {
    setIsPreviewing(true);
    try {
      const data = await runChunkedImportPreview({
        mode,
        source: detectImportSource(fileName),
        rows: rowsToPreview,
        onProgress: setProgress,
      });
      setMappedRows(rowsToPreview);
      setPreview(data);
      setSkippedIndexes(new Set());
      setStep(1);
    } catch (err) {
      if (err instanceof Error) message.error(err.message);
    } finally {
      setIsPreviewing(false);
      setProgress(null);
    }
  };

  const handleStartPreview = async () => {
    if (rawRows.length === 0) {
      message.warning("Please upload a file with at least one data row");
      return;
    }
    const payloadRows = buildPayloadRows();
    await runPreview(payloadRows);
  };

  const handleRowCellChange = (
    rowIndexZeroBased: number,
    fieldKey: string,
    newVal: string
  ) => {
    setMappedRows((prev) =>
      prev.map((row, idx) =>
        idx === rowIndexZeroBased ? { ...row, [fieldKey]: newVal } : row
      )
    );
  };

  const handleCommit = async () => {
    if (!preview) return;
    const actionableIndexSet = new Set(
      preview.rows
        .filter(
          (r) =>
            (r.status === "READY" || r.status === "UPDATE") &&
            !skippedIndexes.has(r.rowIndex)
        )
        .map((r) => r.rowIndex)
    );
    const rowsToCommit = mappedRows.filter((_, idx) =>
      actionableIndexSet.has(idx + 1)
    );

    if (rowsToCommit.length === 0) {
      message.warning("No READY or UPDATE rows selected to commit");
      return;
    }

    setIsCommitting(true);
    try {
      const data = await runChunkedImportCommit({
        mode,
        source: detectImportSource(fileName),
        rows: rowsToCommit,
        onProgress: setProgress,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: EXPORT_JOBS_KEY }),
        queryClient.invalidateQueries({ queryKey: ERROR_REPORTS_KEY }),
        queryClient.invalidateQueries({ queryKey: ERROR_ANALYTICS_KEY }),
      ]);
      setCommitResult(data);
      setStep(2);
      message.success(
        `Inserted ${data.insertedCount.toLocaleString()}, updated ${data.updatedCount.toLocaleString()} record(s)`
      );
    } catch (err) {
      if (err instanceof Error) message.error(err.message);
    } finally {
      setIsCommitting(false);
      setProgress(null);
    }
  };

  const previewColumns: ColumnsType<ImportPreviewRowResult> = [
    {
      title: bi("ข้าม", "Skip"),
      key: "skip",
      width: 60,
      render: (_, r) => {
        const actionable = r.status === "READY" || r.status === "UPDATE";
        return (
          <Checkbox
            checked={skippedIndexes.has(r.rowIndex) || !actionable}
            disabled={!actionable}
            onChange={(e) => {
              setSkippedIndexes((prev) => {
                const next = new Set(prev);
                if (e.target.checked) next.add(r.rowIndex);
                else next.delete(r.rowIndex);
                return next;
              });
            }}
          />
        );
      },
    },
    {
      title: "#",
      dataIndex: "rowIndex",
      width: 55,
    },
    {
      title: t("common.status"),
      dataIndex: "status",
      width: 120,
      render: (status: ImportPreviewRowResult["status"]) => {
        if (status === "READY") return <Tag color="green">{bi("เพิ่มใหม่", "READY")}</Tag>;
        if (status === "UPDATE") return <Tag color="blue">{bi("อัปเดต", "UPDATE")}</Tag>;
        if (status === "DUPLICATE") return <Tag color="gold">{bi("ซ้ำ (ข้าม)", "DUPLICATE")}</Tag>;
        return <Tag color="red">{bi("ผิดพลาด", "ERROR")}</Tag>;
      },
    },
    {
      title: bi(
        "ข้อมูลหลัก (แก้ไขได้แล้วกดตรวจสอบใหม่)",
        "Key Fields (Editable — click Re-validate after edits)"
      ),
      key: "fields",
      width: 420,
      render: (_, r) => {
        const idx = r.rowIndex - 1;
        const current = mappedRows[idx] ?? {};
        const editableKeys =
          mode === "EXPORT_JOBS"
            ? ["jobCode", "exportDate", "invoiceNo", "operatorEmployeeCode"]
            : [
                "reportedDate",
                "invoiceNo",
                "documentTypeCode",
                "responsiblePartyType",
                "responsibleEmployeeCode",
              ];
        return (
          <div className="flex flex-wrap gap-1.5">
            {editableKeys.map((k) => (
              <Input
                key={k}
                addonBefore={<span className="text-[11px]">{k}</span>}
                className="w-48"
                value={String(current[k] ?? "")}
                onChange={(e) => handleRowCellChange(idx, k, e.target.value)}
              />
            ))}
          </div>
        );
      },
    },
    {
      title: bi("ผลการตรวจสอบ / คำเตือน", "Validation Errors & Warnings"),
      key: "messages",
      render: (_, r) => (
        <div className="flex flex-col gap-1 text-xs">
          {r.errors.map((err, i) => (
            <span key={`e-${i}`} className="text-red-600">
              • {err}
            </span>
          ))}
          {r.warnings.map((w, i) => (
            <span key={`w-${i}`} className="text-amber-600">
              • {w}
            </span>
          ))}
          {r.errors.length === 0 && r.warnings.length === 0 && (
            <span className="text-emerald-600">{bi("ผ่านการตรวจสอบ", "Valid")}</span>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <PageHeader
        title={t("err.import.title")}
        subtitle={t("err.import.subtitle")}
      />

      <Card>
        <Steps
          current={step}
          items={[
            { title: t("err.import.step1") },
            { title: t("err.import.step2") },
            { title: t("err.import.step3") },
          ]}
        />
      </Card>

      {progress && (
        <Card size="small">
          <div className="flex flex-col gap-1">
            <Typography.Text strong className="text-xs">
              {progress.phase === "preview"
                ? bi(
                    `กำลังตรวจสอบข้อมูลแบบแบ่งชุด: ${progress.processed.toLocaleString()} / ${progress.total.toLocaleString()} แถว`,
                    `Validating in batches: ${progress.processed.toLocaleString()} / ${progress.total.toLocaleString()} rows`
                  )
                : bi(
                    `กำลังนำเข้าข้อมูลลงฐานข้อมูล: ${progress.processed.toLocaleString()} / ${progress.total.toLocaleString()} แถว`,
                    `Importing into database: ${progress.processed.toLocaleString()} / ${progress.total.toLocaleString()} rows`
                  )}
            </Typography.Text>
            <Progress
              percent={
                progress.total > 0
                  ? Math.round((progress.processed / progress.total) * 100)
                  : 0
              }
              status="active"
            />
          </div>
        </Card>
      )}

      {step === 0 && (
        <Card>
          <div className="flex flex-col gap-4">
            <div>
              <Typography.Text strong className="mr-3">
                {t("err.import.target")}
              </Typography.Text>
              <Radio.Group
                value={mode}
                onChange={(e) => {
                  const nextMode = e.target.value as ImportMode;
                  setMode(nextMode);
                  if (workbook && selectedSheet) {
                    loadSheet(workbook, selectedSheet, nextMode);
                  }
                }}
                optionType="button"
                options={[
                  ...(canImportErrors
                    ? [
                        {
                          label: t("err.import.targetErrors"),
                          value: "ERROR_REPORTS" as const,
                        },
                      ]
                    : []),
                  ...(canImportExportJobs
                    ? [
                        {
                          label: t("err.import.targetJobs"),
                          value: "EXPORT_JOBS" as const,
                        },
                      ]
                    : []),
                ]}
              />
            </div>

            <Alert
              type="info"
              showIcon
              message={bi(
                "รักษาเลขศูนย์นำหน้า HR ID และเก็บค่าดิบต้นฉบับ",
                "Leading Zeros & Raw Values Preserved"
              )}
              description={bi(
                "ระบบอ่านรหัสพนักงาน (เช่น 018) เป็นข้อความและจับคู่แบบตรงตัว แถวที่ไม่พบหรือไม่ถูกต้องจะถูกเน้นในขั้นตอนที่ 2 เพื่อให้แก้ไขหรือข้ามได้โดยไม่เดาค่าแทน",
                "HR IDs (e.g. 018) are read as text and matched exactly against employee profiles. Unmatched or ambiguous rows are highlighted in Step 2 so you can fix or skip them — raw row data is preserved without guessing."
              )}
            />

            <div className="flex flex-wrap items-center gap-3">
              <Upload
                accept=".csv,.xlsx,.xls"
                showUploadList={false}
                beforeUpload={(file) => void handleFileUpload(file)}
              >
                <Button icon={<UploadOutlined />}>
                  {t("err.import.selectFile")}
                </Button>
              </Upload>
              {canImportExportJobs && (
                <Button
                  icon={<DownloadOutlined />}
                  onClick={() =>
                    mode === "EXPORT_JOBS"
                      ? downloadExportJobsExcelTemplate(templateRefData)
                      : downloadErrorReportsExcelTemplate(templateRefData)
                  }
                >
                  {mode === "EXPORT_JOBS"
                    ? bi(
                        "ดาวน์โหลด Template งานส่งออก (.xlsx)",
                        "Download Export Jobs Template (.xlsx)"
                      )
                    : bi(
                        "ดาวน์โหลด Template ความผิดพลาด (.xlsx)",
                        "Download Error Reports Template (.xlsx)"
                      )}
                </Button>
              )}
              {fileName && (
                <Typography.Text>
                  {bi("ไฟล์:", "File:")} <strong>{fileName}</strong> ({rawRows.length}{" "}
                  {bi("แถว", "rows")})
                </Typography.Text>
              )}
              {sheetNames.length > 1 && workbook && (
                <Select
                  className="w-48"
                  value={selectedSheet}
                  options={sheetNames.map((s) => ({ value: s, label: s }))}
                  onChange={(s) => loadSheet(workbook, s, mode)}
                />
              )}
            </div>

            {headers.length > 0 && (
              <>
                <Typography.Title level={5} className="m-0">
                  {t("err.import.columnMapping")}
                </Typography.Title>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {targetFields.map((field) => (
                    <div
                      key={field.key}
                      className="flex flex-col gap-1 rounded p-2"
                      style={{ border: `1px solid ${token.colorBorderSecondary}` }}
                    >
                      <Typography.Text className="text-xs font-medium">
                        {lang === "th" ? field.labelTh : field.labelEn}{" "}
                        {field.required && (
                          <span className="text-red-500">*</span>
                        )}
                      </Typography.Text>
                      <Select
                        allowClear
                        placeholder={bi("— ไม่ใช้งาน —", "— Ignore —")}
                        value={columnMap[field.key]}
                        options={headers.map((h) => ({ value: h, label: h }))}
                        onChange={(val) =>
                          setColumnMap((prev) => ({
                            ...prev,
                            [field.key]: val,
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>

                <div className="flex justify-end">
                  <Button
                    type="primary"
                    icon={<CloudUploadOutlined />}
                    loading={isPreviewing}
                    onClick={() => void handleStartPreview()}
                  >
                    {t("err.import.validatePreview", { count: rawRows.length })}
                  </Button>
                </div>
              </>
            )}
          </div>
        </Card>
      )}

      {step === 1 && preview && (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card>
              <Statistic title={bi("แถวทั้งหมด", "Total Rows")} value={preview.totalRows} />
            </Card>
            <Card>
              <Statistic
                title={bi("พร้อมนำเข้า", "Ready to Import")}
                value={preview.readyCount}
                valueStyle={{ color: "#3f8600" }}
              />
            </Card>
            <Card>
              <Statistic
                title={bi("ซ้ำ (ข้าม)", "Duplicates (Skipped)")}
                value={preview.duplicateCount}
                valueStyle={{ color: "#d48806" }}
              />
            </Card>
            <Card>
              <Statistic
                title={bi("แถวที่มีข้อผิดพลาด", "Invalid / Error Rows")}
                value={preview.errorCount}
                valueStyle={{ color: "#cf1322" }}
              />
            </Card>
          </div>

          <Card
            title={bi("ตัวอย่างผลการตรวจสอบ", "Validation Preview")}
            extra={
              <Space>
                <Button onClick={() => setStep(0)}>{t("err.import.backMapping")}</Button>
                <Button
                  icon={<ReloadOutlined />}
                  loading={isPreviewing}
                  disabled={isCommitting}
                  onClick={() => void runPreview(mappedRows)}
                >
                  {t("err.import.revalidate")}
                </Button>
                <Button
                  type="primary"
                  icon={<CheckCircleOutlined />}
                  loading={isCommitting}
                  disabled={
                    preview.readyCount + preview.updateCount === 0 ||
                    isPreviewing
                  }
                  onClick={() => void handleCommit()}
                >
                  {t("err.import.commit")}
                </Button>
              </Space>
            }
          >
            <Table<ImportPreviewRowResult>
              rowKey="rowIndex"
              size={tableDensity}
              dataSource={preview.rows}
              columns={previewColumns}
              scroll={{ x: "max-content" }}
              pagination={{ pageSize: 20, showSizeChanger: true }}
            />
          </Card>
        </div>
      )}

      {step === 2 && commitResult && (
        <Card>
          <Result
            status="success"
            title={t("err.import.completed")}
            subTitle={bi(
              `เพิ่มใหม่ ${commitResult.insertedCount.toLocaleString()} รายการ · อัปเดต ${commitResult.updatedCount.toLocaleString()} รายการ · ข้ามซ้ำ ${commitResult.skippedDuplicateCount.toLocaleString()} รายการ · ข้ามผิดพลาด ${commitResult.skippedErrorCount.toLocaleString()} รายการ`,
              `Created ${commitResult.insertedCount.toLocaleString()} · Updated ${commitResult.updatedCount.toLocaleString()} · Skipped ${commitResult.skippedDuplicateCount.toLocaleString()} duplicate(s) · Skipped ${commitResult.skippedErrorCount.toLocaleString()} invalid row(s)`
            )}
            extra={[
              <Button
                key="reset"
                onClick={() => {
                  setStep(0);
                  setPreview(null);
                  setCommitResult(null);
                }}
              >
                {t("err.import.importAnother")}
              </Button>,
              <Button
                key="view"
                type="primary"
                onClick={() =>
                  navigate(
                    mode === "EXPORT_JOBS"
                      ? "/operations/export-jobs"
                      : "/operations/error-reports"
                  )
                }
              >
                {mode === "EXPORT_JOBS"
                  ? bi("ไปหน้าทะเบียนงานส่งออก", "View Export Jobs")
                  : bi("ไปหน้าบันทึกความผิดพลาด", "View Error Reports")}
              </Button>,
            ]}
          />
          {commitResult.placeholderJobsCreated > 0 && (
            <Alert
              type="warning"
              showIcon
              icon={<WarningOutlined />}
              message={bi(
                `สร้างงานส่งออกชั่วคราว (Error-Only Placeholder) จำนวน ${commitResult.placeholderJobsCreated} รายการ`,
                `${commitResult.placeholderJobsCreated} Error-Only Placeholder Export Job(s) Created`
              )}
              description={bi(
                "เนื่องจากรายการความผิดพลาดเดิมเหล่านี้ยังไม่มีข้อมูลงานส่งออกในระบบ ระบบจึงสร้างงานชั่วคราวไว้เชื่อมโยง และจะงดแสดงอัตราความผิดพลาด (%) จนกว่าจะนำเข้าทะเบียนงานส่งออกที่สมบูรณ์",
                "Because those historical error rows had no matching Export Job in the register, placeholder jobs were created to link them. Error Rate (%) will remain withheld until full Export Job denominator records are imported."
              )}
            />
          )}
        </Card>
      )}
    </div>
  );
}
