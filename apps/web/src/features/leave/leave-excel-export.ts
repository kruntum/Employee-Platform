import {
  minutesToHoursDecimal,
  type LeaveReportSummaryData,
  type PayrollMasterRow,
} from "@employee-platform/shared";
import dayjs from "dayjs";
import * as XLSX from "xlsx";

/**
 * Exports a 3-sheet Professional HR Leave Report (.xlsx):
 * - Sheet 1 (Payroll_Summary): Per-employee Paid vs Unpaid leave & Pending warnings
 * - Sheet 2 (Leave_Transactions): Detailed prorated leave log with approver & attachment count
 * - Sheet 3 (Annual_Balances): Annual entitled/pending/used/remaining leave quotas
 */
export function exportLeaveReportToExcel(summary: LeaveReportSummaryData): void {
  const payrollRows = summary.employees.map((e) => ({
    รหัสพนักงาน: e.employeeCode ?? "-",
    "ชื่อ-นามสกุล": e.name,
    แผนก: e.departmentName ?? "-",
    "ลาป่วย (วัน)": e.sickDays,
    "ลากิจ (วัน)": e.personalDays,
    "ลาพักร้อน (วัน)": e.annualDays,
    "ลาอื่นได้ค่าจ้าง (วัน)": e.otherPaidDays,
    "รวมลาได้ค่าจ้าง (วัน)": e.paidLeaveDays,
    "ลาไม่รับค่าจ้าง/หักเงิน (วัน)": e.unpaidLeaveDays,
    "ลาไม่รับค่าจ้าง (ชม.)": minutesToHoursDecimal(e.unpaidLeaveMinutes),
    "รวมวันลาอนุมัติ (วัน)": e.totalApprovedDays,
    "ใบลารออนุมัติค้าง (ใบ)": e.pendingCount,
    "วันลารออนุมัติค้าง (วัน)": e.pendingDays,
  }));

  const txRows = summary.transactions.map((tx) => ({
    รหัสพนักงาน: tx.employeeCode ?? "-",
    "ชื่อ-นามสกุล": tx.employeeName,
    แผนก: tx.departmentName ?? "-",
    ประเภทการลา: tx.leaveTypeNameTh,
    การจ่ายค่าจ้าง: tx.isPaid ? "ได้ค่าจ้าง (Paid)" : "ไม่รับค่าจ้าง (Unpaid)",
    รูปแบบ: tx.durationType,
    วันเริ่มลา: tx.startDate,
    วันสิ้นสุด: tx.endDate,
    "วันลาในรอบนี้ (วัน)": tx.proratedDays,
    "วันลาในรอบนี้ (ชม.)": minutesToHoursDecimal(tx.proratedMinutes),
    ตัดรอบคร่อมเดือน: tx.isProrated ? "ใช่ (Prorated)" : "ไม่",
    สถานะ: tx.status,
    เหตุผล: tx.reason,
    ผู้รับงานแทน: tx.handoverName ?? "-",
    ผู้อนุมัติ: tx.decidedByName ?? "-",
    วันที่อนุมัติ: tx.decidedAt ? dayjs(tx.decidedAt).format("YYYY-MM-DD HH:mm") : "-",
    เอกสารแนบ: tx.attachmentCount > 0 ? `มี (${tx.attachmentCount} ไฟล์)` : "ไม่มี",
  }));

  const balRows = summary.balances.map((b) => ({
    ปี: b.year,
    รหัสพนักงาน: b.employee.employeeCode ?? "-",
    "ชื่อ-นามสกุล": b.employee.name,
    แผนก: b.employee.departmentName ?? "-",
    ประเภทการลา: b.leaveType.nameTh,
    "สิทธิ์ตั้งต้น (วัน)": b.entitledDays,
    "รออนุมัติ (วัน)": b.pendingDays,
    "ใช้ไปแล้ว (วัน)": b.usedDays,
    "คงเหลือ (วัน)": b.remainingDays,
  }));

  const wb = XLSX.utils.book_new();
  const wsPayroll = XLSX.utils.json_to_sheet(payrollRows);
  const wsTx = XLSX.utils.json_to_sheet(txRows);
  const wsBal = XLSX.utils.json_to_sheet(balRows);

  wsPayroll["!cols"] = [
    { wch: 14 }, { wch: 24 }, { wch: 18 }, { wch: 13 }, { wch: 13 },
    { wch: 15 }, { wch: 18 }, { wch: 18 }, { wch: 22 }, { wch: 18 },
    { wch: 18 }, { wch: 18 }, { wch: 18 },
  ];
  wsTx["!cols"] = [
    { wch: 14 }, { wch: 24 }, { wch: 18 }, { wch: 18 }, { wch: 20 },
    { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 16 }, { wch: 16 },
    { wch: 16 }, { wch: 12 }, { wch: 28 }, { wch: 20 }, { wch: 20 },
    { wch: 18 }, { wch: 14 },
  ];
  wsBal["!cols"] = [
    { wch: 8 }, { wch: 14 }, { wch: 24 }, { wch: 18 }, { wch: 18 },
    { wch: 15 }, { wch: 14 }, { wch: 14 }, { wch: 14 },
  ];

  XLSX.utils.book_append_sheet(wb, wsPayroll, "Payroll_Summary");
  XLSX.utils.book_append_sheet(wb, wsTx, "Leave_Transactions");
  XLSX.utils.book_append_sheet(wb, wsBal, "Annual_Balances");

  XLSX.writeFile(
    wb,
    `leave-report-${summary.period.from}_to_${summary.period.to}.xlsx`
  );
}

