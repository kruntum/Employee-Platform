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
  field_tracker: {
    th: "การออกนอกพื้นที่ (Field Tracker)",
    en: "Field Tracker (Off-site Work)",
  },
  system: { th: "ระบบและความปลอดภัย (System)", en: "System & Audit" },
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
