import { and, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import {
  PERMISSION_REGISTRY,
  PERMISSIONS,
  type PermissionKey,
  type SystemRoleCode,
} from "../../packages/shared/src";
import * as schema from "../schema";

const DEFAULT_ROLES: Array<{
  code: SystemRoleCode;
  name: string;
  description: string;
  permissionKeys: readonly PermissionKey[];
}> = [
  {
    code: "SUPER_ADMIN",
    name: "Super Administrator",
    description: "Full unrestricted access to all modules and system settings",
    permissionKeys: PERMISSION_REGISTRY.map((p) => p.key),
  },
  {
    code: "ADMIN",
    name: "Administrator",
    description: "Manage employees, departments, positions, and roles",
    permissionKeys: [
      PERMISSIONS.MEMBER_VIEW,
      PERMISSIONS.MEMBER_CREATE,
      PERMISSIONS.MEMBER_UPDATE,
      PERMISSIONS.MEMBER_DELETE,
      PERMISSIONS.DEPARTMENT_VIEW,
      PERMISSIONS.DEPARTMENT_MANAGE,
      PERMISSIONS.POSITION_VIEW,
      PERMISSIONS.POSITION_MANAGE,
      PERMISSIONS.ROLE_VIEW,
      PERMISSIONS.ROLE_MANAGE,
      PERMISSIONS.PERMISSION_VIEW,
      PERMISSIONS.ERROR_RECORD_VIEW,
      PERMISSIONS.ERROR_RECORD_CREATE,
      PERMISSIONS.ERROR_RECORD_MANAGE,
      PERMISSIONS.ERROR_RECORD_IMPORT,
      PERMISSIONS.EXPORT_JOB_MANAGE,
      PERMISSIONS.EXPORT_JOB_IMPORT,
      PERMISSIONS.ERROR_RECORD_COST_VIEW,
      PERMISSIONS.ATTENDANCE_VIEW,
      PERMISSIONS.ATTENDANCE_CHECKIN,
      PERMISSIONS.ATTENDANCE_CHECKOUT,
      PERMISSIONS.ATTENDANCE_MANAGE,
      PERMISSIONS.ATTENDANCE_CORRECTION_CREATE,
      PERMISSIONS.ATTENDANCE_CORRECTION_APPROVE,
      PERMISSIONS.LEAVE_VIEW_OWN,
      PERMISSIONS.LEAVE_VIEW_DEPARTMENT,
      PERMISSIONS.LEAVE_VIEW_ALL,
      PERMISSIONS.LEAVE_CREATE,
      PERMISSIONS.LEAVE_CANCEL_OWN,
      PERMISSIONS.LEAVE_APPROVE,
      PERMISSIONS.LEAVE_POLICY_MANAGE,
      PERMISSIONS.LEAVE_BALANCE_MANAGE,
      PERMISSIONS.FIELD_TRACKER_USE,
      PERMISSIONS.FIELD_TRACKER_VIEW_OWN,
      PERMISSIONS.FIELD_TRACKER_VIEW_DEPARTMENT,
      PERMISSIONS.FIELD_TRACKER_VIEW_ALL,
      PERMISSIONS.FIELD_TRACKER_MANAGE,
      PERMISSIONS.AUDIT_LOG_VIEW,
    ],
  },
  {
    code: "HR",
    name: "Human Resources",
    description:
      "Manage company-wide employees, attendance, leave quotas/policies, payroll exports, and field tracker",
    permissionKeys: [
      PERMISSIONS.MEMBER_VIEW,
      PERMISSIONS.MEMBER_CREATE,
      PERMISSIONS.MEMBER_UPDATE,
      PERMISSIONS.MEMBER_DELETE,
      PERMISSIONS.DEPARTMENT_VIEW,
      PERMISSIONS.DEPARTMENT_MANAGE,
      PERMISSIONS.POSITION_VIEW,
      PERMISSIONS.POSITION_MANAGE,
      PERMISSIONS.ATTENDANCE_VIEW,
      PERMISSIONS.ATTENDANCE_CHECKIN,
      PERMISSIONS.ATTENDANCE_CHECKOUT,
      PERMISSIONS.ATTENDANCE_MANAGE,
      PERMISSIONS.ATTENDANCE_CORRECTION_CREATE,
      PERMISSIONS.ATTENDANCE_CORRECTION_APPROVE,
      PERMISSIONS.LEAVE_VIEW_OWN,
      PERMISSIONS.LEAVE_VIEW_DEPARTMENT,
      PERMISSIONS.LEAVE_VIEW_ALL,
      PERMISSIONS.LEAVE_CREATE,
      PERMISSIONS.LEAVE_CANCEL_OWN,
      PERMISSIONS.LEAVE_APPROVE,
      PERMISSIONS.LEAVE_POLICY_MANAGE,
      PERMISSIONS.LEAVE_BALANCE_MANAGE,
      PERMISSIONS.FIELD_TRACKER_USE,
      PERMISSIONS.FIELD_TRACKER_VIEW_OWN,
      PERMISSIONS.FIELD_TRACKER_VIEW_DEPARTMENT,
      PERMISSIONS.FIELD_TRACKER_VIEW_ALL,
      PERMISSIONS.FIELD_TRACKER_MANAGE,
    ],
  },
  {
    code: "MANAGER",
    name: "Manager",
    description:
      "Department head: approve department leave, monitor department field routes, and manage operational error/export records",
    permissionKeys: [
      PERMISSIONS.MEMBER_VIEW,
      PERMISSIONS.DEPARTMENT_VIEW,
      PERMISSIONS.POSITION_VIEW,
      PERMISSIONS.EVALUATION_VIEW,
      PERMISSIONS.EVALUATION_CREATE,
      PERMISSIONS.ERROR_RECORD_VIEW,
      PERMISSIONS.ERROR_RECORD_CREATE,
      PERMISSIONS.ERROR_RECORD_COST_VIEW,
      PERMISSIONS.EXPORT_JOB_MANAGE,
      PERMISSIONS.EXPORT_JOB_IMPORT,
      PERMISSIONS.ATTENDANCE_VIEW,
      PERMISSIONS.ATTENDANCE_CHECKIN,
      PERMISSIONS.ATTENDANCE_CHECKOUT,
      PERMISSIONS.ATTENDANCE_CORRECTION_CREATE,
      PERMISSIONS.LEAVE_VIEW_OWN,
      PERMISSIONS.LEAVE_VIEW_DEPARTMENT,
      PERMISSIONS.LEAVE_CREATE,
      PERMISSIONS.LEAVE_CANCEL_OWN,
      PERMISSIONS.LEAVE_APPROVE,
      PERMISSIONS.FIELD_TRACKER_USE,
      PERMISSIONS.FIELD_TRACKER_VIEW_OWN,
      PERMISSIONS.FIELD_TRACKER_VIEW_DEPARTMENT,
    ],
  },
  {
    code: "STAFF",
    name: "Staff",
    description: "Standard employee self-service access",
    permissionKeys: [
      PERMISSIONS.ATTENDANCE_VIEW,
      PERMISSIONS.ATTENDANCE_CHECKIN,
      PERMISSIONS.ATTENDANCE_CHECKOUT,
      PERMISSIONS.ATTENDANCE_CORRECTION_CREATE,
      PERMISSIONS.LEAVE_VIEW_OWN,
      PERMISSIONS.LEAVE_CREATE,
      PERMISSIONS.LEAVE_CANCEL_OWN,
      PERMISSIONS.FIELD_TRACKER_USE,
      PERMISSIONS.FIELD_TRACKER_VIEW_OWN,
    ],
  },
];

async function seed() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL environment variable is required to seed.");
  }

  const client = postgres(databaseUrl, { max: 1 });
  const db = drizzle(client, { schema });

  try {
    console.log("Seeding permissions registry and default system roles...");

    const DEFAULT_DOCUMENT_TYPES = [
      { code: "DEC", name: "Customs Declaration", description: "Export customs declaration form" },
      { code: "INV", name: "Commercial Invoice", description: "Export commercial invoice" },
      { code: "PL", name: "Packing List", description: "Shipment packing list" },
      { code: "BL", name: "Bill of Lading", description: "Ocean/Air bill of lading (B/L or AWB)" },
      { code: "CO", name: "Certificate of Origin", description: "Form D / E / AK / General C/O" },
      { code: "PERMIT", name: "Export Permit / Phyto", description: "Phytosanitary, Health, or Licensing permit" },
      { code: "OTHER", name: "Other Document", description: "Other export-related document" },
    ] as const;

    const DEFAULT_COST_TYPES = [
      { code: "CUSTOMS_FINE", name: "Customs Fine", description: "Penalty or fine from customs authority" },
      { code: "DOC_AMEND", name: "Document Amendment Fee", description: "Fee for amending B/L, C/O, or declaration" },
      { code: "DEMURRAGE", name: "Demurrage / Detention", description: "Port storage, demurrage, or detention charges" },
      { code: "COURIER_REWORK", name: "Courier / Rework Fee", description: "Re-issuance, courier, or operational rework fee" },
      { code: "OTHER", name: "Other Cost", description: "Other error-related cost" },
    ] as const;

    await db.transaction(async (tx) => {
      // 0. Upsert default Error Reporting lookup options (no fake employees or accounts)
      for (const dt of DEFAULT_DOCUMENT_TYPES) {
        await tx
          .insert(schema.errorDocumentTypes)
          .values({ code: dt.code, name: dt.name, description: dt.description, isActive: true })
          .onConflictDoNothing();
      }
      for (const ct of DEFAULT_COST_TYPES) {
        await tx
          .insert(schema.errorCostTypes)
          .values({ code: ct.code, name: ct.name, description: ct.description, isActive: true })
          .onConflictDoNothing();
      }

      // 0a. Upsert default Field Tracker job types (from LINE-Geo-Tracker-Mini-App)
      const DEFAULT_FIELD_JOB_TYPES = [
        { name: "รับบีแอล", color: "#6366F1", sortOrder: 1 },
        { name: "รับใบเสร็จ", color: "#885CF6", sortOrder: 2 },
        { name: "รับซีล", color: "#EC4899", sortOrder: 3 },
        { name: "ตรวจตู้ด่านเกษตร", color: "#108981", sortOrder: 4 },
        { name: "ตรวจตู้ด่าน X-ray", color: "#EF4444", sortOrder: 5 },
        { name: "จ่ายค่าชอร์", color: "#F59E0B", sortOrder: 6 },
        { name: "ส่งรถทั่ว", color: "#C6E236", sortOrder: 7 },
        { name: "ส่งไปรษณีย์", color: "#6BA0F5", sortOrder: 8 },
        { name: "รับไฟโต", color: "#80B7B1", sortOrder: 9 },
        { name: "รับตรายางบริษัท", color: "#C9BDE5", sortOrder: 10 },
        { name: "มอบอำนาจบริษัท", color: "#64748B", sortOrder: 11 },
      ] as const;

      for (const jt of DEFAULT_FIELD_JOB_TYPES) {
        await tx
          .insert(schema.fieldJobTypes)
          .values({
            name: jt.name,
            color: jt.color,
            sortOrder: jt.sortOrder,
            isActive: true,
          })
          .onConflictDoNothing();
      }

      // 0b. Upsert initial 3 company sites & default geofences (Admin can edit coordinates anytime)
      const DEFAULT_SITES = [
        {
          code: "NONG_KHAI",
          nameTh: "สาขาหนองคาย",
          nameEn: "Nong Khai",
          address: "Nong Khai Office (placeholder coordinates — update in Admin Settings)",
          latitude: 17.8783,
          longitude: 102.742,
          radiusMeters: 150,
          priority: 10,
        },
        {
          code: "NAKHON_PHANOM",
          nameTh: "สาขานครพนม",
          nameEn: "Nakhon Phanom",
          address: "Nakhon Phanom Office (placeholder coordinates — update in Admin Settings)",
          latitude: 17.392,
          longitude: 104.7695,
          radiusMeters: 150,
          priority: 10,
        },
        {
          code: "LAEM_CHABANG",
          nameTh: "สาขาแหลมฉบัง",
          nameEn: "Laem Chabang",
          address: "Laem Chabang Office (placeholder coordinates — update in Admin Settings)",
          latitude: 13.0827,
          longitude: 100.8831,
          radiusMeters: 150,
          priority: 10,
        },
      ] as const;

      for (const siteDef of DEFAULT_SITES) {
        const [insertedSite] = await tx
          .insert(schema.companySites)
          .values({
            code: siteDef.code,
            nameTh: siteDef.nameTh,
            nameEn: siteDef.nameEn,
            address: siteDef.address,
            isActive: true,
          })
          .onConflictDoNothing({ target: schema.companySites.code })
          .returning();

        if (insertedSite) {
          await tx.insert(schema.siteGeofences).values({
            siteId: insertedSite.id,
            name: `${siteDef.nameEn} Main Area`,
            latitude: siteDef.latitude,
            longitude: siteDef.longitude,
            radiusMeters: siteDef.radiusMeters,
            priority: siteDef.priority,
            isActive: true,
          });
        }
      }

      // 0c. Default attendance system settings (idempotent)
      const DEFAULT_ATTENDANCE_SETTINGS = [
        {
          key: "attendance.gps_warn_accuracy_meters",
          value: 80,
          description: "GPS accuracy threshold (meters) above which attendance is flagged as suspicious",
        },
        {
          key: "attendance.gps_max_accuracy_meters",
          value: 250,
          description: "Maximum allowed GPS accuracy (meters); readings worse than this are rejected",
        },
        {
          key: "attendance.retention_days",
          value: 365,
          description: "Attendance photo evidence retention period in days (default: 1 year)",
        },
      ] as const;

      for (const setting of DEFAULT_ATTENDANCE_SETTINGS) {
        await tx
          .insert(schema.systemSettings)
          .values({
            key: setting.key,
            value: setting.value,
            description: setting.description,
          })
          .onConflictDoNothing({ target: schema.systemSettings.key });
      }

      // 0d. Seed initial editable leave types (no hardcoded final HR quotas)
      const DEFAULT_LEAVE_TYPES = [
        {
          code: "SICK",
          nameTh: "ลาป่วย",
          nameEn: "Sick Leave",
          description: "Medical or illness leave (attach certificate when >= 3 days)",
          isPaid: true,
          deductsBalance: true,
          allowFullDay: true,
          allowHalfDay: true,
          allowHourly: true,
          minNoticeDays: 0,
          allowRetroactive: true,
          maxRetroactiveDays: 7,
          requiresAttachment: false,
          attachmentRequiredAfterDays: "3.00",
          requiresHandoverPerson: false,
          maxCarryOverDays: null,
          colorTag: "red",
        },
        {
          code: "PERSONAL",
          nameTh: "ลากิจ",
          nameEn: "Personal Leave",
          description: "Personal business leave",
          isPaid: true,
          deductsBalance: true,
          allowFullDay: true,
          allowHalfDay: true,
          allowHourly: true,
          minNoticeDays: 1,
          allowRetroactive: false,
          maxRetroactiveDays: null,
          requiresAttachment: false,
          attachmentRequiredAfterDays: null,
          requiresHandoverPerson: false,
          maxCarryOverDays: null,
          colorTag: "orange",
        },
        {
          code: "ANNUAL",
          nameTh: "ลาพักร้อน",
          nameEn: "Annual Leave",
          description: "Planned annual vacation leave",
          isPaid: true,
          deductsBalance: true,
          allowFullDay: true,
          allowHalfDay: true,
          allowHourly: false,
          minNoticeDays: 3,
          allowRetroactive: false,
          maxRetroactiveDays: null,
          requiresAttachment: false,
          attachmentRequiredAfterDays: null,
          requiresHandoverPerson: true,
          maxCarryOverDays: "6.00",
          colorTag: "blue",
        },
        {
          code: "UNPAID",
          nameTh: "ลาไม่รับค่าจ้าง / ลาอื่นๆ",
          nameEn: "Unpaid / Other Leave",
          description: "Ad-hoc or unpaid leave without fixed annual quota",
          isPaid: false,
          deductsBalance: false,
          allowFullDay: true,
          allowHalfDay: true,
          allowHourly: true,
          minNoticeDays: 0,
          allowRetroactive: true,
          maxRetroactiveDays: 3,
          requiresAttachment: false,
          attachmentRequiredAfterDays: null,
          requiresHandoverPerson: false,
          maxCarryOverDays: null,
          colorTag: "default",
        },
      ] as const;

      for (const lt of DEFAULT_LEAVE_TYPES) {
        await tx
          .insert(schema.leaveTypes)
          .values({
            code: lt.code,
            nameTh: lt.nameTh,
            nameEn: lt.nameEn,
            description: lt.description,
            isActive: true,
            isPaid: lt.isPaid,
            deductsBalance: lt.deductsBalance,
            allowFullDay: lt.allowFullDay,
            allowHalfDay: lt.allowHalfDay,
            allowHourly: lt.allowHourly,
            minNoticeDays: lt.minNoticeDays,
            allowRetroactive: lt.allowRetroactive,
            maxRetroactiveDays: lt.maxRetroactiveDays,
            requiresAttachment: lt.requiresAttachment,
            attachmentRequiredAfterDays: lt.attachmentRequiredAfterDays,
            requiresHandoverPerson: lt.requiresHandoverPerson,
            maxCarryOverDays: lt.maxCarryOverDays,
            colorTag: lt.colorTag,
          })
          .onConflictDoNothing({ target: schema.leaveTypes.code });
      }
      // 0c. Default Flexible OT thresholds & multipliers (editable in System Settings)
      const DEFAULT_OT_SETTINGS = [
        {
          key: "attendance.flex_weekday_regular_minutes",
          value: 480,
          description: "Flexible mode weekday regular threshold in minutes (default 480 = 8h)",
        },
        {
          key: "attendance.flex_saturday_regular_minutes",
          value: 240,
          description: "Flexible mode Saturday regular threshold in minutes (default 240 = 4h)",
        },
        {
          key: "attendance.flex_holiday_base_minutes",
          value: 480,
          description: "Holiday/Sunday base hours before 3.0x OT in minutes (default 480 = 8h)",
        },
        {
          key: "attendance.ot_rate_weekday",
          value: 1.5,
          description: "Normal workday OT multiplier (default 1.5x)",
        },
        {
          key: "attendance.ot_rate_holiday_base",
          value: 1.0,
          description: "Holiday/Sunday first 8h multiplier (1.0x monthly / 2.0x daily)",
        },
        {
          key: "attendance.ot_rate_holiday_overtime",
          value: 3.0,
          description: "Holiday/Sunday overtime beyond 8h multiplier (default 3.0x)",
        },
      ] as const;

      for (const setting of DEFAULT_OT_SETTINGS) {
        await tx
          .insert(schema.systemSettings)
          .values({
            key: setting.key,
            value: setting.value,
            description: setting.description,
          })
          .onConflictDoNothing({ target: schema.systemSettings.key });
      }

      // 1. Upsert all developer-defined permissions
      for (const perm of PERMISSION_REGISTRY) {
        await tx
          .insert(schema.permissions)
          .values({
            key: perm.key,
            module: perm.module,
            name: perm.name,
            description: perm.description,
            defaultScope: perm.defaultScope,
          })
          .onConflictDoUpdate({
            target: schema.permissions.key,
            set: {
              module: perm.module,
              name: perm.name,
              description: perm.description,
              defaultScope: perm.defaultScope,
            },
          });
      }

      const allPerms = await tx.select().from(schema.permissions);
      const permByKey = new Map(allPerms.map((p) => [p.key, p]));

      // 2. Upsert default system roles & role_permissions
      for (const roleDef of DEFAULT_ROLES) {
        const [roleRow] = await tx
          .insert(schema.roles)
          .values({
            code: roleDef.code,
            name: roleDef.name,
            description: roleDef.description,
            isSystem: true,
          })
          .onConflictDoUpdate({
            target: schema.roles.code,
            set: {
              name: roleDef.name,
              description: roleDef.description,
              isSystem: true,
            },
          })
          .returning();

        if (!roleRow) {
          throw new Error(`Failed to upsert role: ${roleDef.code}`);
        }

        for (const permKey of roleDef.permissionKeys) {
          const permRow = permByKey.get(permKey);
          if (!permRow) continue;

          await tx
            .insert(schema.rolePermissions)
            .values({
              roleId: roleRow.id,
              permissionId: permRow.id,
              scope: permRow.defaultScope,
            })
            .onConflictDoNothing();
        }

        // Remove legacy HR-wide permissions from MANAGER when upgrading existing DBs
        if (roleDef.code === "MANAGER") {
          const hrOnlyKeys: PermissionKey[] = [
            PERMISSIONS.ATTENDANCE_MANAGE,
            PERMISSIONS.ATTENDANCE_CORRECTION_APPROVE,
            PERMISSIONS.LEAVE_VIEW_ALL,
            PERMISSIONS.LEAVE_POLICY_MANAGE,
            PERMISSIONS.LEAVE_BALANCE_MANAGE,
          ];
          const hrOnlyPermIds = hrOnlyKeys
            .map((k) => permByKey.get(k)?.id)
            .filter((id): id is string => Boolean(id));
          if (hrOnlyPermIds.length > 0) {
            await tx
              .delete(schema.rolePermissions)
              .where(
                and(
                  eq(schema.rolePermissions.roleId, roleRow.id),
                  inArray(schema.rolePermissions.permissionId, hrOnlyPermIds)
                )
              );
          }
        }
      }
    });

    console.log(
      `Seed complete: ${PERMISSION_REGISTRY.length} permissions, ${DEFAULT_ROLES.length} system roles.`
    );
  } finally {
    await client.end();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