/**
 * Exports a Combined Payroll Master Excel combining Attendance (late/regular/OT/sites)
 * and Leave (Paid vs Unpaid + Pending warnings) for a single 26-25 HR payroll cycle.
 */
export function exportPayrollMasterToExcel(params: {
  rows: PayrollMasterRow[];
  from: string;
  to: string;
}): void {
  const sheetRows = params.rows.map((r) => ({
    รหัสพนักงาน: r.employeeCode ?? "-",
    "ชื่อ-นามสกุล": r.name,
    แผนก: r.departmentName ?? "-",
    "วันมาทำงาน (วัน)": r.workedDays,
    "ลงเวลาครบ (วัน)": r.completedDays,
    "ลืมสแกนออก (วัน)": r.missingCheckoutDays,
    "มาสาย (ครั้ง)": r.lateCount,
    "มาสายรวม (นาที)": r.totalLateMinutes,
    "กลับก่อนรวม (นาที)": r.totalEarlyLeaveMinutes,
    "ชั่วโมงปกติรวม (ชม.)": r.regularHours,
    "โอทีรวม (นาที)": r.otMinutes,
    "โอทีรวม (ชม.)": r.otHours,
    "ลาป่วย (วัน)": r.sickDays,
    "ลากิจ (วัน)": r.personalDays,
    "ลาพักร้อน (วัน)": r.annualDays,
    "รวมลาได้ค่าจ้าง (วัน)": r.paidLeaveDays,
    "ลาไม่รับค่าจ้าง/หักเงิน (วัน)": r.unpaidLeaveDays,
    "ลาไม่รับค่าจ้าง (ชม.)": minutesToHoursDecimal(r.unpaidLeaveMinutes),
    "ใบลารออนุมัติค้าง (ใบ)": r.pendingLeaveCount,
    "หนองคาย (วัน)": r.nongKhaiDays,
    "นครพนม (วัน)": r.nakhonPhanomDays,
    "แหลมฉบัง (วัน)": r.laemChabangDays,
    "สาขาอื่น (วัน)": r.otherSiteDays,
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sheetRows);
  ws["!cols"] = Array.from({ length: 23 }, (_, i) => ({
    wch: i === 1 ? 24 : i === 2 ? 18 : 16,
  }));

  XLSX.utils.book_append_sheet(wb, ws, "Payroll_Master");
  XLSX.writeFile(wb, `payroll-master-${params.from}_to_${params.to}.xlsx`);
}
