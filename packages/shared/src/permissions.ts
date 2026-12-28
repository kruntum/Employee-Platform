export const DATA_SCOPES = ["own", "department", "all"] as const;
export type DataScope = (typeof DATA_SCOPES)[number];

export const SYSTEM_ROLE_CODES = [
  "SUPER_ADMIN",
  "ADMIN",
  "HR",
  "MANAGER",
  "STAFF",
] as const;
export type SystemRoleCode = (typeof SYSTEM_ROLE_CODES)[number];

export interface PermissionDefinition {
  readonly key: PermissionKey;
  readonly module: string;
  readonly name: string;
  readonly description: string;
  readonly defaultScope: DataScope;
}

export const PERMISSIONS = {
  // Employee / Member Management
  MEMBER_VIEW: "member.view",
  MEMBER_CREATE: "member.create",
  MEMBER_UPDATE: "member.update",
  MEMBER_DELETE: "member.delete",

  // Department Management
  DEPARTMENT_VIEW: "department.view",
  DEPARTMENT_MANAGE: "department.manage",

  // Position Management
  POSITION_VIEW: "position.view",
  POSITION_MANAGE: "position.manage",

  // Role & Permission Management
  ROLE_VIEW: "role.view",
  ROLE_MANAGE: "role.manage",
  PERMISSION_VIEW: "permission.view",

  // Future: Employee Evaluation
  EVALUATION_VIEW: "evaluation.view",
  EVALUATION_CREATE: "evaluation.create",
  EVALUATION_APPROVE: "evaluation.approve",

  // Error Reporting / Error Cost Analysis
  ERROR_RECORD_VIEW: "error_record.view",
  ERROR_RECORD_CREATE: "error_record.create",
  ERROR_RECORD_MANAGE: "error_record.manage",
  ERROR_RECORD_IMPORT: "error_record.import",
  EXPORT_JOB_MANAGE: "export_job.manage",
  EXPORT_JOB_IMPORT: "export_job.import",
  ERROR_RECORD_COST_VIEW: "error_record.cost_view",

  // Attendance
  ATTENDANCE_VIEW: "attendance.view",
  ATTENDANCE_CHECKIN: "attendance.checkin",
  ATTENDANCE_CHECKOUT: "attendance.checkout",
  ATTENDANCE_MANAGE: "attendance.manage",
  ATTENDANCE_CORRECTION_CREATE: "attendance.correction.create",
  ATTENDANCE_CORRECTION_APPROVE: "attendance.correction.approve",

  // Leave Management
  LEAVE_VIEW_OWN: "leave.view.own",
  LEAVE_VIEW_DEPARTMENT: "leave.view.department",
  LEAVE_VIEW_ALL: "leave.view.all",
  LEAVE_CREATE: "leave.create",
  LEAVE_CANCEL_OWN: "leave.cancel.own",
  LEAVE_APPROVE: "leave.approve",
  LEAVE_POLICY_MANAGE: "leave.policy.manage",
  LEAVE_BALANCE_MANAGE: "leave.balance.manage",

  // Field Tracker (Off-site Work & Route Map)
  FIELD_TRACKER_USE: "field_tracker.use",
  FIELD_TRACKER_VIEW_OWN: "field_tracker.view.own",
  FIELD_TRACKER_VIEW_DEPARTMENT: "field_tracker.view.department",
  FIELD_TRACKER_VIEW_ALL: "field_tracker.view.all",
  FIELD_TRACKER_MANAGE: "field_tracker.manage",

  // System
  AUDIT_LOG_VIEW: "audit_log.view",
  SYSTEM_SETTINGS: "system.settings",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const PERMISSION_REGISTRY: readonly PermissionDefinition[] = [
  {
    key: PERMISSIONS.MEMBER_VIEW,
    module: "member",
    name: "View Members",
    description: "View employee directory and employee profiles",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.MEMBER_CREATE,
    module: "member",
    name: "Create Members",
    description: "Provision new employee accounts and profiles",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.MEMBER_UPDATE,
    module: "member",
    name: "Update Members",
    description: "Edit employee profile details and account status",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.MEMBER_DELETE,
    module: "member",
    name: "Deactivate Members",
    description: "Offboard or deactivate employee accounts without erasing history",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.DEPARTMENT_VIEW,
    module: "department",
    name: "View Departments",
    description: "View company departments",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.DEPARTMENT_MANAGE,
    module: "department",
    name: "Manage Departments",
    description: "Create, update, and archive departments",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.POSITION_VIEW,
    module: "position",
    name: "View Positions",
    description: "View job positions",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.POSITION_MANAGE,
    module: "position",
    name: "Manage Positions",
    description: "Create, update, and archive job positions",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.ROLE_VIEW,
    module: "rbac",
    name: "View Roles",
    description: "View roles and assigned permissions",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.ROLE_MANAGE,
    module: "rbac",
    name: "Manage Roles",
    description: "Create, update, and assign roles and permissions",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.PERMISSION_VIEW,
    module: "rbac",
    name: "View Permissions",
    description: "View system permission registry",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.EVALUATION_VIEW,
    module: "evaluation",
    name: "View Evaluations",
    description: "View employee performance evaluations",
    defaultScope: "department",
  },
  {
    key: PERMISSIONS.EVALUATION_CREATE,
    module: "evaluation",
    name: "Create Evaluations",
    description: "Create employee performance evaluations",
    defaultScope: "department",
  },
  {
    key: PERMISSIONS.EVALUATION_APPROVE,
    module: "evaluation",
    name: "Approve Evaluations",
    description: "Approve submitted employee evaluations",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.ERROR_RECORD_VIEW,
    module: "error_record",
    name: "View Error Reports & Export Jobs",
    description: "View export jobs and export error reports",
    defaultScope: "department",
  },
  {
    key: PERMISSIONS.ERROR_RECORD_CREATE,
    module: "error_record",
    name: "Create Error Reports & Export Jobs",
    description: "Create export jobs and log export error reports",
    defaultScope: "department",
  },
  {
    key: PERMISSIONS.ERROR_RECORD_MANAGE,
    module: "error_record",
    name: "Manage Error Reports & Options",
    description:
      "Update/close error reports, manage export jobs, and maintain document/cost options",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.ERROR_RECORD_IMPORT,
    module: "error_record",
    name: "Import Error Reports (CSV/Excel)",
    description: "Import historical error reports from CSV/Excel",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.EXPORT_JOB_MANAGE,
    module: "error_record",
    name: "Manage Export Jobs",
    description: "Create and edit export jobs register records (Manager+)",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.EXPORT_JOB_IMPORT,
    module: "error_record",
    name: "Import Export Jobs (Excel/CSV)",
    description: "Import and update export jobs register from Excel/CSV files",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.ERROR_RECORD_COST_VIEW,
    module: "error_record",
    name: "View Error Cost Analytics",
    description: "View error rate analytics and financial error cost summaries",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.ATTENDANCE_VIEW,
    module: "attendance",
    name: "View Attendance",
    description: "View attendance check-in/check-out records",
    defaultScope: "own",
  },
  {
    key: PERMISSIONS.ATTENDANCE_CHECKIN,
    module: "attendance",
    name: "Attendance Check-in",
    description: "Record attendance check-in",
    defaultScope: "own",
  },
  {
    key: PERMISSIONS.ATTENDANCE_CHECKOUT,
    module: "attendance",
    name: "Attendance Check-out",
    description: "Record attendance check-out",
    defaultScope: "own",
  },
  {
    key: PERMISSIONS.ATTENDANCE_MANAGE,
    module: "attendance",
    name: "Manage Attendance & Sites",
    description:
      "Manage company sites, geofences, and view all employee attendance records & evidence",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.ATTENDANCE_CORRECTION_CREATE,
    module: "attendance",
    name: "Request Attendance Correction",
    description:
      "Submit attendance correction requests for missed check-in/check-out or time edits",
    defaultScope: "own",
  },
  {
    key: PERMISSIONS.ATTENDANCE_CORRECTION_APPROVE,
    module: "attendance",
    name: "Approve Attendance Corrections",
    description:
      "Approve or reject employee attendance correction requests and update attendance records",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.LEAVE_VIEW_OWN,
    module: "leave",
    name: "View Own Leave",
    description: "View own leave requests and leave balances",
    defaultScope: "own",
  },
  {
    key: PERMISSIONS.LEAVE_VIEW_DEPARTMENT,
    module: "leave",
    name: "View Department Leave",
    description: "View leave requests and balances within own department",
    defaultScope: "department",
  },
  {
    key: PERMISSIONS.LEAVE_VIEW_ALL,
    module: "leave",
    name: "View All Leave",
    description: "View leave requests and balances across all departments",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.LEAVE_CREATE,
    module: "leave",
    name: "Create Leave Request",
    description: "Submit own leave requests and upload supporting attachments",
    defaultScope: "own",
  },
  {
    key: PERMISSIONS.LEAVE_CANCEL_OWN,
    module: "leave",
    name: "Cancel Own Leave",
    description: "Cancel own eligible pending or upcoming approved leave requests",
    defaultScope: "own",
  },
  {
    key: PERMISSIONS.LEAVE_APPROVE,
    module: "leave",
    name: "Approve / Reject Leave",
    description: "Approve, reject, or cancel employee leave requests within scope",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.LEAVE_POLICY_MANAGE,
    module: "leave",
    name: "Manage Leave Policies",
    description: "Manage leave types, company holidays, and blackout periods",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.LEAVE_BALANCE_MANAGE,
    module: "leave",
    name: "Manage Leave Balances",
    description: "Allocate annual leave quotas and manually adjust employee balances",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.FIELD_TRACKER_USE,
    module: "field_tracker",
    name: "Record Field Work",
    description: "Start off-site field jobs, record GPS/photo checkpoints, and end own jobs",
    defaultScope: "own",
  },
  {
    key: PERMISSIONS.FIELD_TRACKER_VIEW_OWN,
    module: "field_tracker",
    name: "View Own Field Work",
    description: "View own off-site field work history and check-in evidence",
    defaultScope: "own",
  },
  {
    key: PERMISSIONS.FIELD_TRACKER_VIEW_DEPARTMENT,
    module: "field_tracker",
    name: "View Department Field Work",
    description: "View field work routes, maps, and reports for employees in own department",
    defaultScope: "department",
  },
  {
    key: PERMISSIONS.FIELD_TRACKER_VIEW_ALL,
    module: "field_tracker",
    name: "View All Field Work",
    description: "View field work routes, maps, and reports across all departments",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.FIELD_TRACKER_MANAGE,
    module: "field_tracker",
    name: "Manage Field Tracker",
    description: "Manage field job types and force-end ongoing field jobs for any employee",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.AUDIT_LOG_VIEW,
    module: "system",
    name: "View Audit Logs",
    description: "View security and administrative audit logs",
    defaultScope: "all",
  },
  {
    key: PERMISSIONS.SYSTEM_SETTINGS,
    module: "system",
    name: "Manage System Settings",
    description: "View and modify company system settings",
    defaultScope: "all",
  },
] as const;

export const ALL_PERMISSION_KEYS: readonly PermissionKey[] =
  PERMISSION_REGISTRY.map((p) => p.key);
