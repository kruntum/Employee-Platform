import type {
  ImportCommitResponse,
  ImportPreviewResponse,
  ImportPreviewRowResult,
} from "@employee-platform/shared";
import * as XLSX from "xlsx";
import { apiClient } from "../../services/api";

export interface TargetFieldDef {
  key: string;
  labelTh: string;
  labelEn: string;
  required?: boolean;
  aliases: string[];
}

/**
 * Exact 46-column template matching the company's Export Jobs Excel register.
 */
export const EXPORT_JOBS_EXCEL_TEMPLATE_HEADERS = [
  "work order status",
  "bill status",
  "แจ้งเกษร INSPECTION",
  "operator (Inspection)",
  "operating time",
  "booking number",
  "container No.",
  "invoice number",
  "bl number/GuoLian order number",
  "POD",
  "vessel",
  "voyage",
  "etd",
  "atd",
  "date of arriving at port",
  "work order number",
  "goods",
  "shipping mark",
  "customer code",
  "customer",
  "factory",
  "shipper",
  "consignee",
  "notifier",
  "shipping company",
  "forwarder",
  "Transfer Port",
  "estimated time of closing",
  "business",
  "file",
  "customer service",
  "return container status",
  "type",
  "type of goods",
  "type of business",
  "input time",
  "transaction mode",
  "type of payment",
  "OTC date",
  "loading address",
  "contact person",
  "tel",
  "note",
  "modifying time",
  "modifier",
  "DATE INVOICE",
] as const;

export const EXPORT_JOB_FIELDS: TargetFieldDef[] = [
  {
    key: "jobCode",
    labelTh: "รหัสงาน (Work Order / Job Code)",
    labelEn: "Job Code (Work Order No.)",
    required: true,
    aliases: [
      "work order number",
      "work_order_number",
      "job_code",
      "jobcode",
      "job no",
      "booking number",
      "รหัสงาน",
    ],
  },
  {
    key: "exportDate",
    labelTh: "วันที่ส่งออก (DATE INVOICE / ETD)",
    labelEn: "Export Date (DATE INVOICE / ETD)",
    required: true,
    aliases: [
      "date invoice",
      "date_invoice",
      "export_date",
      "etd",
      "atd",
      "operating time",
      "input time",
      "วันที่ส่งออก",
      "วันที่งานเสร็จ",
      "date",
    ],
  },
  {
    key: "invoiceNo",
    labelTh: "เลขที่ Invoice",
    labelEn: "Invoice No.",
    required: true,
    aliases: [
      "invoice number",
      "invoice_number",
      "invoice_no",
      "invoice",
      "inv",
      "อินวอยซ์",
    ],
  },
  {
    key: "containerNo",
    labelTh: "เบอร์ตู้ (Container No.)",
    labelEn: "Container No.",
    aliases: [
      "container no.",
      "container no",
      "container_no",
      "container",
      "เบอร์ตู้",
    ],
  },
  {
    key: "shipmentRef",
    labelTh: "เลขอ้างอิง B/L หรือ Booking",
    labelEn: "Shipment / B/L Ref",
    aliases: [
      "bl number/guolian order number",
      "bl number",
      "booking number",
      "shipment_ref",
      "shipment",
      "ref",
    ],
  },
];

