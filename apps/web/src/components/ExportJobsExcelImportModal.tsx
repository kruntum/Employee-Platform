import {
  CheckCircleOutlined,
  CloudUploadOutlined,
  DownloadOutlined,
  FileExcelOutlined,
  InboxOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import type {
  ImportCommitResponse,
  ImportPreviewResponse,
  ImportPreviewRowResult,
} from "@employee-platform/shared";
import { useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Input,
  Modal,
  Progress,
  Result,
  Segmented,
  Select,
  Space,
  Statistic,
  Steps,
  Switch,
  Table,
  Tag,
  Typography,
  Upload,
  message,
  theme,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  EXPORT_JOB_FIELDS,
  buildExportJobImportRows,
  detectImportSource,
  downloadExportJobsExcelTemplate,
  guessColumnMapping,
  parseWorksheetRows,
  runChunkedImportCommit,
  runChunkedImportPreview,
  type ChunkProgress,
} from "../features/error-reporting/excel-import";
import {
  ERROR_ANALYTICS_KEY,
  EXPORT_JOBS_KEY,
  useErrorDocumentTypesQuery,
} from "../features/error-reporting/useErrorReporting";
import {
  useDepartmentsQuery,
  useMembersQuery,
} from "../features/organization/useOrganization";
import { useT } from "../i18n";
import { useUiStore } from "../stores/ui.store";

interface ExportJobsExcelImportModalProps {
  open: boolean;
  onClose: () => void;
}

type StatusFilter = "ALL" | "READY" | "UPDATE" | "DUPLICATE" | "ERROR";

export function ExportJobsExcelImportModal({
  open,
  onClose,
}: ExportJobsExcelImportModalProps) {
  const { lang, t, bi } = useT();
  const { token } = theme.useToken();
  const tableDensity = useUiStore((s) => s.tableDensity);
  const queryClient = useQueryClient();

  const { data: docTypes = [] } = useErrorDocumentTypesQuery();
  const { data: deptRes } = useDepartmentsQuery({ page: 1, pageSize: 100 });
  const { data: memberRes } = useMembersQuery({ page: 1, pageSize: 100 });

  const templateRefData = {
    documentTypes: docTypes,
    departments: deptRes?.data ?? [],
    employees: memberRes?.data ?? [],
  };

  const [step, setStep] = useState(0);
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [fileName, setFileName] = useState("");
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [columnMap, setColumnMap] = useState<Record<string, string | undefined>>(
    {}
  );
  const [useDateFallback, setUseDateFallback] = useState(true);
  const [useJobCodeFallback, setUseJobCodeFallback] = useState(true);

  const [mappedRows, setMappedRows] = useState<Record<string, unknown>[]>([]);
  const [skippedIndexes, setSkippedIndexes] = useState<Set<number>>(new Set());
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [commitResult, setCommitResult] =
    useState<ImportCommitResponse | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [progress, setProgress] = useState<ChunkProgress | null>(null);

  const resetState = () => {
    setStep(0);
    setWorkbook(null);
    setFileName("");
    setSheetNames([]);
    setSelectedSheet("");
    setHeaders([]);
    setRawRows([]);
    setColumnMap({});
    setMappedRows([]);
    setSkippedIndexes(new Set());
    setStatusFilter("ALL");
    setPreview(null);
    setCommitResult(null);
    setProgress(null);
  };

  const handleModalClose = () => {
    resetState();
    onClose();
  };

  const loadSheet = (wb: XLSX.WorkBook, sheetName: string) => {
    const sheet = wb.Sheets[sheetName];
    if (!sheet) return;
    const parsed = parseWorksheetRows(sheet);
    setSelectedSheet(sheetName);
    setHeaders(parsed.headers);
    setRawRows(parsed.rows);
    setColumnMap(guessColumnMapping(parsed.headers, EXPORT_JOB_FIELDS));
  };

  const handleFileUpload = async (file: File) => {
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array", raw: false });
      const firstSheet = wb.SheetNames[0];
      if (!firstSheet) {
        message.error(bi("ไม่พบชีตในไฟล์ Excel", "Workbook has no sheets"));
        return false;
      }
      setWorkbook(wb);
      setFileName(file.name);
      setSheetNames(wb.SheetNames);
      loadSheet(wb, firstSheet);
      message.success(
        bi(
          `โหลดไฟล์ "${file.name}" สำเร็จ (${wb.SheetNames.length} ชีต)`,
          `Loaded "${file.name}" (${wb.SheetNames.length} sheet(s))`
        )
      );
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : bi("ไม่สามารถอ่านไฟล์ Excel ได้", "Failed to parse Excel file")
      );
    }
    return false;
  };

  const runPreview = async (rowsToPreview: Record<string, unknown>[]) => {
    setIsPreviewing(true);
    try {
      const data = await runChunkedImportPreview({
        mode: "EXPORT_JOBS",
        source: detectImportSource(fileName),
        rows: rowsToPreview,
        onProgress: setProgress,
      });
      setMappedRows(rowsToPreview);
      setPreview(data);
      setSkippedIndexes(new Set());
      setStatusFilter("ALL");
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
      message.warning(
        bi(
          "กรุณาเลือกไฟล์ที่มีข้อมูลอย่างน้อย 1 แถว",
          "Please upload a file with at least one data row"
        )
      );
      return;
    }
    const payloadRows = buildExportJobImportRows(rawRows, columnMap, {
      useDateFallback,
      useJobCodeFallback,
    });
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
      message.warning(
        bi(
          "ไม่มีแถวที่พร้อมนำเข้าหรืออัปเดต",
          "No READY or UPDATE rows selected to commit"
        )
      );
      return;
    }

    setIsCommitting(true);
    try {
      const data = await runChunkedImportCommit({
        mode: "EXPORT_JOBS",
        source: detectImportSource(fileName),
        rows: rowsToCommit,
        onProgress: setProgress,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: EXPORT_JOBS_KEY }),
        queryClient.invalidateQueries({ queryKey: ERROR_ANALYTICS_KEY }),
      ]);
      setCommitResult(data);
      setStep(2);
      message.success(
        bi(
          `เพิ่มใหม่ ${data.insertedCount.toLocaleString()} รายการ · อัปเดต ${data.updatedCount.toLocaleString()} รายการ`,
          `Inserted ${data.insertedCount.toLocaleString()} · Updated ${data.updatedCount.toLocaleString()} export job(s)`
        )
      );
    } catch (err) {
      if (err instanceof Error) message.error(err.message);
    } finally {
      setIsCommitting(false);
      setProgress(null);
    }
  };

  const filteredPreviewRows = useMemo(() => {
    if (!preview) return [];
    if (statusFilter === "ALL") return preview.rows;
    return preview.rows.filter((r) => r.status === statusFilter);
  }, [preview, statusFilter]);

  const previewColumns: ColumnsType<ImportPreviewRowResult> = [
    {
      title: bi("ข้าม", "Skip"),
      key: "skip",
      width: 55,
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
      width: 52,
    },
    {
      title: t("common.status"),
      dataIndex: "status",
      width: 115,
      render: (status: ImportPreviewRowResult["status"]) => {
        if (status === "READY")
          return <Tag color="green">{bi("เพิ่มใหม่", "READY")}</Tag>;
        if (status === "UPDATE")
          return <Tag color="blue">{bi("อัปเดต", "UPDATE")}</Tag>;
        if (status === "DUPLICATE")
          return <Tag color="gold">{bi("ซ้ำ (ข้าม)", "DUPLICATE")}</Tag>;
        return <Tag color="red">{bi("ผิดพลาด", "ERROR")}</Tag>;
      },
    },
    {
      title: bi(
        "ข้อมูลหลัก (แก้ไขได้แล้วกดตรวจสอบใหม่)",
        "Key Fields (Editable — click Re-validate after edits)"
      ),
      key: "fields",
      width: 470,
      render: (_, r) => {
        const idx = r.rowIndex - 1;
        const current = mappedRows[idx] ?? {};
        const editableKeys = [
          { key: "jobCode", label: "Work Order" },
          { key: "exportDate", label: "Date" },
          { key: "invoiceNo", label: "Invoice" },
          { key: "containerNo", label: "Container" },
        ];
        return (
          <div className="flex flex-wrap gap-1.5">
            {editableKeys.map(({ key, label }) => (
              <Input
                key={key}
                addonBefore={<span className="text-[11px]">{label}</span>}
                className="w-44"
                value={String(current[key] ?? "")}
                onChange={(e) => handleRowCellChange(idx, key, e.target.value)}
              />
            ))}
          </div>
        );
      },
    },
    {
      title: bi("ผลการตรวจสอบ / คำเตือน", "Validation & Warnings"),
      key: "messages",
      width: 260,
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
            <span className="text-emerald-600">
              {bi("ผ่านการตรวจสอบ", "Valid")}
            </span>
          )}
        </div>
      ),
    },
  ];

  const mappedCount = Object.values(columnMap).filter(Boolean).length;

  return (
    <Modal
      title={
        <Space>
          <FileExcelOutlined className="text-emerald-600" />
          <span>{t("err.jobs.importExcel")}</span>
        </Space>
      }
      open={open}
      onCancel={handleModalClose}
      footer={null}
      width={1160}
      destroyOnClose
    >
      <div className="flex flex-col gap-4 pt-2">
        <Steps
          size="small"
          current={step}
          items={[
            { title: t("err.import.step1") },
            { title: t("err.import.step2") },
            { title: t("err.import.step3") },
          ]}
        />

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
                      `กำลังนำเข้าข้อมูลลงฐานข้อมูล: ${progress.processed.toLocaleString()} / ${progress.total.toLocaleString()} แถว (กรุณาอย่าปิดหน้าต่างนี้)`,
                      `Importing into database: ${progress.processed.toLocaleString()} / ${progress.total.toLocaleString()} rows (please keep this window open)`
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
          <div className="flex flex-col gap-3">
            <Alert
              type="info"
              showIcon
              message={bi(
                "รองรับไฟล์ Excel ทะเบียนงานส่งออกครบ 46 คอลัมน์อัตโนมัติ",
                "Auto-maps Company Export Jobs Excel (46 Columns)"
              )}
              description={bi(
                "ระบบจะจับคู่คอลัมน์หลักอัตโนมัติ (work order number, DATE INVOICE/etd, invoice number, container No., bl number/GuoLian order number) และบันทึกคอลัมน์ที่เหลือทั้งหมดเก็บไว้ครบถ้วนในรายละเอียดงาน",
                "Core fields (work order number, DATE INVOICE/etd, invoice number, container No., bl number/GuoLian order number) are auto-mapped, while all remaining Excel columns are preserved in full in each job's detail view."
              )}
              action={
                <Button
                  size="small"
                  icon={<DownloadOutlined />}
                  onClick={() => downloadExportJobsExcelTemplate(templateRefData)}
                >
                  {bi("ดาวน์โหลดไฟล์ตัวอย่าง .xlsx", "Download .xlsx Template")}
                </Button>
              }
            />

            <Upload.Dragger
              accept=".xlsx,.xls,.csv"
              multiple={false}
              showUploadList={false}
              beforeUpload={(file) => void handleFileUpload(file)}
            >
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">
                {bi(
                  "คลิกหรือลากไฟล์ Excel (.xlsx, .xls) หรือ .csv มาวางที่นี่",
                  "Click or drag Excel (.xlsx, .xls) or .csv file here"
                )}
              </p>
              <p className="ant-upload-hint">
                {fileName
                  ? bi(
                      `ไฟล์ที่เลือก: ${fileName} (${rawRows.length.toLocaleString()} แถว · ${headers.length} คอลัมน์)`,
                      `Selected: ${fileName} (${rawRows.length.toLocaleString()} rows · ${headers.length} columns)`
                    )
                  : bi(
                      "ไม่จำกัดจำนวนแถว (รองรับ 20,000+ แถวด้วยระบบแบ่งส่งอัตโนมัติ) และแปลงรูปแบบวันที่/พ.ศ. ให้อัตโนมัติ",
                      "No row limit (supports 20,000+ rows with automatic batching) plus automatic date & Buddhist Era normalization"
                    )}
              </p>
            </Upload.Dragger>

            {sheetNames.length > 1 && workbook && (
              <div className="flex items-center gap-2">
                <Typography.Text strong>
                  {bi("เลือกชีต (Sheet):", "Select Sheet:")}
                </Typography.Text>
                <Select
                  className="w-60"
                  value={selectedSheet}
                  options={sheetNames.map((s) => ({ value: s, label: s }))}
                  onChange={(s) => loadSheet(workbook, s)}
                />
              </div>
            )}

            {headers.length > 0 && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Space>
                    <Typography.Text strong>
                      {t("err.import.columnMapping")}
                    </Typography.Text>
                    <Tag color="blue">
                      {bi(
                        `จับคู่อัตโนมัติ ${mappedCount}/${EXPORT_JOB_FIELDS.length} ฟิลด์หลัก`,
                        `Auto-mapped ${mappedCount}/${EXPORT_JOB_FIELDS.length} core fields`
                      )}
                    </Tag>
                    <Tag color="green">
                      {bi(
                        `เก็บข้อมูลดิบครบ ${headers.length} คอลัมน์`,
                        `Preserving all ${headers.length} raw columns`
                      )}
                    </Tag>
                  </Space>
                  <Space size="middle" wrap>
                    <Space size="small">
                      <Switch
                        size="small"
                        checked={useDateFallback}
                        onChange={setUseDateFallback}
                      />
                      <Typography.Text className="text-xs">
                        {bi(
                          "ใช้วันที่สำรอง (etd/atd/operating time) เมื่อ DATE INVOICE ว่าง",
                          "Fallback to etd/atd/operating time if DATE INVOICE is blank"
                        )}
                      </Typography.Text>
                    </Space>
                    <Space size="small">
                      <Switch
                        size="small"
                        checked={useJobCodeFallback}
                        onChange={setUseJobCodeFallback}
                      />
                      <Typography.Text className="text-xs">
                        {bi(
                          "ใช้ booking/invoice แทนเมื่อ work order number ว่าง",
                          "Fallback to booking/invoice if work order number is blank"
                        )}
                      </Typography.Text>
                    </Space>
                  </Space>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {EXPORT_JOB_FIELDS.map((field) => (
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
                        showSearch
                        optionFilterProp="label"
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

                <div className="flex justify-end gap-2 pt-1">
                  <Button onClick={handleModalClose}>
                    {t("common.cancel")}
                  </Button>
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
        )}

        {step === 1 && preview && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <Card size="small">
                <Statistic
                  title={bi("แถวทั้งหมด", "Total Rows")}
                  value={preview.totalRows}
                />
              </Card>
              <Card size="small">
                <Statistic
                  title={bi("เพิ่มใหม่", "New (Ready)")}
                  value={preview.readyCount}
                  styles={{ content: { color: "#3f8600" } }}
                />
              </Card>
              <Card size="small">
                <Statistic
                  title={bi("อัปเดตข้อมูล", "To Update")}
                  value={preview.updateCount}
                  styles={{ content: { color: "#1677ff" } }}
                />
              </Card>
              <Card size="small">
                <Statistic
                  title={bi("ซ้ำ (ข้าม)", "Unchanged (Skip)")}
                  value={preview.duplicateCount}
                  styles={{ content: { color: "#d48806" } }}
                />
              </Card>
              <Card size="small">
                <Statistic
                  title={bi("ผิดพลาด", "Invalid / Error")}
                  value={preview.errorCount}
                  styles={{ content: { color: "#cf1322" } }}
                />
              </Card>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Segmented<StatusFilter>
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  {
                    label: `${bi("ทั้งหมด", "All")} (${preview.totalRows})`,
                    value: "ALL",
                  },
                  {
                    label: `${bi("เพิ่มใหม่", "New")} (${preview.readyCount})`,
                    value: "READY",
                  },
                  {
                    label: `${bi("อัปเดต", "Update")} (${preview.updateCount})`,
                    value: "UPDATE",
                  },
                  {
                    label: `${bi("ซ้ำ", "Duplicate")} (${preview.duplicateCount})`,
                    value: "DUPLICATE",
                  },
                  {
                    label: `${bi("ผิดพลาด", "Error")} (${preview.errorCount})`,
                    value: "ERROR",
                  },
                ]}
              />
              <Space>
                <Button onClick={() => setStep(0)}>
                  {t("err.import.backMapping")}
                </Button>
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
            </div>

            <Table<ImportPreviewRowResult>
              rowKey="rowIndex"
              size={tableDensity}
              dataSource={filteredPreviewRows}
              columns={previewColumns}
              scroll={{ x: "max-content", y: 380 }}
              pagination={{ pageSize: 20, showSizeChanger: true }}
            />
          </div>
        )}

        {step === 2 && commitResult && (
          <Result
            status="success"
            title={t("err.import.completed")}
            subTitle={bi(
              `เพิ่มใหม่ ${commitResult.insertedCount.toLocaleString()} รายการ · อัปเดต ${commitResult.updatedCount.toLocaleString()} รายการ · ข้ามซ้ำ ${commitResult.skippedDuplicateCount.toLocaleString()} รายการ · ข้ามผิดพลาด ${commitResult.skippedErrorCount.toLocaleString()} รายการ`,
              `Created ${commitResult.insertedCount.toLocaleString()} · Updated ${commitResult.updatedCount.toLocaleString()} · Skipped ${commitResult.skippedDuplicateCount.toLocaleString()} duplicate(s) · Skipped ${commitResult.skippedErrorCount.toLocaleString()} invalid row(s)`
            )}
            extra={[
              <Button key="another" onClick={resetState}>
                {t("err.import.importAnother")}
              </Button>,
              <Button key="done" type="primary" onClick={handleModalClose}>
                {bi("ปิดและดูทะเบียนงานส่งออก", "Close & View Export Jobs")}
              </Button>,
            ]}
          />
        )}
      </div>
    </Modal>
  );
}
