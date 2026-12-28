import type { AppLanguage } from "./index";

const MODULE_LABELS: Record<string, { th: string; en: string }> = {
  member: { th: "พนักงาน (Members)", en: "Members / Employees" },
  department: { th: "แผนก / ทีม (Departments)", en: "Departments" },
  position: { th: "ตำแหน่งงาน (Positions)", en: "Positions" },
  rbac: { th: "บทบาทและสิทธิ์ (RBAC)", en: "Roles & Permissions" },
  error_record: {
    th: "บันทึกความผิดพลาด (Error Reports)",
    en: "Error Reports & Costs",
  },
  evaluation: { th: "การประเมินผล (Evaluation)", en: "Employee Evaluation" },
  attendance: { th: "การลงเวลา (Attendance)", en: "Attendance" },
  leave: { th: "การลางาน (Leave Management)", en: "Leave Management" },
  field_tracker: {
    th: "การออกนอกพื้นที่ (Field Tracker)",
    en: "Field Tracker (Off-site Work)",
  },
  system: { th: "ระบบและความปลอดภัย (System)", en: "System & Audit" },
};

const ROLE_LABELS: Record<
  string,
  { nameTh: string; descTh: string; nameEn: string; descEn: string }
> = {
  SUPER_ADMIN: {
    nameTh: "ผู้ดูแลระบบสูงสุด (Super Admin)",
    descTh: "มีสิทธิ์เต็มทุกโมดูลและตั้งค่าระบบทั้งหมดโดยไม่มีข้อจำกัด",
    nameEn: "Super Administrator",
    descEn: "Full unrestricted access to all modules and system settings",
  },
  ADMIN: {
    nameTh: "ผู้ดูแลระบบ (Admin)",
    descTh: "จัดการบัญชีผู้ใช้ พนักงาน แผนก ตำแหน่ง บทบาท สิทธิ์ และดูประวัติการใช้งานระบบ",
    nameEn: "Administrator",
    descEn: "Manage employees, departments, positions, roles, and audit logs",
  },
  HR: {
    nameTh: "ฝ่ายบุคคล (HR)",
    descTh:
      "จัดการข้อมูลพนักงาน ลงเวลาและ OT ทุกคน อนุมัติใบลา จัดสรรโควตา ตั้งค่าวันหยุด และดูแผนที่ออกนอกพื้นที่ทุกแผนก",
    nameEn: "Human Resources",
    descEn:
      "Manage company-wide employees, attendance, leave quotas/policies, payroll exports, and field tracker",
  },
  MANAGER: {
    nameTh: "หัวหน้าแผนก / ผู้จัดการฝ่าย (Manager)",
    descTh:
      "อนุมัติใบลาและดูแผนที่ออกนอกพื้นที่เฉพาะพนักงานในแผนกของตนเอง รวมถึงจัดการงานส่งออกและบันทึกความผิดพลาด",
    nameEn: "Manager",
    descEn:
      "Department head: approve department leave, monitor department field routes, and manage operational error/export records",
  },
  STAFF: {
    nameTh: "พนักงานทั่วไป (Staff)",
    descTh: "ใช้งานข้อมูลของตนเองเท่านั้น: ลงเวลาเข้า-ออก ออกนอกพื้นที่ ยื่นใบลา และขอแก้ไขเวลา",
    nameEn: "Staff",
    descEn: "Standard employee self-service access (own attendance, field work, and leave)",
  },
};

const SCOPE_LABELS: Record<string, { th: string; en: string }> = {
  own: { th: "เฉพาะตนเอง", en: "Own" },
  department: { th: "แผนก", en: "Department" },
  all: { th: "ทั้งหมด", en: "All" },
};

const PERMISSION_LABELS: Record<
  string,
  { nameTh: string; descTh: string; nameEn: string; descEn: string }