export const ERROR_REPORT_FIELDS: TargetFieldDef[] = [
  {
    key: "reportedDate",
    labelTh: "วันที่แจ้ง (YYYY-MM-DD)",
    labelEn: "Reported Date (YYYY-MM-DD)",
    required: true,
    aliases: ["reported_date", "report_date", "วันที่แจ้ง", "date"],
  },
  {
    key: "invoiceNo",
    labelTh: "เลขที่ Invoice",
    labelEn: "Invoice No.",
    required: true,
    aliases: ["invoice number", "invoice_no", "invoice", "inv", "อินวอยซ์"],
  },
  {
    key: "containerNo",
    labelTh: "เบอร์ตู้",
    labelEn: "Container No.",
    aliases: ["container no.", "container_no", "container", "เบอร์ตู้"],
  },
  {
    key: "jobCode",
    labelTh: "รหัสงานส่งออก (ไม่บังคับ)",
    labelEn: "Export Job Code (optional)",
    aliases: ["work order number", "job_code", "jobcode", "รหัสงาน"],
  },
  {
    key: "exportDate",
    labelTh: "วันที่ส่งออก (ไม่บังคับ)",
    labelEn: "Export Date (optional)",
    aliases: ["date invoice", "export_date", "etd", "วันที่ส่งออก"],
  },
  {
    key: "documentTypeCode",
    labelTh: "ประเภทเอกสาร",
    labelEn: "Document Type",
    required: true,
    aliases: ["doc_type", "document_type", "ประเภทเอกสาร"],
  },
  {
    key: "reporterEmployeeCode",
    labelTh: "รหัสพนักงานผู้แจ้ง",
    labelEn: "Reporter HR ID",
    aliases: ["reporter_hr_id", "reporter_code"],
  },
  {
    key: "reporterExternalName",
    labelTh: "ชื่อผู้แจ้งภายนอก",
    labelEn: "Reporter External Name",
    aliases: ["reporter", "ผู้แจ้ง", "reporter_name"],
  },
  {
    key: "responsiblePartyType",
    labelTh: "ประเภทผู้รับผิดชอบหลัก",
    labelEn: "Responsible Party Type",
    required: true,
    aliases: [
      "responsible_party",
      "party_type",
      "ผู้รับผิดชอบ",
      "ประเภทผู้รับผิดชอบ",
    ],
  },
  {
    key: "responsibleDepartmentCode",
    labelTh: "ทีม / แผนกผู้รับผิดชอบ",
    labelEn: "Responsible Team/Dept",
    aliases: ["responsible_dept", "responsible_team", "ทีมผู้รับผิดชอบ"],
  },
  {
    key: "responsibleEmployeeCode",
    labelTh: "รหัสพนักงานผู้รับผิดชอบ",
    labelEn: "Responsible HR ID",
    aliases: ["responsible_hr_id", "responsible_emp", "รหัสผู้รับผิดชอบ"],
  },
  {
    key: "responsibleExternalName",
    labelTh: "ชื่อผู้รับผิดชอบภายนอก",
    labelEn: "Responsible External Name",
    aliases: ["external_name", "หน่วยงานภายนอก"],
  },
  {
    key: "errorSummary",
    labelTh: "สรุปข้อผิดพลาด",
    labelEn: "Error Summary",
    required: true,
    aliases: [
      "error_summary",
      "summary",
      "error",
      "รายละเอียดข้อผิดพลาด",
      "ข้อผิดพลาด",
    ],
  },
  {
    key: "errorDescription",
    labelTh: "รายละเอียดเพิ่มเติม",
    labelEn: "Error Description",
    aliases: ["description", "error_description", "รายละเอียดเพิ่มเติม"],
  },
  {
    key: "correctiveAction",
    labelTh: "วิธีแก้ไข",
    labelEn: "Corrective Action",
    aliases: ["corrective_action", "action", "วิธีแก้ไข"],
  },
  {
    key: "status",
    labelTh: "สถานะ",
    labelEn: "Status",
    aliases: ["status", "สถานะ"],
  },
  {
    key: "costTypeCode",
    labelTh: "รหัสประเภทค่าใช้จ่าย",
    labelEn: "Cost Type Code",
    aliases: ["cost_type", "ประเภทค่าใช้จ่าย"],
  },
  {
    key: "costAmount",
    labelTh: "จำนวนเงิน (ว่าง = ยังไม่ทราบยอด)",
    labelEn: "Cost Amount (blank = unknown)",
    aliases: ["cost", "amount", "cost_amount", "ค่าใช้จ่าย"],
  },
  {
    key: "costCurrency",
    labelTh: "สกุลเงิน (ค่าเริ่มต้น THB)",
    labelEn: "Cost Currency (default THB)",
    aliases: ["currency", "สกุลเงิน"],
  },
];

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeHeaderCompact(h: string): string {
  return h.trim().toLowerCase().replace(/[\s\-_.()]+/g, "_");
}

/**
 * Matches Excel headers to target fields using exact alias priority first,
 * then compact exact match, then substring fallback.
 */
