import type {
  AdminAccountItem,
  EmployeeMemberItem,
} from "@employee-platform/shared";
import dayjs from "dayjs";
import * as XLSX from "xlsx";

const EMP_STATUS_TH: Record<string, string> = {
  ACTIVE: "ปฏิบัติงาน",
  PROBATION: "ทดลองงาน",
  ON_LEAVE: "ลาพัก",
  RESIGNED: "ลาออก",
  TERMINATED: "เลิกจ้าง",
};

/**
 * Exports employee directory records to Excel (.xlsx).
 * Preserves employeeCode as text (keeping leading zeros intact).
 */
export function exportEmployeesToExcel(members: EmployeeMemberItem[]): void {
  const rows = members.map((m) => ({
    รหัสพนักงาน: String(m.employeeCode ?? ""),
    ชื่อ: m.firstName,
    นามสกุล: m.lastName,
    ชื่อเล่น: m.nickname ?? "-",
    "ชื่อผู้ใช้ (Username)": m.displayUsername ?? m.username ?? "-",
    อีเมล: m.email,
    เบอร์โทร: m.phone ?? "-",
    แผนก: m.department.name,
    ตำแหน่ง: m.position.name,
    สถานะการทำงาน: EMP_STATUS_TH[m.employmentStatus] ?? m.employmentStatus,
    สถานะบัญชีเข้าสู่ระบบ: m.isActive ? "ใช้งานอยู่" : "ปิดใช้งาน",
    วันที่เริ่มงาน: m.hireDate ?? "-",
    วันที่ลาออก: m.resignedAt ?? "-",
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = [
    { wch: 14 },
    { wch: 18 },
    { wch: 18 },
    { wch: 12 },
    { wch: 16 },
    { wch: 24 },
    { wch: 15 },
    { wch: 18 },
    { wch: 18 },
    { wch: 14 },
    { wch: 18 },
    { wch: 13 },
    { wch: 13 },
  ];

  XLSX.utils.book_append_sheet(wb, ws, "Employees");
  XLSX.writeFile(wb, `employees-${dayjs().format("YYYY-MM-DD")}.xlsx`);
}

/**
 * Exports login account list to Excel (.xlsx) — never includes passwords or tokens.
 */
export function exportAccountsToExcel(accounts: AdminAccountItem[]): void {
  const rows = accounts.map((a) => ({
    "ชื่อผู้ใช้ (Username)": a.displayUsername ?? a.username ?? "-",
    "ชื่อ-นามสกุล": a.name,
    อีเมล: a.email,
    "บทบาท (Roles)": a.roles.map((r) => r.code).join(", ") || "-",
    สถานะ: a.isActive ? "ใช้งานอยู่" : "ปิดใช้งาน",
    วันที่สร้าง: dayjs(a.createdAt).format("YYYY-MM-DD HH:mm"),
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = [
    { wch: 18 },
    { wch: 26 },
    { wch: 26 },
    { wch: 20 },
    { wch: 14 },
    { wch: 18 },
  ];

  XLSX.utils.book_append_sheet(wb, ws, "Accounts");
  XLSX.writeFile(wb, `employee-accounts-${dayjs().format("YYYY-MM-DD")}.xlsx`);
}