> = {
  "member.view": {
    nameTh: "ดูข้อมูลพนักงาน",
    descTh: "ดูรายชื่อและข้อมูลโปรไฟล์พนักงาน",
    nameEn: "View Members",
    descEn: "View employee directory and employee profiles",
  },
  "member.create": {
    nameTh: "เพิ่มพนักงานใหม่",
    descTh: "สร้างบัญชีผู้ใช้และข้อมูลพนักงานใหม่",
    nameEn: "Create Members",
    descEn: "Provision new employee accounts and profiles",
  },
  "member.update": {
    nameTh: "แก้ไขข้อมูลพนักงาน",
    descTh: "แก้ไขข้อมูลส่วนตัวและสถานะบัญชีผู้ใช้",
    nameEn: "Update Members",
    descEn: "Edit employee profile details and account status",
  },
  "member.delete": {
    nameTh: "บันทึกพ้นสภาพ / ปิดบัญชีพนักงาน",
    descTh: "บันทึกการลาออก/เลิกจ้างและปิดการเข้าสู่ระบบโดยไม่ลบประวัติ",
    nameEn: "Deactivate Members",
    descEn: "Offboard or deactivate employee accounts without erasing history",
  },
  "department.view": {
    nameTh: "ดูแผนก / ทีม",
    descTh: "ดูรายชื่อแผนกและทีมในบริษัท",
    nameEn: "View Departments",
    descEn: "View company departments",
  },
  "department.manage": {
    nameTh: "จัดการแผนก / ทีม",
    descTh: "สร้าง แก้ไข และปิดใช้งานแผนก",
    nameEn: "Manage Departments",
    descEn: "Create, update, and archive departments",
  },
  "position.view": {
    nameTh: "ดูตำแหน่งงาน",
    descTh: "ดูรายชื่อตำแหน่งงานในบริษัท",
    nameEn: "View Positions",
    descEn: "View job positions",
  },
  "position.manage": {
    nameTh: "จัดการตำแหน่งงาน",
    descTh: "สร้าง แก้ไข และปิดใช้งานตำแหน่งงาน",
    nameEn: "Manage Positions",
    descEn: "Create, update, and archive job positions",
  },
  "role.view": {
    nameTh: "ดูบทบาท (Roles)",
    descTh: "ดูรายการบทบาทและสิทธิ์ที่ได้รับ",
    nameEn: "View Roles",
    descEn: "View roles and assigned permissions",
  },
  "role.manage": {
    nameTh: "จัดการบทบาทและสิทธิ์",
    descTh: "สร้าง แก้ไข และกำหนดสิทธิ์ให้บทบาทหรือผู้ใช้",
    nameEn: "Manage Roles",
    descEn: "Create, update, and assign roles and permissions",
  },
  "permission.view": {
    nameTh: "ดูทะเบียนสิทธิ์ (Permissions)",
    descTh: "ดูรายการสิทธิ์มาตรฐานทั้งหมดของระบบ",
    nameEn: "View Permissions",
    descEn: "View system permission registry",
  },
  "error_record.view": {
    nameTh: "ดูบันทึกความผิดพลาดและงานส่งออก",
    descTh: "ดูรายการความผิดพลาดและทะเบียนงานส่งออก",
    nameEn: "View Error Reports & Export Jobs",
    descEn: "View export jobs and export error reports",
  },
  "error_record.create": {
    nameTh: "บันทึกความผิดพลาดและงานส่งออก",
    descTh: "เพิ่มรายการงานส่งออกและบันทึกความผิดพลาดใหม่",
    nameEn: "Create Error Reports & Export Jobs",
    descEn: "Create export jobs and log export error reports",
  },
  "error_record.manage": {
    nameTh: "จัดการบันทึกความผิดพลาดและตัวเลือก",
    descTh: "แก้ไข/ลบ/ปิดงานความผิดพลาด จัดการงานส่งออก และตั้งค่าประเภทเอกสาร/ค่าใช้จ่าย",
    nameEn: "Manage Error Reports & Options",
    descEn:
      "Update/close error reports, manage export jobs, and maintain document/cost options",
  },
  "error_record.import": {
    nameTh: "นำเข้าบันทึกความผิดพลาด (CSV / Excel)",
    descTh: "นำเข้าประวัติรายการความผิดพลาดและค่าใช้จ่ายจากไฟล์ CSV/Excel",
    nameEn: "Import Error Reports (CSV / Excel)",
    descEn: "Import historical error reports and costs from CSV/Excel",
  },
  "export_job.manage": {
    nameTh: "จัดการและแก้ไขทะเบียนงานส่งออก",
    descTh: "เพิ่มและแก้ไขข้อมูลในทะเบียนงานส่งออก (เฉพาะระดับ Manager ขึ้นไป)",
    nameEn: "Manage Export Jobs",
    descEn: "Create and edit export jobs register records (Manager+)",
  },
  "export_job.import": {
    nameTh: "นำเข้าทะเบียนงานส่งออก (Excel / CSV)",
    descTh: "นำเข้าและอัปเดตทะเบียนงานส่งออก (Export Jobs) จากไฟล์ Excel/CSV",
    nameEn: "Import Export Jobs (Excel / CSV)",
    descEn: "Import and update the export jobs register from Excel/CSV files",
  },
  "error_record.cost_view": {
    nameTh: "ดูวิเคราะห์ความผิดพลาดและค่าใช้จ่าย",
    descTh: "ดูรายงานอัตราความผิดพลาดและสรุปค่าใช้จ่ายแยกสกุลเงิน",
    nameEn: "View Error Cost Analytics",
    descEn: "View error rate analytics and financial error cost summaries",
  },
  "evaluation.view": {
    nameTh: "ดูผลประเมินพนักงาน",
    descTh: "ดูข้อมูลการประเมินผลงานพนักงาน",
    nameEn: "View Evaluations",
    descEn: "View employee performance evaluations",
  },
  "evaluation.create": {
    nameTh: "สร้างแบบประเมินพนักงาน",
    descTh: "บันทึกแบบประเมินผลงานพนักงาน",
    nameEn: "Create Evaluations",
    descEn: "Create employee performance evaluations",
  },
  "evaluation.approve": {
    nameTh: "อนุมัติผลประเมิน",
    descTh: "อนุมัติผลการประเมินผลงานที่ส่งเข้ามา",
    nameEn: "Approve Evaluations",
    descEn: "Approve submitted employee evaluations",
  },
  "attendance.view": {
    nameTh: "ดูประวัติลงเวลา",
    descTh: "ดูบันทึกเวลาเข้า-ออกงาน",
    nameEn: "View Attendance",
    descEn: "View attendance check-in/check-out records",
  },
  "attendance.checkin": {
    nameTh: "ลงเวลาเข้างาน",
    descTh: "บันทึกเวลาเข้างาน",
    nameEn: "Attendance Check-in",
    descEn: "Record attendance check-in",
  },
  "attendance.checkout": {
    nameTh: "ลงเวลาออกงาน",
    descTh: "บันทึกเวลาออกงาน",
    nameEn: "Attendance Check-out",
    descEn: "Record attendance check-out",
  },
  "attendance.manage": {
    nameTh: "จัดการข้อมูลลงเวลา สาขา และ OT ทั้งหมด",
    descTh: "ดูประวัติลงเวลาและรูปหลักฐานทุกคน ตรวจ/ปรับแก้ OT ตั้งค่าสาขา/พิกัด Geofence และ Export รายงาน",
    nameEn: "Manage Attendance & Sites",
    descEn: "View all attendance records and evidence, review OT, manage company sites/geofences, and export reports",
  },
  "attendance.correction.create": {
    nameTh: "ยื่นคำขอแก้ไขเวลา (ลืมสแกน)",
    descTh: "ส่งคำขอลืมสแกนเข้า-ออกหรือขอแก้ไขเวลาของตนเองให้ฝ่ายบุคคลอนุมัติ",
    nameEn: "Submit Attendance Correction",
    descEn: "Submit own missing check-in/out or time correction requests",
  },
  "attendance.correction.approve": {
    nameTh: "อนุมัติคำขอแก้ไขเวลา",
    descTh: "ตรวจสอบและอนุมัติหรือปฏิเสธคำขอแก้ไขเวลาลงเวลาของพนักงาน",
    nameEn: "Approve Attendance Corrections",
    descEn: "Review and approve or reject employee attendance correction requests",
  },
  "leave.view.own": {
    nameTh: "ดูใบลาและวันลาคงเหลือของตนเอง",
    descTh: "ดูประวัติการยื่นใบลาและยอดวันลาคงเหลือของตนเอง",
    nameEn: "View Own Leave",
    descEn: "View own leave requests and remaining leave balances",
  },
  "leave.view.department": {
    nameTh: "ดูใบลาของพนักงานในแผนก",
    descTh: "ดูรายการใบลา ตารางทีมลา และวันลาคงเหลือของพนักงานในแผนกของตนเอง",
    nameEn: "View Department Leave",
    descEn: "View leave requests, team schedule, and balances for employees in own department",
  },
  "leave.view.all": {
    nameTh: "ดูใบลาและรายงานวันลาทุกแผนก",
    descTh: "ดูรายการใบลา โควตา รายงานวันลา และ Payroll Master ของพนักงานทั้งหมดในบริษัท",
    nameEn: "View All Leave",
    descEn: "View leave requests, balances, leave reports, and Payroll Master across all departments",
  },
  "leave.create": {
    nameTh: "ยื่นใบลา",
    descTh: "สร้างคำขอลาหยุดงานและแนบเอกสารประกอบ (เช่น ใบรับรองแพทย์)",
    nameEn: "Create Leave Request",
    descEn: "Submit own leave requests and upload supporting attachments",
  },
  "leave.cancel.own": {
    nameTh: "ยกเลิกใบลาของตนเอง",
    descTh: "ยกเลิกคำขอลาของตนเองที่ยังรออนุมัติหรือยังไม่ถึงวันเริ่มลา",
    nameEn: "Cancel Own Leave",
    descEn: "Cancel own eligible pending or upcoming approved leave requests",
  },
  "leave.approve": {
    nameTh: "อนุมัติ / ปฏิเสธใบลา",
    descTh: "พิจารณาอนุมัติหรือปฏิเสธใบลาของพนักงานตามขอบเขตสิทธิ์ (แผนก หรือ ทั้งหมด)",
    nameEn: "Approve / Reject Leave",
    descEn: "Approve, reject, or cancel employee leave requests within scope",
  },
  "leave.policy.manage": {
    nameTh: "ตั้งค่าประเภทการลา วันหยุด และช่วงห้ามลา",
    descTh: "จัดการกติกาประเภทการลา วันหยุดประจำปีของบริษัท และช่วงห้ามลา (Blackout)",
    nameEn: "Manage Leave Policies",
    descEn: "Manage leave types, company holidays, and blackout periods",
  },
  "leave.balance.manage": {
    nameTh: "จัดสรรและปรับยอดโควตาวันลา",
    descTh: "จัดสรรโควตาวันลาประจำปีให้พนักงานและปรับปรุงยอดวันลาคงเหลือรายบุคคล",
    nameEn: "Manage Leave Balances",
    descEn: "Allocate annual leave quotas and manually adjust employee balances",
  },
  "field_tracker.use": {
    nameTh: "บันทึกการออกนอกพื้นที่",
    descTh: "เริ่มงาน แวะจุดเช็กอิน และจบงานนอกสถานที่พร้อมรูปถ่ายและ GPS",
    nameEn: "Record Field Work",
    descEn: "Start off-site field jobs, record GPS/photo checkpoints, and end own jobs",
  },
  "field_tracker.view.own": {
    nameTh: "ดูประวัติออกนอกพื้นที่ของตนเอง",
    descTh: "ดูประวัติรอบงานและรูปภาพหลักฐานของตนเอง",
    nameEn: "View Own Field Work",
    descEn: "View own off-site field work history and check-in evidence",
  },
  "field_tracker.view.department": {
    nameTh: "ดูแผนที่และรายงานออกนอกพื้นที่ (แผนก)",
    descTh: "ดูแผนที่เส้นทางและรายงานพนักงานในแผนกของตนเอง",
    nameEn: "View Department Field Work",
    descEn: "View field work routes, maps, and reports for employees in own department",
  },
  "field_tracker.view.all": {
    nameTh: "ดูแผนที่และรายงานออกนอกพื้นที่ (ทั้งหมด)",
    descTh: "ดูแผนที่เส้นทางและรายงานพนักงานทุกแผนก",
    nameEn: "View All Field Work",
    descEn: "View field work routes, maps, and reports across all departments",
  },
  "field_tracker.manage": {
    nameTh: "จัดการประเภทงานและปิดงานภาคสนาม",
    descTh: "เพิ่ม/แก้ไขประเภทงานภาคสนามและปิดงานย้อนหลังให้พนักงาน",
    nameEn: "Manage Field Tracker",
    descEn: "Manage field job types and force-end ongoing field jobs for any employee",
  },
  "audit_log.view": {
    nameTh: "ดูประวัติการใช้งานระบบ",
    descTh: "ดูบันทึกกิจกรรมการจัดการและความปลอดภัย",
    nameEn: "View Audit Logs",
    descEn: "View security and administrative audit logs",
  },
  "system.settings": {
    nameTh: "ตั้งค่าระบบและส่งประกาศ",
    descTh: "แก้ไขการตั้งค่าองค์กรและส่งประกาศแจ้งเตือนทั้งบริษัท",
    nameEn: "Manage System Settings",
    descEn: "View and modify company system settings",
  },
};