export function guessColumnMapping(
  headers: string[],
  fields: TargetFieldDef[]
): Record<string, string | undefined> {
  const mapping: Record<string, string | undefined> = {};
  const indexed = headers.map((raw) => ({
    raw,
    norm: normalizeHeader(raw),
    compact: normalizeHeaderCompact(raw),
  }));

  for (const field of fields) {
    const candidates = [field.key, ...field.aliases];
    let found: string | undefined;

    // 1. Exact normalized match in priority order
    for (const alias of candidates) {
      const aNorm = normalizeHeader(alias);
      const aCompact = normalizeHeaderCompact(alias);
      const exact = indexed.find(
        (h) => h.norm === aNorm || h.compact === aCompact
      );
      if (exact) {
        found = exact.raw;
        break;
      }
    }

    // 2. Substring fallback in priority order (skip short ambiguous aliases like "type" or "date")
    if (!found) {
      for (const alias of candidates) {
        const aNorm = normalizeHeader(alias);
        if (aNorm.length < 5) continue;
        const partial = indexed.find((h) => h.norm.includes(aNorm));
        if (partial) {
          found = partial.raw;
          break;
        }
      }
    }

    if (found) {
      mapping[field.key] = found;
    }
  }

  return mapping;
}

function formatIso(year: number, month: number, day: number): string | null {
  const y = year >= 2400 ? year - 543 : year;
  if (y < 1900 || y > 2150 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const d = new Date(Date.UTC(y, month - 1, day));
  if (
    d.getUTCFullYear() !== y ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return `${String(y).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Normalizes common Excel date formats to YYYY-MM-DD on the client
 * so preview fields display clean dates before server validation.
 */
export function normalizeExcelDateClient(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(trimmed);
  if (isoMatch) {
    return (
      formatIso(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3])) ??
      trimmed
    );
  }

  const dmyMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})(?:[T\s].*)?$/.exec(
    trimmed
  );
  if (dmyMatch) {
    const p1 = Number(dmyMatch[1]);
    const p2 = Number(dmyMatch[2]);
    let year = Number(dmyMatch[3]);
    if (year < 100) year += year >= 70 ? 1900 : 2000;
    if (p2 > 12 && p1 <= 12) {
      return formatIso(year, p1, p2) ?? trimmed;
    }
    return formatIso(year, p2, p1) ?? trimmed;
  }

  if (/^\d{5}(?:\.\d+)?$/.test(trimmed)) {
    const serial = Math.floor(Number(trimmed));
    if (serial >= 25569 && serial <= 80000) {
      const d = new Date((serial - 25569) * 86400 * 1000);
      return (
        formatIso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()) ??
        trimmed
      );
    }
  }

  return trimmed;
}

const FALLBACK_DATE_COLUMNS = [
  "DATE INVOICE",
  "etd",
  "atd",
  "operating time",
  "input time",
  "OTC date",
];

function findValueByHeaderAlias(
  raw: Record<string, string>,
  aliases: string[]
): string {
  const entries = Object.entries(raw);
  for (const alias of aliases) {
    const target = normalizeHeader(alias);
    const match = entries.find(([k]) => normalizeHeader(k) === target);
    if (match && match[1].trim() !== "") {
      return match[1].trim();
    }
  }
  return "";
}

/**
 * Parses a worksheet to non-empty string rows, preserving leading zeros.
 */
export function parseWorksheetRows(sheet: XLSX.WorkSheet): {
  headers: string[];
  rows: Record<string, string>[];
} {
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    raw: false,
    defval: "",
  });
  if (rawRows.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = Object.keys(rawRows[0]!).filter(
    (h) => !h.startsWith("__EMPTY") || rawRows.some((r) => String(r[h] ?? "").trim() !== "")
  );

  const cleanedRows: Record<string, string>[] = [];
  for (const row of rawRows) {
    const clean: Record<string, string> = {};
    let hasAnyValue = false;
    for (const h of headers) {
      const val = String(row[h] ?? "").trim();
      clean[h] = val;
      if (val !== "") hasAnyValue = true;
    }
    if (hasAnyValue) {
      cleanedRows.push(clean);
    }
  }

  return { headers, rows: cleanedRows };
}

/**
 * Builds typed API import payload rows for EXPORT_JOBS, preserving all raw Excel columns
 * in `raw` and applying optional fallback for date and jobCode when blank.
 */
export function buildExportJobImportRows(
  rawRows: Record<string, string>[],
  columnMap: Record<string, string | undefined>,
  options?: { useDateFallback?: boolean; useJobCodeFallback?: boolean }
): Record<string, unknown>[] {
  const useDateFallback = options?.useDateFallback ?? true;
  const useJobCodeFallback = options?.useJobCodeFallback ?? true;

  return rawRows.map((raw) => {
    const mapped: Record<string, unknown> = { raw };
    for (const field of EXPORT_JOB_FIELDS) {
      const col = columnMap[field.key];
      if (!col) continue;
      let val = (raw[col] ?? "").trim();
      if (field.key === "exportDate" && val !== "") {
        val = normalizeExcelDateClient(val);
      }
      if (val !== "") {
        mapped[field.key] = val;
      }
    }

    // Fallback date if primary mapped column is empty on this row
    if (!mapped.exportDate && useDateFallback) {
      const fallbackDate = findValueByHeaderAlias(raw, FALLBACK_DATE_COLUMNS);
      if (fallbackDate) {
        mapped.exportDate = normalizeExcelDateClient(fallbackDate);
      }
    }

    // Fallback jobCode if work order number is empty on this row
    if (!mapped.jobCode && useJobCodeFallback) {
      const fallbackCode =
        findValueByHeaderAlias(raw, [
          "work order number",
          "booking number",
          "bl number/GuoLian order number",
        ]) ||
        (typeof mapped.invoiceNo === "string" && mapped.invoiceNo
          ? `${mapped.invoiceNo}${typeof mapped.containerNo === "string" && mapped.containerNo ? `-${mapped.containerNo}` : ""}`
          : "");
      if (fallbackCode) {
        mapped.jobCode = fallbackCode;
      }
    }

    return mapped;
  });
}

export function detectImportSource(fileName: string): "IMPORT_CSV" | "IMPORT_EXCEL" {
  return fileName.toLowerCase().endsWith(".csv") ? "IMPORT_CSV" : "IMPORT_EXCEL";
}

export interface TemplateReferenceData {
  documentTypes?: Array<{
    code: string;
    name: string;
    description?: string | null;
    isActive?: boolean;
  }>;
  costTypes?: Array<{
    code: string;
    name: string;
    description?: string | null;
    isActive?: boolean;
  }>;
  departments?: Array<{
    code: string;
    name: string;
  }>;
  employees?: Array<{
    employeeCode: string;
    firstName: string;
    lastName: string;
    nickname?: string | null;
    department?: { code: string; name: string } | null;
  }>;
}

function appendReferenceSheets(
  wb: XLSX.WorkBook,
  refData?: TemplateReferenceData,
  includeCostTypes = false
) {
  const docTypes = (refData?.documentTypes ?? []).filter(
    (d) => d.isActive !== false
  );
  const docSheet = XLSX.utils.json_to_sheet(
    docTypes.length > 0
      ? docTypes.map((d) => ({
          "รหัส (document_type)": d.code,
          "ชื่อประเภทเอกสาร": d.name,
          "คำอธิบาย": d.description ?? "",
        }))
      : [{ "รหัส (document_type)": "DEC", "ชื่อประเภทเอกสาร": "ใบขนสินค้าขาออก", "คำอธิบาย": "" }]
  );
  XLSX.utils.book_append_sheet(wb, docSheet, "ฐานข้อมูล_ประเภทเอกสาร");

  if (includeCostTypes) {
    const costTypes = (refData?.costTypes ?? []).filter(
      (c) => c.isActive !== false
    );
    const costSheet = XLSX.utils.json_to_sheet(
      costTypes.length > 0
        ? costTypes.map((c) => ({
            "รหัส (cost_type)": c.code,
            "ชื่อประเภทค่าใช้จ่าย": c.name,
            "คำอธิบาย": c.description ?? "",
          }))
        : [{ "รหัส (cost_type)": "DOC_AMEND", "ชื่อประเภทค่าใช้จ่าย": "ค่าแก้ไขเอกสาร", "คำอธิบาย": "" }]
    );
    XLSX.utils.book_append_sheet(wb, costSheet, "ฐานข้อมูล_ค่าใช้จ่าย");
  }

  const depts = refData?.departments ?? [];
  const deptSheet = XLSX.utils.json_to_sheet(
    depts.length > 0
      ? depts.map((d) => ({
          "รหัสแผนก (responsible_dept)": d.code,
          "ชื่อแผนก / ทีม": d.name,
        }))
      : [{ "รหัสแผนก (responsible_dept)": "OPS", "ชื่อแผนก / ทีม": "ฝ่ายปฏิบัติการส่งออก" }]
  );
  XLSX.utils.book_append_sheet(wb, deptSheet, "ฐานข้อมูล_แผนก");

  const emps = refData?.employees ?? [];
  const empSheet = XLSX.utils.json_to_sheet(
    emps.length > 0
      ? emps.map((e) => ({
          "รหัสพนักงาน (HR ID)": e.employeeCode,
          "ชื่อ-นามสกุล": `${e.firstName} ${e.lastName}`,
          "ชื่อเล่น": e.nickname ?? "",
          "รหัสแผนก": e.department?.code ?? "",
          "ชื่อแผนก": e.department?.name ?? "",
        }))
      : [
          {
            "รหัสพนักงาน (HR ID)": "001",
            "ชื่อ-นามสกุล": "สมชาย ใจดี",
            "ชื่อเล่น": "ชาย",
            "รหัสแผนก": "OPS",
            "ชื่อแผนก": "ฝ่ายปฏิบัติการส่งออก",
          },
        ]
  );
  XLSX.utils.book_append_sheet(wb, empSheet, "ฐานข้อมูล_พนักงาน");
}

/**
 * Downloads a ready-to-use .xlsx template with the company's 46 Export Jobs columns,
 * Thai sample data, and live reference sheets from the system.
 */
export function downloadExportJobsExcelTemplate(
  refData?: TemplateReferenceData
) {
  const firstEmp = refData?.employees?.[0];
  const firstDept = refData?.departments?.[0];
  const firstDoc = (refData?.documentTypes ?? []).find(
    (d) => d.isActive !== false
  );

  const sampleRow: Record<string, string> = {};
  for (const h of EXPORT_JOBS_EXCEL_TEMPLATE_HEADERS) {
    sampleRow[h] = "";
  }
  sampleRow["work order status"] = "เสร็จสิ้น";
  sampleRow["bill status"] = "วางบิลแล้ว";
  sampleRow["แจ้งเกษร INSPECTION"] = "แจ้งตรวจแล้ว";
  sampleRow["operator (Inspection)"] = firstEmp?.employeeCode ?? "001";
  sampleRow["operating time"] = "2026-03-15";
  sampleRow["booking number"] = "BK2026030001";
  sampleRow["container No."] = "MSKU1234567";
  sampleRow["invoice number"] = "INV-2026-0001";
  sampleRow["bl number/GuoLian order number"] = "BL2026030001";
  sampleRow["POD"] = "เซี่ยงไฮ้ (Shanghai)";
  sampleRow["vessel"] = "EVER GIVEN";
  sampleRow["voyage"] = "V.026E";
  sampleRow["etd"] = "2026-03-18";
  sampleRow["atd"] = "2026-03-18";
  sampleRow["date of arriving at port"] = "2026-03-25";
  sampleRow["work order number"] = "WO-2026-0001";
  sampleRow["goods"] = "ผลไม้สดส่งออก (ทุเรียน)";
  sampleRow["shipping mark"] = "N/M";
  sampleRow["customer code"] = "CUST-001";
  sampleRow["customer"] = "บริษัท ตัวอย่างส่งออก จำกัด";
  sampleRow["factory"] = "โรงคัดบรรจุจันทบุรี 1";
  sampleRow["shipper"] = "บริษัท ตัวอย่างส่งออก จำกัด";
  sampleRow["consignee"] = "Shanghai Fruit Import Co., Ltd.";
  sampleRow["shipping company"] = "EVERGREEN";
  sampleRow["forwarder"] = "บริษัท โลจิสติกส์ตัวอย่าง จำกัด";
  sampleRow["business"] = firstDept?.code ?? "OPS";
  sampleRow["customer service"] = firstEmp
    ? `${firstEmp.firstName} ${firstEmp.lastName}`
    : "สมหญิง รักงาน";
  sampleRow["type"] = firstDoc?.code ?? "DEC";
  sampleRow["type of goods"] = "สินค้าเกษตร/ผลไม้สด";
  sampleRow["type of business"] = "ส่งออกทางเรือ (Sea Export)";
  sampleRow["loading address"] = "จ.จันทบุรี";
  sampleRow["contact person"] = "คุณสมชาย";
  sampleRow["tel"] = "081-234-5678";
  sampleRow["note"] = "ตัวอย่างข้อมูลนำเข้าทะเบียนงานส่งออก";
  sampleRow["DATE INVOICE"] = "2026-03-15";

  const ws = XLSX.utils.json_to_sheet([sampleRow], {
    header: [...EXPORT_JOBS_EXCEL_TEMPLATE_HEADERS],
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "ExportJobs");
  appendReferenceSheets(wb, refData, false);
  XLSX.writeFile(wb, "export-jobs-template.xlsx");
}

export const ERROR_REPORTS_EXCEL_TEMPLATE_HEADERS = [
  "reported_date",
  "invoice_no",
  "container_no",
  "job_code",
  "export_date",
  "document_type",
  "reporter_hr_id",
  "reporter_name",
  "responsible_party",
  "responsible_dept",
  "responsible_hr_id",
  "external_name",
  "error_summary",
  "error_description",
  "corrective_action",
  "status",
  "cost_type",
  "cost_amount",
  "cost_currency",
] as const;

/**
 * Downloads a ready-to-use .xlsx template for Error Reports with Thai sample data
 * populated from live system records and live database reference sheets.
 */
export function downloadErrorReportsExcelTemplate(
  refData?: TemplateReferenceData
) {
  const activeDocs = (refData?.documentTypes ?? []).filter(
    (d) => d.isActive !== false
  );
  const activeCosts = (refData?.costTypes ?? []).filter(
    (c) => c.isActive !== false
  );
  const firstDoc = activeDocs[0]?.code ?? "DEC";
  const secondDoc = activeDocs[1]?.code ?? firstDoc;
  const firstCost = activeCosts[0]?.code ?? "DOC_AMEND";
  const firstDept = refData?.departments?.[0]?.code ?? "OPS";
  const firstEmpCode = refData?.employees?.[0]?.employeeCode ?? "001";

  const sampleRows: Array<Record<string, string>> = [
    {
      reported_date: "2026-03-16",
      invoice_no: "INV-2026-0001",
      container_no: "MSKU1234567",
      job_code: "WO-2026-0001",
      export_date: "2026-03-15",
      document_type: firstDoc,
      reporter_hr_id: firstEmpCode,
      reporter_name: "",
      responsible_party: "COMPANY_CUSTOMS",
      responsible_dept: firstDept,
      responsible_hr_id: firstEmpCode,
      external_name: "",
      error_summary: "ระบุพิกัดศุลกากร (HS Code) ในใบขนสินค้าไม่ถูกต้อง",
      error_description: "คีย์รหัส HS Code ผิดหมวด ทำให้ต้องยื่นขอแก้ไขใบขนสินค้าขาออก",
      corrective_action: "ยื่นคำร้องแก้ไขใบขนสินค้าและตรวจสอบซ้ำก่อนปล่อยสินค้า",
      status: "OPEN",
      cost_type: firstCost,
      cost_amount: "1500.00",
      cost_currency: "THB",
    },
    {
      reported_date: "2026-03-17",
      invoice_no: "INV-2026-0002",
      container_no: "MSKU7654321",
      job_code: "WO-2026-0002",
      export_date: "2026-03-16",
      document_type: secondDoc,
      reporter_hr_id: "",
      reporter_name: "ลูกค้า / สายเรือ",
      responsible_party: "CUSTOMER",
      responsible_dept: "",
      responsible_hr_id: "",
      external_name: "บริษัท ตัวอย่างลูกค้า จำกัด",
      error_summary: "ลูกค้าขอแก้ไขที่อยู่ Consignee หลังปิดตู้",
      error_description: "ลูกค้าส่งเอกสารแก้ไขชื่อ-ที่อยู่ผู้รับปลายทางหลังเวลา Closing",
      corrective_action: "ดำเนินการแก้ไขเอกสาร B/L และแจ้งสายเรือเรียบร้อย",
      status: "RESOLVED",
      cost_type: "",
      cost_amount: "",
      cost_currency: "THB",
    },
  ];

  const guideRows = [
    {
      คอลัมน์: "reported_date / export_date",
      บังคับกรอก: "reported_date: บังคับ",
      ค่าที่รองรับในระบบ: "YYYY-MM-DD หรือ DD/MM/YYYY (รองรับปี พ.ศ. เช่น 16/03/2569)",
    },
    {
      คอลัมน์: "document_type",
      บังคับกรอก: "บังคับ",
      ค่าที่รองรับในระบบ: "ดูรหัสจริงทั้งหมดในแท็บ 'ฐานข้อมูล_ประเภทเอกสาร'",
    },
    {
      คอลัมน์: "responsible_party",
      บังคับกรอก: "บังคับ",
      ค่าที่รองรับในระบบ:
        "COMPANY_CUSTOMS (แผนกศุลกากรบริษัท) | OTHER_DEPARTMENT (แผนกอื่นในบริษัท) | CUSTOMER (ลูกค้า) | EXTERNAL_CUSTOMS (ศุลกากรภายนอก) | OTHER (อื่น ๆ)",
    },
    {
      คอลัมน์: "responsible_dept / responsible_hr_id",
      บังคับกรอก: "บังคับเมื่อเป็น COMPANY_CUSTOMS หรือ OTHER_DEPARTMENT",
      ค่าที่รองรับในระบบ:
        "ดูรหัสจริงในแท็บ 'ฐานข้อมูล_แผนก' และ 'ฐานข้อมูล_พนักงาน' (คงเลข 0 นำหน้า เช่น 001)",
    },
    {
      คอลัมน์: "external_name",
      บังคับกรอก: "บังคับเมื่อเป็น CUSTOMER / EXTERNAL_CUSTOMS / OTHER",
      ค่าที่รองรับในระบบ: "ระบุชื่อลูกค้า หน่วยงานศุลกากร หรือผู้เกี่ยวข้องภายนอก",
    },
    {
      คอลัมน์: "status",
      บังคับกรอก: "ไม่บังคับ (ค่าเริ่มต้น OPEN)",
      ค่าที่รองรับในระบบ:
        "OPEN (รอดำเนินการ) | IN_PROGRESS (กำลังแก้ไข) | RESOLVED (แก้ไขแล้ว) | CLOSED (ปิดงาน)",
    },
    {
      คอลัมน์: "cost_type / cost_amount / cost_currency",
      บังคับกรอก: "ไม่บังคับ",
      ค่าที่รองรับในระบบ:
        "ดูรหัส cost_type จริงในแท็บ 'ฐานข้อมูล_ค่าใช้จ่าย' | หากยังไม่ทราบยอดให้เว้น cost_amount ว่างไว้ (ระบบจะไม่นับเป็น 0)",
    },
  ];

  const wsData = XLSX.utils.json_to_sheet(sampleRows, {
    header: [...ERROR_REPORTS_EXCEL_TEMPLATE_HEADERS],
  });
  const wsGuide = XLSX.utils.json_to_sheet(guideRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsData, "ErrorReports");
  XLSX.utils.book_append_sheet(wb, wsGuide, "คู่มือ_ผู้รับผิดชอบและสถานะ");
  appendReferenceSheets(wb, refData, true);
  XLSX.writeFile(wb, "error-reports-template.xlsx");
}

export const PREVIEW_CHUNK_SIZE = 1000;
export const COMMIT_CHUNK_SIZE = 500;

export interface ChunkProgress {
  phase: "preview" | "commit";
  processed: number;
  total: number;
}

/**
 * Sends preview requests in chunks of 1,000 rows without raw 46-column blobs
 * so files with 20,000+ rows validate quickly without payload bloat.
 * Also detects cross-chunk duplicate jobCodes for EXPORT_JOBS.
 */
export async function runChunkedImportPreview(params: {
  mode: "EXPORT_JOBS" | "ERROR_REPORTS";
  source: "IMPORT_CSV" | "IMPORT_EXCEL";
  rows: Record<string, unknown>[];
  onProgress?: (progress: ChunkProgress) => void;
}): Promise<ImportPreviewResponse> {
  const { mode, source, rows, onProgress } = params;
  const total = rows.length;
  const allRows: ImportPreviewRowResult[] = [];
  const seenJobCodes = new Set<string>();

  onProgress?.({ phase: "preview", processed: 0, total });

  for (let start = 0; start < total; start += PREVIEW_CHUNK_SIZE) {
    const slice = rows.slice(start, start + PREVIEW_CHUNK_SIZE);
    // Omit heavy raw 46-column object during preview to keep payload lightweight
    const lightweightSlice = slice.map((r) => {
      const { raw: _raw, ...rest } = r;
      return rest;
    });

    const res = await apiClient.errorReporting.previewImport({
      mode,
      source,
      rows: lightweightSlice,
    });

    for (let i = 0; i < res.data.rows.length; i++) {
      const item = res.data.rows[i]!;
      const globalIndex = start + i + 1;
      let status = item.status;

      if (mode === "EXPORT_JOBS") {
        const rawCode = slice[i]?.jobCode;
        const normCode =
          typeof rawCode === "string" ? rawCode.trim().toUpperCase() : "";
        if (normCode) {
          if (
            (status === "READY" || status === "UPDATE") &&
            seenJobCodes.has(normCode)
          ) {
            status = "DUPLICATE";
          } else if (status === "READY" || status === "UPDATE") {
            seenJobCodes.add(normCode);
          }
        }
      }

      allRows.push({
        ...item,
        rowIndex: globalIndex,
        status,
      });
    }

    onProgress?.({
      phase: "preview",
      processed: Math.min(start + slice.length, total),
      total,
    });
  }

  return {
    mode,
    totalRows: allRows.length,
    readyCount: allRows.filter((r) => r.status === "READY").length,
    updateCount: allRows.filter((r) => r.status === "UPDATE").length,
    duplicateCount: allRows.filter((r) => r.status === "DUPLICATE").length,
    errorCount: allRows.filter((r) => r.status === "ERROR").length,
    rows: allRows,
  };
}

/**
 * Commits rows in chunks of 500 (preserving all 46 raw Excel columns per row)
 * so 20,000+ rows import smoothly with live progress updates.
 */
export async function runChunkedImportCommit(params: {
  mode: "EXPORT_JOBS" | "ERROR_REPORTS";
  source: "IMPORT_CSV" | "IMPORT_EXCEL";
  rows: Record<string, unknown>[];
  onProgress?: (progress: ChunkProgress) => void;
}): Promise<ImportCommitResponse> {
  const { mode, source, rows, onProgress } = params;
  const total = rows.length;
  let insertedCount = 0;
  let updatedCount = 0;
  let skippedDuplicateCount = 0;
  let skippedErrorCount = 0;
  let placeholderJobsCreated = 0;

  onProgress?.({ phase: "commit", processed: 0, total });

  for (let start = 0; start < total; start += COMMIT_CHUNK_SIZE) {
    const slice = rows.slice(start, start + COMMIT_CHUNK_SIZE);
    const res = await apiClient.errorReporting.commitImport({
      mode,
      source,
      rows: slice,
    });

    insertedCount += res.data.insertedCount;
    updatedCount += res.data.updatedCount;
    skippedDuplicateCount += res.data.skippedDuplicateCount;
    skippedErrorCount += res.data.skippedErrorCount;
    placeholderJobsCreated += res.data.placeholderJobsCreated;

    onProgress?.({
      phase: "commit",
      processed: Math.min(start + slice.length, total),
      total,
    });
  }

  return {
    mode,
    insertedCount,
    updatedCount,
    skippedDuplicateCount,
    skippedErrorCount,
    placeholderJobsCreated,
  };
}
