import {
  calculateAttendanceMetrics,
  enumerateDatesInRange,
  getWorkDateDayType,
  minutesToHoursDecimal,
  type AttendanceRecordItem,
} from "@employee-platform/shared";
import dayjs from "dayjs";
import * as XLSX from "xlsx";

const DAY_TYPE_TH: Record<string, string> = {
  WEEKDAY: "จ.-ศ. (เต็มวัน)",
  SATURDAY: "เสาร์ (ครึ่งวัน)",
  SUNDAY: "อาทิตย์ (วันหยุด)",
};

const DOW_TH = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

function formatDowTh(workDate: string): string {
  const [y, m, d] = workDate.split("-").map(Number);
  if (!y || !m || !d) return "";
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return DOW_TH[dow] ?? "";
}

/**
 * Exports filtered attendance records into an HR-ready 2-sheet Excel workbook (.xlsx):
 * - Sheet 1 (Daily_Log): Every daily check-in/out with late minutes, regular hours, and OT.
 * - Sheet 2 (Monthly_Summary): Per-employee totals for payroll processing.
 * Note: Never embeds private evidence photos or MinIO URLs in exported spreadsheets.
 */
export function exportAttendanceToExcel(params: {
  records: AttendanceRecordItem[];
  label?: string;
}): void {
  const sorted = [...params.records].sort((a, b) => {
    const codeA = a.employee.employeeCode ?? a.employee.name;
    const codeB = b.employee.employeeCode ?? b.employee.name;
    if (codeA !== codeB) return codeA.localeCompare(codeB);
    return a.workDate.localeCompare(b.workDate);
  });

  // Sheet 1: Daily Log
  const dailyRows = sorted.map((rec) => {
    const m = calculateAttendanceMetrics({
      workDate: rec.workDate,
      checkInAt: rec.checkInAt,
      checkOutAt: rec.checkOutAt,
      workScheduleMode: rec.employee.workScheduleMode,
      sessions: rec.sessions,
    });

    const effOt15 = rec.otReview ? rec.otReview.approvedOt15Minutes : m.ot15Minutes;
    const effHolBase = rec.otReview
      ? rec.otReview.approvedHolidayBaseMinutes
      : m.holidayBaseOtMinutes;
    const effHol3 = rec.otReview
      ? rec.otReview.approvedHolidayOt3Minutes
      : m.holidayOt3Minutes;
    const effTotalOt = effOt15 + effHolBase + effHol3;

    const gpsFlags: string[] = [];
    if (rec.checkInEvidence?.isSuspicious) {
      gpsFlags.push(
        `เข้างาน GPS ±${Math.round(rec.checkInEvidence.accuracyMeters)}ม.`
      );
    }
    if (rec.checkOutEvidence?.isSuspicious) {
      gpsFlags.push(
        `ออกงาน GPS ±${Math.round(rec.checkOutEvidence.accuracyMeters)}ม.`
      );
    }

    return {
      วันที่: rec.workDate,
      วัน: formatDowTh(rec.workDate),
      ประเภทวัน: DAY_TYPE_TH[m.dayType] ?? m.dayType,
      โหมดเวลา: rec.employee.workScheduleMode === "FLEXIBLE" ? "ยืดหยุ่น/หลายรอบ" : "ปกติ",
      รหัสพนักงาน: rec.employee.employeeCode ?? "-",
      "ชื่อ-นามสกุล": rec.employee.name,
      แผนก: rec.employee.departmentName ?? "-",
      จำนวนรอบ: rec.sessions && rec.sessions.length > 0 ? rec.sessions.length : 1,
      เวลาเข้างาน: rec.checkInAt ? dayjs(rec.checkInAt).format("HH:mm:ss") : "-",
      สาขาเข้างาน: rec.checkInSite?.nameTh ?? "-",
      เวลาออกงาน: rec.checkOutAt
        ? dayjs(rec.checkOutAt).format("HH:mm:ss")
        : "-",
      สาขาออกงาน: rec.checkOutSite?.nameTh ?? "-",
      "มาสาย (นาที)": m.lateMinutes,
      "กลับก่อน (นาที)": m.earlyLeaveMinutes,
      "ชั่วโมงปกติ (ชม.)": minutesToHoursDecimal(m.regularMinutes),
      "OT 1.5x (ชม.)": minutesToHoursDecimal(effOt15),
      "OT วันหยุดฐาน (ชม.)": minutesToHoursDecimal(effHolBase),
      "OT วันหยุด 3.0x (ชม.)": minutesToHoursDecimal(effHol3),
      "โอทีรวม (ชม.)": minutesToHoursDecimal(effTotalOt),
      สถานะตรวจ_OT:
        rec.otReview?.status === "VERIFIED"
          ? "ยืนยันแล้ว"
          : rec.otReview?.status === "ADJUSTED"
            ? "HR ปรับแก้แล้ว"
            : "คำนวณอัตโนมัติ",
      สถานะ: rec.status === "COMPLETED" ? "ครบถ้วน" : "ยังไม่ออกงาน",
      หมายเหตุ_GPS: gpsFlags.length > 0 ? gpsFlags.join(", ") : "ปกติ",
    };
  });

  // Sheet 2: Per-Employee Summary
  interface EmpAgg {
    employeeCode: string;
    name: string;
    department: string;
    totalDays: number;
    completedDays: number;
    missingCheckoutDays: number;
    lateCount: number;
    totalLateMinutes: number;
    totalEarlyLeaveMinutes: number;
    totalRegularMinutes: number;
    totalOtMinutes: number;
    nongKhaiDays: number;
    nakhonPhanomDays: number;
    laemChabangDays: number;
  }

  const aggMap = new Map<string, EmpAgg>();
  for (const rec of sorted) {
    const m = calculateAttendanceMetrics({
      workDate: rec.workDate,
      checkInAt: rec.checkInAt,
      checkOutAt: rec.checkOutAt,
    });

    const cur = aggMap.get(rec.userId) ?? {
      employeeCode: rec.employee.employeeCode ?? "-",
      name: rec.employee.name,
      department: rec.employee.departmentName ?? "-",
      totalDays: 0,
      completedDays: 0,
      missingCheckoutDays: 0,
      lateCount: 0,
      totalLateMinutes: 0,
      totalEarlyLeaveMinutes: 0,
      totalRegularMinutes: 0,
      totalOtMinutes: 0,
      nongKhaiDays: 0,
      nakhonPhanomDays: 0,
      laemChabangDays: 0,
    };

    cur.totalDays += 1;
    if (rec.status === "COMPLETED") {
      cur.completedDays += 1;
    } else {
      cur.missingCheckoutDays += 1;
    }
    if (m.lateMinutes > 0) {
      cur.lateCount += 1;
      cur.totalLateMinutes += m.lateMinutes;
    }
    cur.totalEarlyLeaveMinutes += m.earlyLeaveMinutes;
    cur.totalRegularMinutes += m.regularMinutes;
    cur.totalOtMinutes += m.otMinutes;

    const siteCode = rec.checkInSite?.code ?? rec.checkOutSite?.code;
    if (siteCode === "NONG_KHAI") cur.nongKhaiDays += 1;
    if (siteCode === "NAKHON_PHANOM") cur.nakhonPhanomDays += 1;
    if (siteCode === "LAEM_CHABANG") cur.laemChabangDays += 1;

    aggMap.set(rec.userId, cur);
  }

  const summaryRows = Array.from(aggMap.values()).map((s) => ({
    รหัสพนักงาน: s.employeeCode,
    "ชื่อ-นามสกุล": s.name,
    แผนก: s.department,
    "วันมาทำงานรวม (วัน)": s.totalDays,
    "ลงเวลาครบ (วัน)": s.completedDays,
    "ลืมลงเวลาออก (วัน)": s.missingCheckoutDays,
    "มาสาย (ครั้ง)": s.lateCount,
    "มาสายรวม (นาที)": s.totalLateMinutes,
    "กลับก่อนรวม (นาที)": s.totalEarlyLeaveMinutes,
    "ชั่วโมงปกติรวม (ชม.)": minutesToHoursDecimal(s.totalRegularMinutes),
    "โอทีรวม (นาที)": s.totalOtMinutes,
    "โอทีรวม (ชม.)": minutesToHoursDecimal(s.totalOtMinutes),
    "สาขาหนองคาย (วัน)": s.nongKhaiDays,
    "สาขานครพนม (วัน)": s.nakhonPhanomDays,
    "สาขาแหลมฉบัง (วัน)": s.laemChabangDays,
  }));

  const wb = XLSX.utils.book_new();
  const wsDaily = XLSX.utils.json_to_sheet(dailyRows);
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);

  wsDaily["!cols"] = [
    { wch: 12 },
    { wch: 6 },
    { wch: 16 },
    { wch: 14 },
    { wch: 24 },
    { wch: 18 },
    { wch: 11 },
    { wch: 16 },
    { wch: 11 },
    { wch: 16 },
    { wch: 13 },
    { wch: 14 },
    { wch: 16 },
    { wch: 12 },
    { wch: 12 },
    { wch: 14 },
    { wch: 24 },
  ];

  wsSummary["!cols"] = [
    { wch: 14 },
    { wch: 24 },
    { wch: 18 },
    { wch: 16 },
    { wch: 15 },
    { wch: 16 },
    { wch: 13 },
    { wch: 15 },
    { wch: 16 },
    { wch: 18 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
  ];

  XLSX.utils.book_append_sheet(wb, wsDaily, "Daily_Log");
  XLSX.utils.book_append_sheet(wb, wsSummary, "Monthly_Summary");

  const suffix = params.label || dayjs().format("YYYY-MM-DD");
  XLSX.writeFile(wb, `attendance-hr-${suffix}.xlsx`);
}