export function getModuleLabel(moduleKey: string, lang: AppLanguage): string {
  const entry = MODULE_LABELS[moduleKey];
  if (!entry) return moduleKey;
  return lang === "th" ? entry.th : entry.en;
}

export function getPermissionText(
  key: string,
  fallbackName: string,
  fallbackDesc: string | null,
  lang: AppLanguage
): { name: string; description: string } {
  const entry = PERMISSION_LABELS[key];
  if (!entry) {
    return { name: fallbackName, description: fallbackDesc ?? "—" };
  }
  return lang === "th"
    ? { name: entry.nameTh, description: entry.descTh }
    : { name: entry.nameEn, description: entry.descEn };
}

export function getRoleText(
  code: string,
  fallbackName: string,
  fallbackDesc: string | null,
  lang: AppLanguage
): { name: string; description: string } {
  const entry = ROLE_LABELS[code];
  if (!entry) {
    return { name: fallbackName, description: fallbackDesc ?? "" };
  }
  return lang === "th"
    ? { name: entry.nameTh, description: entry.descTh }
    : { name: entry.nameEn, description: entry.descEn };
}

export function getScopeLabel(scope: string, lang: AppLanguage): string {
  const entry = SCOPE_LABELS[scope];
  if (!entry) return scope;
  return lang === "th" ? entry.th : entry.en;
}
