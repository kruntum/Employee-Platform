import type {
  ErrorReportStatus,
  ExportJobCompleteness,
  ResponsiblePartyType,
} from "@employee-platform/shared";
import type { AppLanguage } from "../../i18n";

export const RESPONSIBLE_PARTY_META: Record<
  ResponsiblePartyType,
  {
    labelTh: string;
    labelEn: string;
    shortTh: string;
    shortEn: string;
    color: string;
    isInternal: boolean;
  }
> = {
  COMPANY_CUSTOMS: {
    labelTh: "แผนกศุลกากรบริษัท",
    labelEn: "Company Customs Dept",
    shortTh: "ศุลกากรบริษัท",
    shortEn: "Company Customs",
    color: "blue",
    isInternal: true,
  },
  OTHER_DEPARTMENT: {
    labelTh: "แผนกอื่นภายในบริษัท",
    labelEn: "Other Internal Dept",
    shortTh: "แผนกอื่น",
    shortEn: "Other Dept",
    color: "geekblue",
    isInternal: true,
  },
  CUSTOMER: {
    labelTh: "ลูกค้า",
    labelEn: "Customer",
    shortTh: "ลูกค้า",
    shortEn: "Customer",
    color: "orange",
    isInternal: false,
  },
  EXTERNAL_CUSTOMS: {
    labelTh: "หน่วยงานศุลกากรภายนอก",
    labelEn: "External Customs Authority",
    shortTh: "ศุลกากรภายนอก",
    shortEn: "External Customs",
    color: "purple",
    isInternal: false,
  },
  OTHER: {
    labelTh: "อื่น ๆ / ภายนอก",
    labelEn: "Other External",
    shortTh: "อื่น ๆ",
    shortEn: "Other",
    color: "default",
    isInternal: false,
  },
};

export function getResponsiblePartyOptions(lang: AppLanguage) {
  return (Object.keys(RESPONSIBLE_PARTY_META) as ResponsiblePartyType[]).map(
    (value) => ({
      value,
      label:
        lang === "th"
          ? RESPONSIBLE_PARTY_META[value].labelTh
          : RESPONSIBLE_PARTY_META[value].labelEn,
    })
  );
}

export const ERROR_STATUS_META: Record<
  ErrorReportStatus,
  { labelTh: string; labelEn: string; color: string }
> = {
  OPEN: { labelTh: "รอดำเนินการ", labelEn: "Open", color: "red" },
  IN_PROGRESS: { labelTh: "กำลังแก้ไข", labelEn: "In Progress", color: "gold" },
  RESOLVED: { labelTh: "แก้ไขแล้ว", labelEn: "Resolved", color: "blue" },
  CLOSED: { labelTh: "ปิดงาน", labelEn: "Closed", color: "green" },
};

export function getErrorStatusOptions(lang: AppLanguage) {
  return (Object.keys(ERROR_STATUS_META) as ErrorReportStatus[]).map(
    (value) => ({
      value,
      label:
        lang === "th"
          ? ERROR_STATUS_META[value].labelTh
          : ERROR_STATUS_META[value].labelEn,
    })
  );
}

export const COMPLETENESS_META: Record<
  ExportJobCompleteness,
  { labelTh: string; labelEn: string; color: string }
> = {
  COMPLETE: { labelTh: "ข้อมูลครบถ้วน", labelEn: "Complete", color: "green" },
  PARTIAL_LEGACY: {
    labelTh: "ข้อมูลบางส่วน (ประวัติเดิม)",
    labelEn: "Partial (Legacy)",
    color: "gold",
  },
  ERROR_ONLY_PLACEHOLDER: {
    labelTh: "สร้างชั่วคราวจากไฟล์ Error",
    labelEn: "Error-Only Placeholder",
    color: "volcano",
  },
};

export function getCompletenessOptions(lang: AppLanguage) {
  return (Object.keys(COMPLETENESS_META) as ExportJobCompleteness[]).map(
    (value) => ({
      value,
      label:
        lang === "th"
          ? COMPLETENESS_META[value].labelTh
          : COMPLETENESS_META[value].labelEn,
    })
  );
}

export const CURRENCY_OPTIONS = [
  { value: "THB", label: "THB" },
  { value: "USD", label: "USD" },
  { value: "EUR", label: "EUR" },
  { value: "CNY", label: "CNY" },
  { value: "JPY", label: "JPY" },
  { value: "SGD", label: "SGD" },
];

export function formatMoney(amount: number, currency: string): string {
  return `${amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

export function formatEmployeeLabel(
  emp: {
    employeeCode: string;
    firstName: string;
    lastName: string;
    nickname: string | null;
  } | null
): string {
  if (!emp) return "—";
  const nick = emp.nickname ? ` (${emp.nickname})` : "";
  return `${emp.employeeCode} · ${emp.firstName} ${emp.lastName}${nick}`;
}