/**
 * Exports a single employee's full HR payroll cycle (26th -> 25th) timesheet to Excel,
 * listing every calendar day in the cycle plus a summary sheet.
 */
export function exportIndividualAttendanceToExcel(params: {
  employeeName: string;
  employeeCode?: string | null;
  username?: string | null;
  from: string;
  to: string;
  records: AttendanceRecordItem[];
}): void {
  const byDate = new Map(params.records.map((r) => [r.workDate, r]));
  const allDates = enumerateDatesInRange(params.from, params.to);

  let totalWorkDays = 0;
  let completedDays = 0;
  let lateCount = 0;
  let totalLateMinutes = 0;
  let totalEarlyLeaveMinutes = 0;
  let totalRegularMinutes = 0;
  let totalOtMinutes = 0;

  const rows = allDates.map((workDate) => {
    const rec = byDate.get(workDate);
    const dayType = getWorkDateDayType(workDate);

    if (!rec) {
      return {
        วันที่: workDate,
        วัน: formatDowTh(workDate),
        ประเภทวัน: DAY_TYPE_TH[dayType] ?? dayType,
        เวลาเข้างาน: "-",
        สาขาเข้างาน: "-",
        เวลาออกงาน: "-",
        สาขาออกงาน: "-",
        "มาสาย (นาที)": 0,
        "กลับก่อน (นาที)": 0,
        "ชั่วโมงปกติ (ชม.)": 0,
        "โอที (นาที)": 0,
        "โอที (ชม.)": 0,
        สถานะ: dayType === "SUNDAY" ? "วันหยุดประจำสัปดาห์" : "ไม่มีบันทึก",
      };
    }

    const m = calculateAttendanceMetrics({
      workDate: rec.workDate,
      checkInAt: rec.checkInAt,
      checkOutAt: rec.checkOutAt,
    });

    totalWorkDays += 1;
    if (rec.status === "COMPLETED") completedDays += 1;
    if (m.lateMinutes > 0) {
      lateCount += 1;
      totalLateMinutes += m.lateMinutes;
    }
    totalEarlyLeaveMinutes += m.earlyLeaveMinutes;
    totalRegularMinutes += m.regularMinutes;
    totalOtMinutes += m.otMinutes;

    return {
      วันที่: workDate,
      วัน: formatDowTh(workDate),
      ประเภทวัน: DAY_TYPE_TH[m.dayType] ?? m.dayType,
      เวลาเข้างาน: rec.checkInAt ? dayjs(rec.checkInAt).format("HH:mm:ss") : "-",
      สาขาเข้างาน: rec.checkInSite?.nameTh ?? "-",
      เวลาออกงาน: rec.checkOutAt
        ? dayjs(rec.checkOutAt).format("HH:mm:ss")
        : "-",
      สาขาออกงาน: rec.checkOutSite?.nameTh ?? "-",
      "มาสาย (นาที)": m.lateMinutes,
      "กลับก่อน (นาที)": m.earlyLeaveMinutes,
      "ชั่วโมงปกติ (ชม.)": minutesToHoursDecimal(m.regularMinutes),
      "โอที (นาที)": m.otMinutes,
      "โอที (ชม.)": minutesToHoursDecimal(m.otMinutes),
      สถานะ: rec.status === "COMPLETED" ? "ครบถ้วน" : "ยังไม่ออกงาน",
    };
  });

  rows.push({
    วันที่: "รวมทั้งรอบ",
    วัน: "",
    ประเภทวัน: `${params.from} ถึง ${params.to}`,
    เวลาเข้างาน: `มาทำงาน ${totalWorkDays} วัน`,
    สาขาเข้างาน: `ครบ ${completedDays} วัน`,
    เวลาออกงาน: "",
    สาขาออกงาน: `สาย ${lateCount} ครั้ง`,
    "มาสาย (นาที)": totalLateMinutes,
    "กลับก่อน (นาที)": totalEarlyLeaveMinutes,
    "ชั่วโมงปกติ (ชม.)": minutesToHoursDecimal(totalRegularMinutes),
    "โอที (นาที)": totalOtMinutes,
    "โอที (ชม.)": minutesToHoursDecimal(totalOtMinutes),
    สถานะ: "",
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = [
    { wch: 13 },
    { wch: 6 },
    { wch: 24 },
    { wch: 14 },
    { wch: 16 },
    { wch: 12 },
    { wch: 16 },
    { wch: 13 },
    { wch: 14 },
    { wch: 16 },
    { wch: 12 },
    { wch: 12 },
    { wch: 20 },
  ];

  XLSX.utils.book_append_sheet(wb, ws, "Individual_Timesheet");
  const safeName = (params.employeeCode || params.username || "employee").replace(
    /[^a-zA-Z0-9_-]/g,
    "_"
  );
  XLSX.writeFile(wb, `attendance-${safeName}-${params.from}_to_${params.to}.xlsx`);
}
