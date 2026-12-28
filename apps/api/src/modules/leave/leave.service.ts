import {
  calculateAttendanceMetrics,
  calculateLeaveDuration,
  doLeaveIntervalsOverlap,
  enumerateDatesInRange,
  ERROR_CODES,
  minutesToHoursDecimal,
  PERMISSIONS,
  prorateLeaveRequestToRange,
  roundDays,
  STANDARD_WORKDAY_MINUTES,
  type ApprovedLeaveDayOverlay,
  type AuthUserProfile,
  type CompanyHolidayItem,
  type LeaveAttachmentItem,
  type LeaveBalanceAdjustmentItem,
  type LeaveBalanceItem,
  type LeaveBlackoutPeriodItem,
  type LeaveDurationPreviewResult,
  type LeaveDurationType,
  type LeaveReportEmployeeRow,
  type LeaveReportSummaryData,
  type LeaveReportTransactionRow,
  type LeaveRequestItem,
  type LeaveRequestStatus,
  type LeaveTypeItem,
  type PaginationMeta,
  type PayrollMasterRow,
} from "@employee-platform/shared";
import { and, asc, count, desc, eq, gte, inArray, lte, ne, sql } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { db } from "../../lib/db";
import { AppError } from "../../shared/app-error";
import type { RequestMeta } from "../../shared/request-meta";
import { getBangkokWorkDate } from "../attendance/geofence";
import {
  cleanupOrphanedUpload,
  getAuthorizedPrivateObject,
  processAndUploadLeaveAttachment,
} from "../storage/storage.service";

function num(v: string | number | null | undefined): number {
  if (v === null || v === undefined) return 0;
  const parsed = Number(v);
  return Number.isFinite(parsed) ? parsed : 0;
}

function fmtDays(v: number): string {
  return roundDays(v).toFixed(2);
}

function daysToMinutes(days: number): number {
  return Math.round(days * STANDARD_WORKDAY_MINUTES);
}

function toLeaveTypeItem(row: typeof schema.leaveTypes.$inferSelect): LeaveTypeItem {
  return {
    id: row.id,
    code: row.code,
    nameTh: row.nameTh,
    nameEn: row.nameEn,
    description: row.description,
    isActive: row.isActive,
    isPaid: row.isPaid,
    deductsBalance: row.deductsBalance,
    allowFullDay: row.allowFullDay,
    allowHalfDay: row.allowHalfDay,
    allowHourly: row.allowHourly,
    minNoticeDays: row.minNoticeDays,
    allowAdvanceLeave: row.allowAdvanceLeave,
    maxAdvanceDays: row.maxAdvanceDays,
    allowRetroactive: row.allowRetroactive,
    maxRetroactiveDays: row.maxRetroactiveDays,
    requiresAttachment: row.requiresAttachment,
    attachmentRequiredAfterDays:
      row.attachmentRequiredAfterDays !== null
        ? num(row.attachmentRequiredAfterDays)
        : null,
    requiresHandoverPerson: row.requiresHandoverPerson,
    maxCarryOverDays:
      row.maxCarryOverDays !== null ? num(row.maxCarryOverDays) : null,
    colorTag: row.colorTag,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toHolidayItem(
  row: typeof schema.companyHolidays.$inferSelect
): CompanyHolidayItem {
  return {
    id: row.id,
    holidayDate: row.holidayDate,
    nameTh: row.nameTh,
    nameEn: row.nameEn,
    year: row.year,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function getBangkokYear(dateStr?: string): number {
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return Number(dateStr.slice(0, 4));
  }
  return Number(getBangkokWorkDate().slice(0, 4));
}

function diffCalendarDays(fromDate: string, toDate: string): number {
  const [fy, fm, fd] = fromDate.split("-").map(Number);
  const [ty, tm, td] = toDate.split("-").map(Number);
  const a = Date.UTC(fy!, fm! - 1, fd!);
  const b = Date.UTC(ty!, tm! - 1, td!);
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

// =============================================================================
// Leave Types CRUD
// =============================================================================

export async function listLeaveTypes(
  includeInactive = false
): Promise<LeaveTypeItem[]> {
  const rows = await db
    .select()
    .from(schema.leaveTypes)
    .where(includeInactive ? undefined : eq(schema.leaveTypes.isActive, true))
    .orderBy(asc(schema.leaveTypes.code));
  return rows.map(toLeaveTypeItem);
}

export async function createLeaveType(
  input: {
    code: string;
    nameTh: string;
    nameEn: string;
    description?: string | null;
    isActive?: boolean;
    isPaid?: boolean;
    deductsBalance?: boolean;
    allowFullDay?: boolean;
    allowHalfDay?: boolean;
    allowHourly?: boolean;
    minNoticeDays?: number;
    allowAdvanceLeave?: boolean;
    maxAdvanceDays?: number | null;
    allowRetroactive?: boolean;
    maxRetroactiveDays?: number | null;
    requiresAttachment?: boolean;
    attachmentRequiredAfterDays?: number | null;
    requiresHandoverPerson?: boolean;
    maxCarryOverDays?: number | null;
    colorTag?: string;
  },
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<LeaveTypeItem> {
  const [existing] = await db
    .select({ id: schema.leaveTypes.id })
    .from(schema.leaveTypes)
    .where(eq(schema.leaveTypes.code, input.code))
    .limit(1);

  if (existing) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message: `Leave type code "${input.code}" already exists`,
    });
  }

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(schema.leaveTypes)
      .values({
        code: input.code,
        nameTh: input.nameTh,
        nameEn: input.nameEn,
        description: input.description ?? null,
        isActive: input.isActive ?? true,
        isPaid: input.isPaid ?? true,
        deductsBalance: input.deductsBalance ?? true,
        allowFullDay: input.allowFullDay ?? true,
        allowHalfDay: input.allowHalfDay ?? true,
        allowHourly: input.allowHourly ?? false,
        minNoticeDays: input.minNoticeDays ?? 0,
        allowAdvanceLeave: input.allowAdvanceLeave ?? true,
        maxAdvanceDays: input.maxAdvanceDays ?? null,
        allowRetroactive: input.allowRetroactive ?? true,
        maxRetroactiveDays: input.maxRetroactiveDays ?? null,
        requiresAttachment: input.requiresAttachment ?? false,
        attachmentRequiredAfterDays:
          input.attachmentRequiredAfterDays !== undefined &&
          input.attachmentRequiredAfterDays !== null
            ? fmtDays(input.attachmentRequiredAfterDays)
            : null,
        requiresHandoverPerson: input.requiresHandoverPerson ?? false,
        maxCarryOverDays:
          input.maxCarryOverDays !== undefined && input.maxCarryOverDays !== null
            ? fmtDays(input.maxCarryOverDays)
            : null,
        colorTag: input.colorTag ?? "blue",
      })
      .returning();

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "leave.type.create",
      resourceType: "leave_type",
      resourceId: row!.id,
      summary: `Created leave type ${input.code} (${input.nameEn})`,
      metadata: input,
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });

    return row!;
  });

  return toLeaveTypeItem(created);
}

export async function updateLeaveType(
  id: string,
  input: Partial<Omit<Parameters<typeof createLeaveType>[0], "code">>,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<LeaveTypeItem> {
  const [existing] = await db
    .select()
    .from(schema.leaveTypes)
    .where(eq(schema.leaveTypes.id, id))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Leave type not found",
    });
  }

  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(schema.leaveTypes)
      .set({
        nameTh: input.nameTh ?? existing.nameTh,
        nameEn: input.nameEn ?? existing.nameEn,
        description:
          input.description !== undefined
            ? input.description
            : existing.description,
        isActive: input.isActive ?? existing.isActive,
        isPaid: input.isPaid ?? existing.isPaid,
        deductsBalance: input.deductsBalance ?? existing.deductsBalance,
        allowFullDay: input.allowFullDay ?? existing.allowFullDay,
        allowHalfDay: input.allowHalfDay ?? existing.allowHalfDay,
        allowHourly: input.allowHourly ?? existing.allowHourly,
        minNoticeDays: input.minNoticeDays ?? existing.minNoticeDays,
        allowAdvanceLeave: input.allowAdvanceLeave ?? existing.allowAdvanceLeave,
        maxAdvanceDays:
          input.maxAdvanceDays !== undefined
            ? input.maxAdvanceDays
            : existing.maxAdvanceDays,
        allowRetroactive: input.allowRetroactive ?? existing.allowRetroactive,
        maxRetroactiveDays:
          input.maxRetroactiveDays !== undefined
            ? input.maxRetroactiveDays
            : existing.maxRetroactiveDays,
        requiresAttachment:
          input.requiresAttachment ?? existing.requiresAttachment,
        attachmentRequiredAfterDays:
          input.attachmentRequiredAfterDays !== undefined
            ? input.attachmentRequiredAfterDays !== null
              ? fmtDays(input.attachmentRequiredAfterDays)
              : null
            : existing.attachmentRequiredAfterDays,
        requiresHandoverPerson:
          input.requiresHandoverPerson ?? existing.requiresHandoverPerson,
        maxCarryOverDays:
          input.maxCarryOverDays !== undefined
            ? input.maxCarryOverDays !== null
              ? fmtDays(input.maxCarryOverDays)
              : null
            : existing.maxCarryOverDays,
        colorTag: input.colorTag ?? existing.colorTag,
        updatedAt: new Date(),
      })
      .where(eq(schema.leaveTypes.id, id))
      .returning();

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "leave.type.update",
      resourceType: "leave_type",
      resourceId: id,
      summary: `Updated leave type ${existing.code}`,
      metadata: input,
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });

    return row!;
  });

  return toLeaveTypeItem(updated);
}

// =============================================================================
// Company Holidays CRUD
// =============================================================================

export async function listCompanyHolidays(
  year?: number
): Promise<CompanyHolidayItem[]> {
  const rows = await db
    .select()
    .from(schema.companyHolidays)
    .where(year ? eq(schema.companyHolidays.year, year) : undefined)
    .orderBy(asc(schema.companyHolidays.holidayDate));
  return rows.map(toHolidayItem);
}

export async function createCompanyHoliday(
  input: {
    holidayDate: string;
    nameTh: string;
    nameEn: string;
    isActive?: boolean;
  },
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<CompanyHolidayItem> {
  const [dup] = await db
    .select({ id: schema.companyHolidays.id })
    .from(schema.companyHolidays)
    .where(eq(schema.companyHolidays.holidayDate, input.holidayDate))
    .limit(1);

  if (dup) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message: `Holiday on ${input.holidayDate} already exists`,
    });
  }

  const year = getBangkokYear(input.holidayDate);
  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(schema.companyHolidays)
      .values({
        holidayDate: input.holidayDate,
        nameTh: input.nameTh,
        nameEn: input.nameEn,
        year,
        isActive: input.isActive ?? true,
      })
      .returning();

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "leave.holiday.create",
      resourceType: "company_holiday",
      resourceId: row!.id,
      summary: `Added holiday ${input.holidayDate} (${input.nameEn})`,
      metadata: input,
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });

    return row!;
  });

  return toHolidayItem(created);
}

export async function updateCompanyHoliday(
  id: string,
  input: {
    holidayDate?: string;
    nameTh?: string;
    nameEn?: string;
    isActive?: boolean;
  },
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<CompanyHolidayItem> {
  const [existing] = await db
    .select()
    .from(schema.companyHolidays)
    .where(eq(schema.companyHolidays.id, id))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Company holiday not found",
    });
  }

  const nextDate = input.holidayDate ?? existing.holidayDate;
  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(schema.companyHolidays)
      .set({
        holidayDate: nextDate,
        year: getBangkokYear(nextDate),
        nameTh: input.nameTh ?? existing.nameTh,
        nameEn: input.nameEn ?? existing.nameEn,
        isActive: input.isActive ?? existing.isActive,
        updatedAt: new Date(),
      })
      .where(eq(schema.companyHolidays.id, id))
      .returning();

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "leave.holiday.update",
      resourceType: "company_holiday",
      resourceId: id,
      summary: `Updated holiday ${nextDate}`,
      metadata: input,
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });

    return row!;
  });

  return toHolidayItem(updated);
}

export async function deleteCompanyHoliday(
  id: string,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<{ deleted: boolean }> {
  const [existing] = await db
    .select()
    .from(schema.companyHolidays)
    .where(eq(schema.companyHolidays.id, id))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Company holiday not found",
    });
  }

  await db.transaction(async (tx) => {
    await tx
      .delete(schema.companyHolidays)
      .where(eq(schema.companyHolidays.id, id));
    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "leave.holiday.delete",
      resourceType: "company_holiday",
      resourceId: id,
      summary: `Deleted holiday ${existing.holidayDate} (${existing.nameEn})`,
      metadata: { holidayDate: existing.holidayDate },
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });
  });

  return { deleted: true };
}

// =============================================================================
// Blackout Periods CRUD
// =============================================================================

export async function listBlackoutPeriods(): Promise<LeaveBlackoutPeriodItem[]> {
  const rows = await db
    .select({
      blackout: schema.leaveBlackoutPeriods,
      departmentName: schema.departments.name,
    })
    .from(schema.leaveBlackoutPeriods)
    .leftJoin(
      schema.departments,
      eq(schema.leaveBlackoutPeriods.departmentId, schema.departments.id)
    )
    .orderBy(desc(schema.leaveBlackoutPeriods.startDate));

  return rows.map((r) => ({
    id: r.blackout.id,
    name: r.blackout.name,
    startDate: r.blackout.startDate,
    endDate: r.blackout.endDate,
    departmentId: r.blackout.departmentId,
    departmentName: r.departmentName ?? null,
    restrictedLeaveTypeIds: r.blackout.restrictedLeaveTypeIds ?? [],
    enforcementMode: r.blackout.enforcementMode as "WARN" | "BLOCK",
    isActive: r.blackout.isActive,
    createdAt: r.blackout.createdAt.toISOString(),
    updatedAt: r.blackout.updatedAt.toISOString(),
  }));
}

export async function createBlackoutPeriod(
  input: {
    name: string;
    startDate: string;
    endDate: string;
    departmentId?: string | null;
    restrictedLeaveTypeIds?: string[];
    enforcementMode?: "WARN" | "BLOCK";
    isActive?: boolean;
  },
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<LeaveBlackoutPeriodItem> {
  if (input.startDate > input.endDate) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Start date must be on or before end date",
    });
  }

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(schema.leaveBlackoutPeriods)
      .values({
        name: input.name,
        startDate: input.startDate,
        endDate: input.endDate,
        departmentId: input.departmentId ?? null,
        restrictedLeaveTypeIds: input.restrictedLeaveTypeIds ?? [],
        enforcementMode: input.enforcementMode ?? "WARN",
        isActive: input.isActive ?? true,
      })
      .returning();

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "leave.blackout.create",
      resourceType: "leave_blackout_period",
      resourceId: row!.id,
      summary: `Created blackout period "${input.name}" (${input.startDate} to ${input.endDate})`,
      metadata: input,
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });

    return row!;
  });

  const all = await listBlackoutPeriods();
  return all.find((b) => b.id === created.id)!;
}

export async function updateBlackoutPeriod(
  id: string,
  input: Partial<Parameters<typeof createBlackoutPeriod>[0]>,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<LeaveBlackoutPeriodItem> {
  const [existing] = await db
    .select()
    .from(schema.leaveBlackoutPeriods)
    .where(eq(schema.leaveBlackoutPeriods.id, id))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Blackout period not found",
    });
  }

  const nextStart = input.startDate ?? existing.startDate;
  const nextEnd = input.endDate ?? existing.endDate;
  if (nextStart > nextEnd) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Start date must be on or before end date",
    });
  }

  await db.transaction(async (tx) => {
    await tx
      .update(schema.leaveBlackoutPeriods)
      .set({
        name: input.name ?? existing.name,
        startDate: nextStart,
        endDate: nextEnd,
        departmentId:
          input.departmentId !== undefined
            ? input.departmentId
            : existing.departmentId,
        restrictedLeaveTypeIds:
          input.restrictedLeaveTypeIds ?? existing.restrictedLeaveTypeIds,
        enforcementMode: input.enforcementMode ?? existing.enforcementMode,
        isActive: input.isActive ?? existing.isActive,
        updatedAt: new Date(),
      })
      .where(eq(schema.leaveBlackoutPeriods.id, id));

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "leave.blackout.update",
      resourceType: "leave_blackout_period",
      resourceId: id,
      summary: `Updated blackout period "${existing.name}"`,
      metadata: input,
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });
  });

  const all = await listBlackoutPeriods();
  return all.find((b) => b.id === id)!;
}

export async function deleteBlackoutPeriod(
  id: string,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<{ deleted: boolean }> {
  const [existing] = await db
    .select()
    .from(schema.leaveBlackoutPeriods)
    .where(eq(schema.leaveBlackoutPeriods.id, id))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Blackout period not found",
    });
  }

  await db.transaction(async (tx) => {
    await tx
      .delete(schema.leaveBlackoutPeriods)
      .where(eq(schema.leaveBlackoutPeriods.id, id));

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "leave.blackout.delete",
      resourceType: "leave_blackout_period",
      resourceId: id,
      summary: `Deleted blackout period "${existing.name}"`,
      metadata: { name: existing.name },
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });
  });

  return { deleted: true };
}

// =============================================================================
// Leave Balances & Adjustments
// =============================================================================

async function hydrateBalances(
  rows: Array<typeof schema.leaveBalances.$inferSelect>
): Promise<LeaveBalanceItem[]> {
  if (rows.length === 0) return [];

  const userIds = Array.from(new Set(rows.map((r) => r.userId)));
  const typeIds = Array.from(new Set(rows.map((r) => r.leaveTypeId)));

  const [users, profiles, types] = await Promise.all([
    db
      .select({
        id: schema.user.id,
        name: schema.user.name,
        username: schema.user.username,
      })
      .from(schema.user)
      .where(inArray(schema.user.id, userIds)),
    db
      .select({
        userId: schema.employeeProfiles.userId,
        employeeCode: schema.employeeProfiles.employeeCode,
        departmentId: schema.employeeProfiles.departmentId,
        departmentName: schema.departments.name,
      })
      .from(schema.employeeProfiles)
      .leftJoin(
        schema.departments,
        eq(schema.employeeProfiles.departmentId, schema.departments.id)
      )
      .where(inArray(schema.employeeProfiles.userId, userIds)),
    db
      .select()
      .from(schema.leaveTypes)
      .where(inArray(schema.leaveTypes.id, typeIds)),
  ]);

  const userMap = new Map(users.map((u) => [u.id, u]));
  const profileMap = new Map(profiles.map((p) => [p.userId, p]));
  const typeMap = new Map(types.map((t) => [t.id, t]));

  return rows.map((r) => {
    const u = userMap.get(r.userId);
    const p = profileMap.get(r.userId);
    const lt = typeMap.get(r.leaveTypeId);
    const entitledDays = num(r.entitledDays);
    const pendingDays = num(r.pendingDays);
    const usedDays = num(r.usedDays);
    const remainingDays = roundDays(entitledDays - pendingDays - usedDays);

    return {
      id: r.id,
      userId: r.userId,
      employee: {
        userId: r.userId,
        name: u?.name ?? "Unknown",
        username: u?.username ?? null,
        employeeCode: p?.employeeCode ?? null,
        departmentId: p?.departmentId ?? null,
        departmentName: p?.departmentName ?? null,
      },
      leaveType: {
        id: r.leaveTypeId,
        code: lt?.code ?? "UNKNOWN",
        nameTh: lt?.nameTh ?? "Unknown",
        nameEn: lt?.nameEn ?? "Unknown",
        colorTag: lt?.colorTag ?? "default",
        deductsBalance: lt?.deductsBalance ?? true,
      },
      year: r.year,
      entitledDays,
      pendingDays,
      usedDays,
      remainingDays,
      entitledMinutes: r.entitledMinutes,
      pendingMinutes: r.pendingMinutes,
      usedMinutes: r.usedMinutes,
      remainingMinutes: r.entitledMinutes - r.pendingMinutes - r.usedMinutes,
      updatedAt: r.updatedAt.toISOString(),
    };
  });
}

export async function listLeaveBalances(params: {
  year: number;
  userId?: string;
  departmentId?: string;
}): Promise<LeaveBalanceItem[]> {
  const conditions = [eq(schema.leaveBalances.year, params.year)];
  if (params.userId) {
    conditions.push(eq(schema.leaveBalances.userId, params.userId));
  }
  if (params.departmentId) {
    const deptUsers = await db
      .select({ userId: schema.employeeProfiles.userId })
      .from(schema.employeeProfiles)
      .where(eq(schema.employeeProfiles.departmentId, params.departmentId));
    if (deptUsers.length === 0) return [];
    conditions.push(
      inArray(
        schema.leaveBalances.userId,
        deptUsers.map((d) => d.userId)
      )
    );
  }

  const rows = await db
    .select()
    .from(schema.leaveBalances)
    .where(and(...conditions))
    .orderBy(asc(schema.leaveBalances.userId));

  return hydrateBalances(rows);
}

export async function listBalanceAdjustments(
  balanceId: string
): Promise<LeaveBalanceAdjustmentItem[]> {
  const rows = await db
    .select({
      adj: schema.leaveBalanceAdjustments,
      actorName: schema.user.name,
    })
    .from(schema.leaveBalanceAdjustments)
    .leftJoin(
      schema.user,
      eq(schema.leaveBalanceAdjustments.actorUserId, schema.user.id)
    )
    .where(eq(schema.leaveBalanceAdjustments.balanceId, balanceId))
    .orderBy(desc(schema.leaveBalanceAdjustments.createdAt));

  return rows.map((r) => ({
    id: r.adj.id,
    balanceId: r.adj.balanceId,
    userId: r.adj.userId,
    leaveTypeId: r.adj.leaveTypeId,
    year: r.adj.year,
    deltaDays: num(r.adj.deltaDays),
    deltaMinutes: r.adj.deltaMinutes,
    reason: r.adj.reason,
    actorName: r.actorName ?? null,
    createdAt: r.adj.createdAt.toISOString(),
  }));
}

export async function allocateLeaveBalances(
  input: {
    year: number;
    leaveTypeId: string;
    entitledDays: number;
    userIds?: string[];
    reason: string;
  },
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<{ affectedCount: number }> {
  const [lt] = await db
    .select()
    .from(schema.leaveTypes)
    .where(eq(schema.leaveTypes.id, input.leaveTypeId))
    .limit(1);

  if (!lt) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Leave type not found",
    });
  }

  let targetUserIds = input.userIds?.filter(Boolean) ?? [];
  if (targetUserIds.length === 0) {
    const activeUsers = await db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.isActive, true));
    targetUserIds = activeUsers.map((u) => u.id);
  }

  const targetMinutes = daysToMinutes(input.entitledDays);

  await db.transaction(async (tx) => {
    for (const uid of targetUserIds) {
      const [existing] = await tx
        .select()
        .from(schema.leaveBalances)
        .where(
          and(
            eq(schema.leaveBalances.userId, uid),
            eq(schema.leaveBalances.leaveTypeId, input.leaveTypeId),
            eq(schema.leaveBalances.year, input.year)
          )
        )
        .limit(1);

      if (!existing) {
        const [inserted] = await tx
          .insert(schema.leaveBalances)
          .values({
            userId: uid,
            leaveTypeId: input.leaveTypeId,
            year: input.year,
            entitledDays: fmtDays(input.entitledDays),
            entitledMinutes: targetMinutes,
          })
          .returning();

        await tx.insert(schema.leaveBalanceAdjustments).values({
          balanceId: inserted!.id,
          userId: uid,
          leaveTypeId: input.leaveTypeId,
          year: input.year,
          deltaDays: fmtDays(input.entitledDays),
          deltaMinutes: targetMinutes,
          reason: input.reason,
          actorUserId,
        });
      } else {
        const prevDays = num(existing.entitledDays);
        const deltaDays = roundDays(input.entitledDays - prevDays);
        const deltaMinutes = targetMinutes - existing.entitledMinutes;
        if (deltaDays === 0 && deltaMinutes === 0) continue;

        const nextRemaining = roundDays(
          input.entitledDays - num(existing.pendingDays) - num(existing.usedDays)
        );
        if (nextRemaining < 0) {
          throw new AppError({
            statusCode: 400,
            code: ERROR_CODES.VALIDATION_ERROR,
            message: `Cannot set entitled days below used+pending balance for user ${uid}`,
          });
        }

        await tx
          .update(schema.leaveBalances)
          .set({
            entitledDays: fmtDays(input.entitledDays),
            entitledMinutes: targetMinutes,
            updatedAt: new Date(),
          })
          .where(eq(schema.leaveBalances.id, existing.id));

        await tx.insert(schema.leaveBalanceAdjustments).values({
          balanceId: existing.id,
          userId: uid,
          leaveTypeId: input.leaveTypeId,
          year: input.year,
          deltaDays: fmtDays(deltaDays),
          deltaMinutes,
          reason: input.reason,
          actorUserId,
        });
      }
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "leave.balance.allocate",
      resourceType: "leave_balance",
      resourceId: input.leaveTypeId,
      summary: `Allocated ${input.entitledDays} days of ${lt.code} for ${targetUserIds.length} employee(s) (${input.year})`,
      metadata: {
        year: input.year,
        leaveTypeCode: lt.code,
        entitledDays: input.entitledDays,
        count: targetUserIds.length,
        reason: input.reason,
      },
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });
  });

  return { affectedCount: targetUserIds.length };
}

export async function adjustLeaveBalance(
  balanceId: string,
  input: { deltaDays: number; reason: string },
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<LeaveBalanceItem> {
  const updatedRow = await db.transaction(async (tx) => {
    const locked = await tx.execute(
      sql`SELECT * FROM leave_balances WHERE id = ${balanceId} FOR UPDATE`
    );
    const row = locked[0] as
      | {
          id: string;
          user_id: string;
          leave_type_id: string;
          year: number;
          entitled_days: string;
          pending_days: string;
          used_days: string;
          entitled_minutes: number;
          pending_minutes: number;
          used_minutes: number;
        }
      | undefined;

    if (!row) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "Leave balance not found",
      });
    }

    const nextEntitledDays = roundDays(num(row.entitled_days) + input.deltaDays);
    const deltaMinutes = daysToMinutes(input.deltaDays);
    const nextEntitledMinutes = row.entitled_minutes + deltaMinutes;
    const nextRemaining = roundDays(
      nextEntitledDays - num(row.pending_days) - num(row.used_days)
    );

    if (nextRemaining < 0) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message:
          "ไม่สามารถปรับลดโควตาจนยอดคงเหลือติดลบได้ (Resulting balance cannot be negative)",
      });
    }

    const [updated] = await tx
      .update(schema.leaveBalances)
      .set({
        entitledDays: fmtDays(nextEntitledDays),
        entitledMinutes: nextEntitledMinutes,
        updatedAt: new Date(),
      })
      .where(eq(schema.leaveBalances.id, balanceId))
      .returning();

    await tx.insert(schema.leaveBalanceAdjustments).values({
      balanceId,
      userId: row.user_id,
      leaveTypeId: row.leave_type_id,
      year: row.year,
      deltaDays: fmtDays(input.deltaDays),
      deltaMinutes,
      reason: input.reason,
      actorUserId,
    });

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "leave.balance.adjust",
      resourceType: "leave_balance",
      resourceId: balanceId,
      summary: `Adjusted leave balance by ${input.deltaDays >= 0 ? "+" : ""}${input.deltaDays} days`,
      metadata: {
        userId: row.user_id,
        leaveTypeId: row.leave_type_id,
        year: row.year,
        deltaDays: input.deltaDays,
        reason: input.reason,
      },
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });

    return updated!;
  });

  return (await hydrateBalances([updatedRow]))[0]!;
}

// =============================================================================
// Colleagues Helper (for Handover Person Picker)
// =============================================================================

export async function listActiveColleagues(excludeUserId: string) {
  const rows = await db
    .select({
      userId: schema.user.id,
      name: schema.user.name,
      employeeCode: schema.employeeProfiles.employeeCode,
      departmentName: schema.departments.name,
    })
    .from(schema.user)
    .leftJoin(
      schema.employeeProfiles,
      eq(schema.employeeProfiles.userId, schema.user.id)
    )
    .leftJoin(
      schema.departments,
      eq(schema.employeeProfiles.departmentId, schema.departments.id)
    )
    .where(and(eq(schema.user.isActive, true), ne(schema.user.id, excludeUserId)))
    .orderBy(asc(schema.user.name));

  return rows.map((r) => ({
    userId: r.userId,
    name: r.name,
    employeeCode: r.employeeCode ?? null,
    departmentName: r.departmentName ?? null,
  }));
}

// =============================================================================
// Duration Preview & Validation Helpers
// =============================================================================

async function loadHolidayMapForRange(
  startDate: string,
  endDate: string
): Promise<Map<string, string>> {
  const rows = await db
    .select()
    .from(schema.companyHolidays)
    .where(
      and(
        eq(schema.companyHolidays.isActive, true),
        gte(schema.companyHolidays.holidayDate, startDate),
        lte(schema.companyHolidays.holidayDate, endDate)
      )
    );
  return new Map(rows.map((h) => [h.holidayDate, h.nameTh]));
}

async function findMatchingBlackouts(params: {
  startDate: string;
  endDate: string;
  leaveTypeId: string;
  departmentId: string | null;
}) {
  const rows = await db
    .select()
    .from(schema.leaveBlackoutPeriods)
    .where(
      and(
        eq(schema.leaveBlackoutPeriods.isActive, true),
        lte(schema.leaveBlackoutPeriods.startDate, params.endDate),
        gte(schema.leaveBlackoutPeriods.endDate, params.startDate)
      )
    );

  return rows
    .filter((b) => {
      if (b.departmentId && b.departmentId !== params.departmentId) return false;
      const restricted = b.restrictedLeaveTypeIds ?? [];
      if (restricted.length > 0 && !restricted.includes(params.leaveTypeId)) {
        return false;
      }
      return true;
    })
    .map((b) => ({
      id: b.id,
      name: b.name,
      startDate: b.startDate,
      endDate: b.endDate,
      enforcementMode: b.enforcementMode as "WARN" | "BLOCK",
    }));
}

function assertLeaveTimingPolicy(
  lt: typeof schema.leaveTypes.$inferSelect,
  startDate: string
): void {
  const todayBangkok = getBangkokWorkDate();
  const daysUntilStart = diffCalendarDays(todayBangkok, startDate);

  if (daysUntilStart < 0) {
    if (!lt.allowRetroactive) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `ประเภทการลา "${lt.nameTh}" ไม่อนุญาตให้ยื่นลาย้อนหลัง`,
      });
    }
    if (
      lt.maxRetroactiveDays !== null &&
      Math.abs(daysUntilStart) > lt.maxRetroactiveDays
    ) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `ประเภทการลา "${lt.nameTh}" ยื่นลาย้อนหลังได้ไม่เกิน ${lt.maxRetroactiveDays} วัน`,
      });
    }
    return;
  }

  if (daysUntilStart > 0) {
    if (!lt.allowAdvanceLeave) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `ประเภทการลา "${lt.nameTh}" ไม่อนุญาตให้ยื่นลาล่วงหน้า`,
      });
    }
    if (lt.maxAdvanceDays !== null && daysUntilStart > lt.maxAdvanceDays) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `ประเภทการลา "${lt.nameTh}" ยื่นลาล่วงหน้าได้ไม่เกิน ${lt.maxAdvanceDays} วัน`,
      });
    }
  }

  if (lt.minNoticeDays > 0 && daysUntilStart < lt.minNoticeDays) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `ประเภทการลา "${lt.nameTh}" ต้องยื่นล่วงหน้าอย่างน้อย ${lt.minNoticeDays} วัน`,
    });
  }
}

export async function previewLeaveDuration(
  actor: AuthUserProfile,
  input: {
    leaveTypeId: string;
    durationType: LeaveDurationType;
    startDate: string;
    endDate: string;
    halfDayPeriod?: "MORNING" | "AFTERNOON" | null;
    startTime?: string | null;
    endTime?: string | null;
  }
): Promise<LeaveDurationPreviewResult> {
  const [lt] = await db
    .select()
    .from(schema.leaveTypes)
    .where(
      and(
        eq(schema.leaveTypes.id, input.leaveTypeId),
        eq(schema.leaveTypes.isActive, true)
      )
    )
    .limit(1);

  if (!lt) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Leave type not found or inactive",
    });
  }

  if (
    (input.durationType === "FULL_DAY" && !lt.allowFullDay) ||
    (input.durationType === "HALF_DAY" && !lt.allowHalfDay) ||
    (input.durationType === "HOURLY" && !lt.allowHourly)
  ) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `ประเภทการลา "${lt.nameTh}" ไม่อนุญาตให้ลาแบบ ${input.durationType}`,
    });
  }

  assertLeaveTimingPolicy(lt, input.startDate);

  const holidays = await loadHolidayMapForRange(input.startDate, input.endDate);
  let calc: ReturnType<typeof calculateLeaveDuration>;
  try {
    calc = calculateLeaveDuration({
      durationType: input.durationType,
      startDate: input.startDate,
      endDate: input.endDate,
      halfDayPeriod: input.halfDayPeriod ?? null,
      startTime: input.startTime ?? null,
      endTime: input.endTime ?? null,
      holidays,
    });
  } catch (err) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: err instanceof Error ? err.message : "Invalid leave duration",
    });
  }

  const departmentId = actor.employeeProfile?.department?.id ?? null;
  const blackoutWarnings = await findMatchingBlackouts({
    startDate: input.startDate,
    endDate: input.endDate,
    leaveTypeId: lt.id,
    departmentId,
  });

  const attachmentRequired =
    lt.requiresAttachment ||
    (lt.attachmentRequiredAfterDays !== null &&
      calc.totalDays >= num(lt.attachmentRequiredAfterDays));

  const year = getBangkokYear(input.startDate);
  let currentRemainingDays: number | null = null;
  let projectedRemainingDays: number | null = null;
  let sufficient = true;

  if (lt.deductsBalance) {
    const [bal] = await db
      .select()
      .from(schema.leaveBalances)
      .where(
        and(
          eq(schema.leaveBalances.userId, actor.id),
          eq(schema.leaveBalances.leaveTypeId, lt.id),
          eq(schema.leaveBalances.year, year)
        )
      )
      .limit(1);

    currentRemainingDays = bal
      ? roundDays(
          num(bal.entitledDays) - num(bal.pendingDays) - num(bal.usedDays)
        )
      : 0;
    projectedRemainingDays = roundDays(currentRemainingDays - calc.totalDays);
    sufficient = projectedRemainingDays >= 0;
  }

  return {
    totalDays: calc.totalDays,
    totalMinutes: calc.totalMinutes,
    workdaysCount: calc.workdaysCount,
    excludedDaysCount: calc.excludedDaysCount,
    breakdown: calc.breakdown,
    blackoutWarnings,
    attachmentRequired,
    handoverRequired: lt.requiresHandoverPerson,
    balanceImpact: {
      deductsBalance: lt.deductsBalance,
      currentRemainingDays,
      projectedRemainingDays,
      sufficient,
    },
  };
}

// =============================================================================
// Leave Requests Hydration & Lifecycle (Atomic Transactions)
// =============================================================================

async function hydrateLeaveRequests(
  rows: Array<typeof schema.leaveRequests.$inferSelect>
): Promise<LeaveRequestItem[]> {
  if (rows.length === 0) return [];

  const reqIds = rows.map((r) => r.id);
  const userIds = Array.from(
    new Set(
      rows
        .flatMap((r) => [r.userId, r.handoverUserId, r.decidedByUserId])
        .filter((v): v is string => Boolean(v))
    )
  );
  const typeIds = Array.from(new Set(rows.map((r) => r.leaveTypeId)));

  const [users, profiles, types, attachments, approvals] = await Promise.all([
    db
      .select({
        id: schema.user.id,
        name: schema.user.name,
        username: schema.user.username,
      })
      .from(schema.user)
      .where(inArray(schema.user.id, userIds)),
    db
      .select({
        userId: schema.employeeProfiles.userId,
        employeeCode: schema.employeeProfiles.employeeCode,
        departmentId: schema.employeeProfiles.departmentId,
        departmentName: schema.departments.name,
      })
      .from(schema.employeeProfiles)
      .leftJoin(
        schema.departments,
        eq(schema.employeeProfiles.departmentId, schema.departments.id)
      )
      .where(inArray(schema.employeeProfiles.userId, userIds)),
    db
      .select()
      .from(schema.leaveTypes)
      .where(inArray(schema.leaveTypes.id, typeIds)),
    db
      .select({
        att: schema.leaveAttachments,
        storage: schema.storageObjects,
      })
      .from(schema.leaveAttachments)
      .innerJoin(
        schema.storageObjects,
        eq(schema.leaveAttachments.storageObjectId, schema.storageObjects.id)
      )
      .where(inArray(schema.leaveAttachments.leaveRequestId, reqIds)),
    db
      .select({
        action: schema.approvalActions,
        approverName: schema.user.name,
      })
      .from(schema.approvalActions)
      .leftJoin(
        schema.user,
        eq(schema.approvalActions.approverId, schema.user.id)
      )
      .where(
        and(
          eq(schema.approvalActions.requestType, "LEAVE"),
          inArray(schema.approvalActions.requestId, reqIds)
        )
      )
      .orderBy(asc(schema.approvalActions.actedAt)),
  ]);

  const userMap = new Map(users.map((u) => [u.id, u]));
  const profileMap = new Map(profiles.map((p) => [p.userId, p]));
  const typeMap = new Map(types.map((t) => [t.id, t]));

  const attMap = new Map<string, LeaveAttachmentItem[]>();
  for (const row of attachments) {
    const arr = attMap.get(row.att.leaveRequestId) ?? [];
    arr.push({
      id: row.att.id,
      leaveRequestId: row.att.leaveRequestId,
      storageObjectId: row.att.storageObjectId,
      originalFileName: row.att.originalFileName,
      mimeType: row.storage.mimeType,
      byteSize: row.storage.byteSize,
      createdAt: row.att.createdAt.toISOString(),
    });
    attMap.set(row.att.leaveRequestId, arr);
  }

  const appMap = new Map<string, LeaveRequestItem["approvalHistory"]>();
  for (const row of approvals) {
    const arr = appMap.get(row.action.requestId) ?? [];
    arr.push({
      id: row.action.id,
      requestType: row.action.requestType,
      requestId: row.action.requestId,
      stepOrder: row.action.stepOrder,
      approverId: row.action.approverId,
      approverName: row.approverName ?? null,
      decision: row.action.decision,
      comment: row.action.comment,
      actedAt: row.action.actedAt.toISOString(),
    });
    appMap.set(row.action.requestId, arr);
  }

  return rows.map((r) => {
    const u = userMap.get(r.userId);
    const p = profileMap.get(r.userId);
    const lt = typeMap.get(r.leaveTypeId);
    const handoverUser = r.handoverUserId ? userMap.get(r.handoverUserId) : null;
    const handoverProfile = r.handoverUserId
      ? profileMap.get(r.handoverUserId)
      : null;
    const decidedBy = r.decidedByUserId ? userMap.get(r.decidedByUserId) : null;

    return {
      id: r.id,
      userId: r.userId,
      employee: {
        userId: r.userId,
        name: u?.name ?? "Unknown",
        username: u?.username ?? null,
        employeeCode: p?.employeeCode ?? null,
        departmentId: p?.departmentId ?? null,
        departmentName: p?.departmentName ?? null,
      },
      leaveType: {
        id: r.leaveTypeId,
        code: lt?.code ?? "UNKNOWN",
        nameTh: lt?.nameTh ?? "Unknown",
        nameEn: lt?.nameEn ?? "Unknown",
        colorTag: lt?.colorTag ?? "default",
        isPaid: lt?.isPaid ?? true,
        deductsBalance: lt?.deductsBalance ?? true,
      },
      year: r.year,
      durationType: r.durationType as LeaveDurationType,
      startDate: r.startDate,
      endDate: r.endDate,
      halfDayPeriod: (r.halfDayPeriod as "MORNING" | "AFTERNOON" | null) ?? null,
      startTime: r.startTime,
      endTime: r.endTime,
      totalDays: num(r.totalDays),
      totalMinutes: r.totalMinutes,
      reason: r.reason,
      handoverEmployee: handoverUser
        ? {
            userId: handoverUser.id,
            name: handoverUser.name,
            employeeCode: handoverProfile?.employeeCode ?? null,
          }
        : null,
      handoverNotes: r.handoverNotes,
      blackoutAcknowledged: r.blackoutAcknowledged,
      status: r.status as LeaveRequestStatus,
      decidedByName: decidedBy?.name ?? null,
      decidedAt: r.decidedAt ? r.decidedAt.toISOString() : null,
      decisionComment: r.decisionComment,
      cancelledAt: r.cancelledAt ? r.cancelledAt.toISOString() : null,
      attachments: attMap.get(r.id) ?? [],
      approvalHistory: appMap.get(r.id) ?? [],
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  });
}

async function notifyApproversOfNewLeave(
  requester: AuthUserProfile,
  leaveTypeNameTh: string,
  startDate: string,
  endDate: string,
  totalDays: number
) {
  const isElevatedRequester = requester.roles.some(
    (r) => r.code === "HR" || r.code === "MANAGER"
  );
  const targetRoleCodes = isElevatedRequester
    ? ["ADMIN", "SUPER_ADMIN"]
    : ["HR", "MANAGER", "ADMIN", "SUPER_ADMIN"];

  const approverRows = await db
    .select({
      userId: schema.userRoles.userId,
      roleCode: schema.roles.code,
      departmentId: schema.employeeProfiles.departmentId,
    })
    .from(schema.userRoles)
    .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
    .leftJoin(
      schema.employeeProfiles,
      eq(schema.employeeProfiles.userId, schema.userRoles.userId)
    )
    .where(inArray(schema.roles.code, targetRoleCodes));

  const requesterDeptId = requester.employeeProfile?.department?.id ?? null;
  const uniqueApprovers = Array.from(
    new Set(
      approverRows
        .filter((a) => {
          if (a.userId === requester.id) return false;
          // Department managers only receive notifications for their own department
          if (a.roleCode === "MANAGER") {
            return Boolean(requesterDeptId && a.departmentId === requesterDeptId);
          }
          return true;
        })
        .map((a) => a.userId)
    )
  );

  if (uniqueApprovers.length === 0) return;

  const dateText = startDate === endDate ? startDate : `${startDate} - ${endDate}`;
  await db.insert(schema.notifications).values(
    uniqueApprovers.map((uid) => ({
      recipientUserId: uid,
      type: "LEAVE_REQUEST",
      title: `ใบลาใหม่รออนุมัติ: ${requester.name}`,
      body: `${leaveTypeNameTh} (${totalDays} วัน) วันที่ ${dateText}`,
      link: "/operations/leaves",
    }))
  );
}

export async function createLeaveRequest(
  actor: AuthUserProfile,
  input: {
    leaveTypeId: string;
    durationType: LeaveDurationType;
    startDate: string;
    endDate: string;
    halfDayPeriod?: "MORNING" | "AFTERNOON" | null;
    startTime?: string | null;
    endTime?: string | null;
    reason: string;
    handoverUserId?: string | null;
    handoverNotes?: string | null;
    blackoutAcknowledged?: boolean;
  },
  reqMeta: RequestMeta
): Promise<LeaveRequestItem> {
  const [lt] = await db
    .select()
    .from(schema.leaveTypes)
    .where(
      and(
        eq(schema.leaveTypes.id, input.leaveTypeId),
        eq(schema.leaveTypes.isActive, true)
      )
    )
    .limit(1);

  if (!lt) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Leave type not found or inactive",
    });
  }

  // 1. Notice, advance & retroactive policy checks
  assertLeaveTimingPolicy(lt, input.startDate);

  // 2. Handover person validation
  if (lt.requiresHandoverPerson && !input.handoverUserId) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `ประเภทการลา "${lt.nameTh}" จำเป็นต้องระบุผู้รับผิดชอบงานแทน`,
    });
  }
  if (input.handoverUserId && input.handoverUserId === actor.id) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "ไม่สามารถระบุตนเองเป็นผู้รับงานแทนได้",
    });
  }

  // 3. Preview duration, blackouts, and balance
  const preview = await previewLeaveDuration(actor, input);

  const canOverrideBlock = actor.permissions.includes(
    PERMISSIONS.LEAVE_POLICY_MANAGE
  );
  const blockingBlackout = preview.blackoutWarnings.find(
    (b) => b.enforcementMode === "BLOCK"
  );
  if (blockingBlackout && !canOverrideBlock) {
    throw new AppError({
      statusCode: 422,
      code: ERROR_CODES.FORBIDDEN,
      message: `ไม่สามารถยื่นลาได้ เนื่องจากอยู่ในช่วงห้ามลา "${blockingBlackout.name}" (${blockingBlackout.startDate} – ${blockingBlackout.endDate})`,
    });
  }
  if (
    preview.blackoutWarnings.length > 0 &&
    !blockingBlackout &&
    !input.blackoutAcknowledged
  ) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "กรุณายืนยันรับทราบคำเตือนช่วงเวลาจำกัดการลาก่อนส่งใบลา",
    });
  }

  // 4. Overlap check against existing PENDING / APPROVED requests
  const existingRequests = await db
    .select()
    .from(schema.leaveRequests)
    .where(
      and(
        eq(schema.leaveRequests.userId, actor.id),
        inArray(schema.leaveRequests.status, ["PENDING", "APPROVED"]),
        lte(schema.leaveRequests.startDate, input.endDate),
        gte(schema.leaveRequests.endDate, input.startDate)
      )
    );

  for (const ex of existingRequests) {
    const overlaps = doLeaveIntervalsOverlap(
      {
        durationType: input.durationType,
        startDate: input.startDate,
        endDate: input.endDate,
        halfDayPeriod: input.halfDayPeriod ?? null,
        startTime: input.startTime ?? null,
        endTime: input.endTime ?? null,
      },
      {
        durationType: ex.durationType as LeaveDurationType,
        startDate: ex.startDate,
        endDate: ex.endDate,
        halfDayPeriod: (ex.halfDayPeriod as "MORNING" | "AFTERNOON" | null) ?? null,
        startTime: ex.startTime,
        endTime: ex.endTime,
      }
    );
    if (overlaps) {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message: `ช่วงวันหรือเวลาที่ขอลาซ้อนทับกับใบลาเดิม (${ex.startDate}${ex.endDate !== ex.startDate ? ` ถึง ${ex.endDate}` : ""})`,
      });
    }
  }

  // 5. Attendance conflict check: block FULL_DAY leave if already checked in on any requested date
  if (input.durationType === "FULL_DAY") {
    const dates = enumerateDatesInRange(input.startDate, input.endDate);
    const existingAtt = await db
      .select({ workDate: schema.attendanceRecords.workDate })
      .from(schema.attendanceRecords)
      .where(
        and(
          eq(schema.attendanceRecords.userId, actor.id),
          inArray(schema.attendanceRecords.workDate, dates)
        )
      )
      .limit(1);

    if (existingAtt[0]) {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message: `ไม่สามารถยื่นลาเต็มวันในวันที่ ${existingAtt[0].workDate} ได้ เนื่องจากมีการลงเวลาเข้างานแล้ว (กรุณาใช้การลาครึ่งวันหรือรายชั่วโมง)`,
      });
    }
  }

  const year = getBangkokYear(input.startDate);

  // 6. Atomic transaction: lock balance row FOR UPDATE, reserve pending, insert leave request
  const inserted = await db.transaction(async (tx) => {
    if (lt.deductsBalance) {
      const locked = await tx.execute(
        sql`SELECT * FROM leave_balances WHERE user_id = ${actor.id} AND leave_type_id = ${lt.id} AND year = ${year} FOR UPDATE`
      );
      const bal = locked[0] as
        | {
            id: string;
            entitled_days: string;
            pending_days: string;
            used_days: string;
            entitled_minutes: number;
            pending_minutes: number;
            used_minutes: number;
          }
        | undefined;

      if (!bal) {
        throw new AppError({
          statusCode: 400,
          code: ERROR_CODES.VALIDATION_ERROR,
          message: `ยังไม่ได้รับการจัดสรรโควตา "${lt.nameTh}" สำหรับปี ${year} กรุณาติดต่อฝ่ายบุคคล (HR)`,
        });
      }

      const remaining = roundDays(
        num(bal.entitled_days) - num(bal.pending_days) - num(bal.used_days)
      );
      if (remaining < preview.totalDays) {
        throw new AppError({
          statusCode: 400,
          code: ERROR_CODES.VALIDATION_ERROR,
          message: `วันลาคงเหลือไม่เพียงพอ (คงเหลือ ${remaining} วัน, ขอลา ${preview.totalDays} วัน)`,
        });
      }

      const nextPendingDays = roundDays(num(bal.pending_days) + preview.totalDays);
      const nextPendingMinutes = bal.pending_minutes + preview.totalMinutes;

      await tx
        .update(schema.leaveBalances)
        .set({
          pendingDays: fmtDays(nextPendingDays),
          pendingMinutes: nextPendingMinutes,
          updatedAt: new Date(),
        })
        .where(eq(schema.leaveBalances.id, bal.id));
    }

    const [created] = await tx
      .insert(schema.leaveRequests)
      .values({
        userId: actor.id,
        leaveTypeId: lt.id,
        year,
        durationType: input.durationType,
        startDate: input.startDate,
        endDate: input.endDate,
        halfDayPeriod: input.halfDayPeriod ?? null,
        startTime: input.startTime ?? null,
        endTime: input.endTime ?? null,
        totalDays: fmtDays(preview.totalDays),
        totalMinutes: preview.totalMinutes,
        reason: input.reason,
        handoverUserId: input.handoverUserId ?? null,
        handoverNotes: input.handoverNotes ?? null,
        blackoutAcknowledged: Boolean(input.blackoutAcknowledged),
        status: "PENDING",
      })
      .returning();

    await tx.insert(schema.auditLogs).values({
      actorUserId: actor.id,
      action: "leave.request.create",
      resourceType: "leave_request",
      resourceId: created!.id,
      summary: `Submitted ${lt.code} leave (${preview.totalDays}d: ${input.startDate}..${input.endDate})`,
      metadata: {
        leaveTypeCode: lt.code,
        durationType: input.durationType,
        totalDays: preview.totalDays,
      },
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });

    return created!;
  });

  // Notify HR/Approvers best-effort
  await notifyApproversOfNewLeave(
    actor,
    lt.nameTh,
    input.startDate,
    input.endDate,
    preview.totalDays
  ).catch(() => {});

  return (await hydrateLeaveRequests([inserted]))[0]!;
}

async function assertCanApproveOrReject(
  actor: AuthUserProfile,
  targetUserId: string
): Promise<void> {
  if (actor.id === targetUserId) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "ไม่สามารถอนุมัติหรือปฏิเสธใบลาของตนเองได้ (Self-approval is blocked)",
    });
  }

  const isAdmin = actor.roles.some(
    (r) => r.code === "ADMIN" || r.code === "SUPER_ADMIN"
  );
  if (isAdmin) return;

  // Check if requester is HR or MANAGER -> must escalate to ADMIN/SUPER_ADMIN
  const targetRoles = await db
    .select({ code: schema.roles.code })
    .from(schema.userRoles)
    .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
    .where(eq(schema.userRoles.userId, targetUserId));

  const requesterIsElevated = targetRoles.some(
    (r) =>
      r.code === "HR" ||
      r.code === "MANAGER" ||
      r.code === "ADMIN" ||
      r.code === "SUPER_ADMIN"
  );

  if (requesterIsElevated) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message:
        "ใบลาของระดับผู้จัดการ/HR ต้องได้รับการอนุมัติจาก ADMIN หรือ SUPER_ADMIN เท่านั้น",
    });
  }

  // Enforce department isolation when approver only has department-level leave scope
  const hasAllScope = actor.permissions.includes(PERMISSIONS.LEAVE_VIEW_ALL);
  if (!hasAllScope) {
    const actorDeptId = actor.employeeProfile?.department?.id ?? null;
    const [targetProfile] = await db
      .select({ departmentId: schema.employeeProfiles.departmentId })
      .from(schema.employeeProfiles)
      .where(eq(schema.employeeProfiles.userId, targetUserId))
      .limit(1);

    if (!actorDeptId || targetProfile?.departmentId !== actorDeptId) {
      throw new AppError({
        statusCode: 403,
        code: ERROR_CODES.FORBIDDEN,
        message: "คุณสามารถอนุมัติหรือปฏิเสธใบลาได้เฉพาะพนักงานในแผนกของตนเองเท่านั้น",
      });
    }
  }
}

export async function approveLeaveRequest(
  requestId: string,
  actor: AuthUserProfile,
  comment: string | null,
  reqMeta: RequestMeta
): Promise<LeaveRequestItem> {
  const updated = await db.transaction(async (tx) => {
    const [req] = await tx
      .select()
      .from(schema.leaveRequests)
      .where(eq(schema.leaveRequests.id, requestId))
      .limit(1);

    if (!req) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "Leave request not found",
      });
    }
    if (req.status !== "PENDING") {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message: `Cannot approve leave request in status "${req.status}"`,
      });
    }

    await assertCanApproveOrReject(actor, req.userId);

    const [lt] = await tx
      .select()
      .from(schema.leaveTypes)
      .where(eq(schema.leaveTypes.id, req.leaveTypeId))
      .limit(1);

    if (lt?.deductsBalance) {
      const locked = await tx.execute(
        sql`SELECT * FROM leave_balances WHERE user_id = ${req.userId} AND leave_type_id = ${req.leaveTypeId} AND year = ${req.year} FOR UPDATE`
      );
      const bal = locked[0] as
        | {
            id: string;
            pending_days: string;
            used_days: string;
            pending_minutes: number;
            used_minutes: number;
          }
        | undefined;

      if (bal) {
        const reqDays = num(req.totalDays);
        const nextPendingDays = Math.max(
          0,
          roundDays(num(bal.pending_days) - reqDays)
        );
        const nextUsedDays = roundDays(num(bal.used_days) + reqDays);
        const nextPendingMin = Math.max(0, bal.pending_minutes - req.totalMinutes);
        const nextUsedMin = bal.used_minutes + req.totalMinutes;

        await tx
          .update(schema.leaveBalances)
          .set({
            pendingDays: fmtDays(nextPendingDays),
            usedDays: fmtDays(nextUsedDays),
            pendingMinutes: nextPendingMin,
            usedMinutes: nextUsedMin,
            updatedAt: new Date(),
          })
          .where(eq(schema.leaveBalances.id, bal.id));
      }
    }

    const now = new Date();
    const [saved] = await tx
      .update(schema.leaveRequests)
      .set({
        status: "APPROVED",
        decidedByUserId: actor.id,
        decidedAt: now,
        decisionComment: comment,
        updatedAt: now,
      })
      .where(eq(schema.leaveRequests.id, requestId))
      .returning();

    await tx.insert(schema.approvalActions).values({
      requestType: "LEAVE",
      requestId,
      stepOrder: 1,
      approverId: actor.id,
      decision: "APPROVED",
      comment,
      actedAt: now,
    });

    await tx.insert(schema.auditLogs).values({
      actorUserId: actor.id,
      action: "leave.request.approve",
      resourceType: "leave_request",
      resourceId: requestId,
      summary: `Approved leave request (${req.totalDays}d: ${req.startDate}..${req.endDate})`,
      metadata: { targetUserId: req.userId, comment },
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });

    await tx.insert(schema.notifications).values({
      recipientUserId: req.userId,
      type: "LEAVE_APPROVED",
      title: "ใบลาได้รับการอนุมัติแล้ว",
      body: `${lt?.nameTh ?? "การลา"} วันที่ ${req.startDate}${req.endDate !== req.startDate ? ` - ${req.endDate}` : ""} (${req.totalDays} วัน) ได้รับการอนุมัติแล้ว`,
      link: "/m/leave",
    });

    return saved!;
  });

  return (await hydrateLeaveRequests([updated]))[0]!;
}

export async function rejectLeaveRequest(
  requestId: string,
  actor: AuthUserProfile,
  comment: string,
  reqMeta: RequestMeta
): Promise<LeaveRequestItem> {
  const updated = await db.transaction(async (tx) => {
    const [req] = await tx
      .select()
      .from(schema.leaveRequests)
      .where(eq(schema.leaveRequests.id, requestId))
      .limit(1);

    if (!req) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "Leave request not found",
      });
    }
    if (req.status !== "PENDING") {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message: `Cannot reject leave request in status "${req.status}"`,
      });
    }

    await assertCanApproveOrReject(actor, req.userId);

    const [lt] = await tx
      .select()
      .from(schema.leaveTypes)
      .where(eq(schema.leaveTypes.id, req.leaveTypeId))
      .limit(1);

    if (lt?.deductsBalance) {
      const locked = await tx.execute(
        sql`SELECT * FROM leave_balances WHERE user_id = ${req.userId} AND leave_type_id = ${req.leaveTypeId} AND year = ${req.year} FOR UPDATE`
      );
      const bal = locked[0] as
        | { id: string; pending_days: string; pending_minutes: number }
        | undefined;

      if (bal) {
        const nextPendingDays = Math.max(
          0,
          roundDays(num(bal.pending_days) - num(req.totalDays))
        );
        const nextPendingMin = Math.max(0, bal.pending_minutes - req.totalMinutes);
        await tx
          .update(schema.leaveBalances)
          .set({
            pendingDays: fmtDays(nextPendingDays),
            pendingMinutes: nextPendingMin,
            updatedAt: new Date(),
          })
          .where(eq(schema.leaveBalances.id, bal.id));
      }
    }

    const now = new Date();
    const [saved] = await tx
      .update(schema.leaveRequests)
      .set({
        status: "REJECTED",
        decidedByUserId: actor.id,
        decidedAt: now,
        decisionComment: comment,
        updatedAt: now,
      })
      .where(eq(schema.leaveRequests.id, requestId))
      .returning();

    await tx.insert(schema.approvalActions).values({
      requestType: "LEAVE",
      requestId,
      stepOrder: 1,
      approverId: actor.id,
      decision: "REJECTED",
      comment,
      actedAt: now,
    });

    await tx.insert(schema.auditLogs).values({
      actorUserId: actor.id,
      action: "leave.request.reject",
      resourceType: "leave_request",
      resourceId: requestId,
      summary: `Rejected leave request (${req.startDate}..${req.endDate})`,
      metadata: { targetUserId: req.userId, comment },
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });

    await tx.insert(schema.notifications).values({
      recipientUserId: req.userId,
      type: "LEAVE_REJECTED",
      title: "ใบลาไม่ได้รับการอนุมัติ",
      body: `${lt?.nameTh ?? "การลา"} วันที่ ${req.startDate}: ${comment}`,
      link: "/m/leave",
    });

    return saved!;
  });

  return (await hydrateLeaveRequests([updated]))[0]!;
}

export async function cancelLeaveRequest(
  requestId: string,
  actor: AuthUserProfile,
  comment: string | null,
  reqMeta: RequestMeta
): Promise<LeaveRequestItem> {
  const updated = await db.transaction(async (tx) => {
    const [req] = await tx
      .select()
      .from(schema.leaveRequests)
      .where(eq(schema.leaveRequests.id, requestId))
      .limit(1);

    if (!req) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "Leave request not found",
      });
    }

    if (req.status !== "PENDING" && req.status !== "APPROVED") {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message: `Cannot cancel leave request in status "${req.status}"`,
      });
    }

    const isOwner = req.userId === actor.id;
    const isApprover =
      actor.roles.some((r) => r.code === "SUPER_ADMIN") ||
      actor.permissions.includes(PERMISSIONS.LEAVE_APPROVE);

    if (!isOwner && !isApprover) {
      throw new AppError({
        statusCode: 403,
        code: ERROR_CODES.FORBIDDEN,
        message: "You do not have permission to cancel this leave request",
      });
    }

    const todayBangkok = getBangkokWorkDate();
    if (req.status === "APPROVED" && req.startDate <= todayBangkok && !isApprover) {
      throw new AppError({
        statusCode: 403,
        code: ERROR_CODES.FORBIDDEN,
        message:
          "ใบลาที่อนุมัติและเริ่มวันลาแล้ว ต้องให้ฝ่ายบุคคล/ผู้จัดการเป็นผู้ยกเลิกเท่านั้น",
      });
    }

    const [lt] = await tx
      .select()
      .from(schema.leaveTypes)
      .where(eq(schema.leaveTypes.id, req.leaveTypeId))
      .limit(1);

    if (lt?.deductsBalance) {
      const locked = await tx.execute(
        sql`SELECT * FROM leave_balances WHERE user_id = ${req.userId} AND leave_type_id = ${req.leaveTypeId} AND year = ${req.year} FOR UPDATE`
      );
      const bal = locked[0] as
        | {
            id: string;
            pending_days: string;
            used_days: string;
            pending_minutes: number;
            used_minutes: number;
          }
        | undefined;

      if (bal) {
        if (req.status === "PENDING") {
          await tx
            .update(schema.leaveBalances)
            .set({
              pendingDays: fmtDays(
                Math.max(0, roundDays(num(bal.pending_days) - num(req.totalDays)))
              ),
              pendingMinutes: Math.max(0, bal.pending_minutes - req.totalMinutes),
              updatedAt: new Date(),
            })
            .where(eq(schema.leaveBalances.id, bal.id));
        } else {
          await tx
            .update(schema.leaveBalances)
            .set({
              usedDays: fmtDays(
                Math.max(0, roundDays(num(bal.used_days) - num(req.totalDays)))
              ),
              usedMinutes: Math.max(0, bal.used_minutes - req.totalMinutes),
              updatedAt: new Date(),
            })
            .where(eq(schema.leaveBalances.id, bal.id));
        }
      }
    }

    const now = new Date();
    const [saved] = await tx
      .update(schema.leaveRequests)
      .set({
        status: "CANCELLED",
        cancelledAt: now,
        cancelledByUserId: actor.id,
        updatedAt: now,
      })
      .where(eq(schema.leaveRequests.id, requestId))
      .returning();

    await tx.insert(schema.approvalActions).values({
      requestType: "LEAVE",
      requestId,
      stepOrder: 1,
      approverId: actor.id,
      decision: "CANCELLED",
      comment,
      actedAt: now,
    });

    await tx.insert(schema.auditLogs).values({
      actorUserId: actor.id,
      action: "leave.request.cancel",
      resourceType: "leave_request",
      resourceId: requestId,
      summary: `Cancelled ${req.status} leave request (${req.startDate}..${req.endDate})`,
      metadata: { previousStatus: req.status, comment },
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });

    return saved!;
  });

  return (await hydrateLeaveRequests([updated]))[0]!;
}

export async function listLeaveRequests(params: {
  actor: AuthUserProfile;
  query: {
    page: number;
    pageSize: number;
    status?: LeaveRequestStatus;
    userId?: string;
    departmentId?: string;
    leaveTypeId?: string;
    from?: string;
    to?: string;
    scope?: "own" | "team" | "all";
  };
}): Promise<{ data: LeaveRequestItem[]; meta: PaginationMeta }> {
  const { actor, query } = params;
  const isSuperAdmin = actor.roles.some((r) => r.code === "SUPER_ADMIN");
  const canViewAll =
    isSuperAdmin || actor.permissions.includes(PERMISSIONS.LEAVE_VIEW_ALL);
  const canViewDept =
    canViewAll || actor.permissions.includes(PERMISSIONS.LEAVE_VIEW_DEPARTMENT);

  const conditions = [];

  if (query.scope === "own" || (!canViewAll && !canViewDept)) {
    conditions.push(eq(schema.leaveRequests.userId, actor.id));
  } else if (!canViewAll && canViewDept) {
    const deptId = actor.employeeProfile?.department?.id;
    if (!deptId) {
      conditions.push(eq(schema.leaveRequests.userId, actor.id));
    } else {
      const deptUsers = await db
        .select({ userId: schema.employeeProfiles.userId })
        .from(schema.employeeProfiles)
        .where(eq(schema.employeeProfiles.departmentId, deptId));
      const ids = Array.from(
        new Set([actor.id, ...deptUsers.map((d) => d.userId)])
      );
      conditions.push(inArray(schema.leaveRequests.userId, ids));
    }
  } else {
    if (query.userId) {
      conditions.push(eq(schema.leaveRequests.userId, query.userId));
    }
    if (query.departmentId) {
      const deptUsers = await db
        .select({ userId: schema.employeeProfiles.userId })
        .from(schema.employeeProfiles)
        .where(eq(schema.employeeProfiles.departmentId, query.departmentId));
      if (deptUsers.length === 0) {
        return {
          data: [],
          meta: { page: query.page, pageSize: query.pageSize, total: 0, totalPages: 0 },
        };
      }
      conditions.push(
        inArray(
          schema.leaveRequests.userId,
          deptUsers.map((d) => d.userId)
        )
      );
    }
  }

  if (query.status) {
    conditions.push(eq(schema.leaveRequests.status, query.status));
  }
  if (query.leaveTypeId) {
    conditions.push(eq(schema.leaveRequests.leaveTypeId, query.leaveTypeId));
  }
  if (query.from) {
    conditions.push(gte(schema.leaveRequests.endDate, query.from));
  }
  if (query.to) {
    conditions.push(lte(schema.leaveRequests.startDate, query.to));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const offset = (query.page - 1) * query.pageSize;

  const [totalRow] = await db
    .select({ value: count() })
    .from(schema.leaveRequests)
    .where(whereClause);

  const rows = await db
    .select()
    .from(schema.leaveRequests)
    .where(whereClause)
    .orderBy(desc(schema.leaveRequests.createdAt))
    .limit(query.pageSize)
    .offset(offset);

  const total = Number(totalRow?.value ?? 0);
  const data = await hydrateLeaveRequests(rows);

  return {
    data,
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getLeaveRequestById(
  requestId: string,
  actor: AuthUserProfile
): Promise<LeaveRequestItem> {
  const [req] = await db
    .select()
    .from(schema.leaveRequests)
    .where(eq(schema.leaveRequests.id, requestId))
    .limit(1);

  if (!req) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Leave request not found",
    });
  }

  const isSuperAdmin = actor.roles.some((r) => r.code === "SUPER_ADMIN");
  const canViewAll =
    isSuperAdmin || actor.permissions.includes(PERMISSIONS.LEAVE_VIEW_ALL);
  if (req.userId !== actor.id && !canViewAll) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "You do not have permission to view this leave request",
    });
  }

  return (await hydrateLeaveRequests([req]))[0]!;
}

// =============================================================================
// Private Leave Attachments (MinIO)
// =============================================================================

export async function uploadLeaveAttachment(params: {
  requestId: string;
  actor: AuthUserProfile;
  originalFileName: string;
  fileBytes: Uint8Array;
}): Promise<LeaveAttachmentItem> {
  const [req] = await db
    .select()
    .from(schema.leaveRequests)
    .where(eq(schema.leaveRequests.id, params.requestId))
    .limit(1);

  if (!req) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Leave request not found",
    });
  }

  const isOwner = req.userId === params.actor.id;
  const canManage =
    params.actor.roles.some((r) => r.code === "SUPER_ADMIN") ||
    params.actor.permissions.includes(PERMISSIONS.LEAVE_APPROVE);

  if (!isOwner && !canManage) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "You do not have permission to attach files to this leave request",
    });
  }

  const uploaded = await processAndUploadLeaveAttachment(params.fileBytes);

  try {
    const saved = await db.transaction(async (tx) => {
      const [storageRow] = await tx
        .insert(schema.storageObjects)
        .values({
          bucket: uploaded.bucket,
          objectKey: uploaded.objectKey,
          category: uploaded.category,
          mimeType: uploaded.mimeType,
          byteSize: uploaded.byteSize,
          width: uploaded.width,
          height: uploaded.height,
          sha256: uploaded.sha256,
          ownerUserId: req.userId,
          retentionUntil: uploaded.retentionUntil,
          deletionStatus: "ACTIVE",
        })
        .returning();

      const [attRow] = await tx
        .insert(schema.leaveAttachments)
        .values({
          leaveRequestId: req.id,
          storageObjectId: storageRow!.id,
          originalFileName: params.originalFileName.slice(0, 255),
          uploadedByUserId: params.actor.id,
        })
        .returning();

      return { att: attRow!, storage: storageRow! };
    });

    return {
      id: saved.att.id,
      leaveRequestId: saved.att.leaveRequestId,
      storageObjectId: saved.att.storageObjectId,
      originalFileName: saved.att.originalFileName,
      mimeType: saved.storage.mimeType,
      byteSize: saved.storage.byteSize,
      createdAt: saved.att.createdAt.toISOString(),
    };
  } catch (err) {
    await cleanupOrphanedUpload(uploaded);
    throw err;
  }
}

export async function getAuthorizedLeaveAttachment(
  attachmentId: string,
  actor: AuthUserProfile
): Promise<{
  body: Uint8Array;
  mimeType: string;
  byteSize: number;
  sha256: string;
  originalFileName: string;
}> {
  const [row] = await db
    .select({
      att: schema.leaveAttachments,
      reqUserId: schema.leaveRequests.userId,
    })
    .from(schema.leaveAttachments)
    .innerJoin(
      schema.leaveRequests,
      eq(schema.leaveAttachments.leaveRequestId, schema.leaveRequests.id)
    )
    .where(eq(schema.leaveAttachments.id, attachmentId))
    .limit(1);

  if (!row) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Attachment not found",
    });
  }

  const isSuperAdmin = actor.roles.some((r) => r.code === "SUPER_ADMIN");
  const canViewAll =
    isSuperAdmin ||
    actor.permissions.includes(PERMISSIONS.LEAVE_VIEW_ALL) ||
    actor.permissions.includes(PERMISSIONS.LEAVE_APPROVE);

  const file = await getAuthorizedPrivateObject({
    objectId: row.att.storageObjectId,
    actorUserId: actor.id,
    canViewAllAttendance: canViewAll,
  });

  return {
    ...file,
    originalFileName: row.att.originalFileName,
  };
}

// =============================================================================
// Attendance Integration Helper (Read-only overlay of APPROVED leaves)
// =============================================================================

export async function getApprovedLeaveOverlay(params: {
  userId: string;
  from: string;
  to: string;
}): Promise<ApprovedLeaveDayOverlay[]> {
  const rows = await db
    .select({
      req: schema.leaveRequests,
      lt: schema.leaveTypes,
    })
    .from(schema.leaveRequests)
    .innerJoin(
      schema.leaveTypes,
      eq(schema.leaveRequests.leaveTypeId, schema.leaveTypes.id)
    )
    .where(
      and(
        eq(schema.leaveRequests.userId, params.userId),
        eq(schema.leaveRequests.status, "APPROVED"),
        lte(schema.leaveRequests.startDate, params.to),
        gte(schema.leaveRequests.endDate, params.from)
      )
    );

  const result: ApprovedLeaveDayOverlay[] = [];
  for (const row of rows) {
    const dates = enumerateDatesInRange(row.req.startDate, row.req.endDate);
    for (const d of dates) {
      if (d < params.from || d > params.to) continue;
      result.push({
        date: d,
        requestId: row.req.id,
        leaveTypeCode: row.lt.code,
        leaveTypeNameTh: row.lt.nameTh,
        leaveTypeNameEn: row.lt.nameEn,
        colorTag: row.lt.colorTag,
        durationType: row.req.durationType as LeaveDurationType,
        halfDayPeriod:
          (row.req.halfDayPeriod as "MORNING" | "AFTERNOON" | null) ?? null,
        totalDays: num(row.req.totalDays),
      });
    }
  }
  return result;
}

// =============================================================================
// Professional HR Leave Reports & Combined Attendance+Leave Payroll Master
// =============================================================================

export async function getLeaveReportSummary(params: {
  from: string;
  to: string;
  year: number;
  departmentId?: string;
}): Promise<LeaveReportSummaryData> {
  const { from, to, year, departmentId } = params;

  const [holidays, activeUsers, profiles, overlappingReqs, balances] =
    await Promise.all([
      loadHolidayMapForRange(from, to),
      db
        .select({
          id: schema.user.id,
          name: schema.user.name,
          username: schema.user.username,
        })
        .from(schema.user)
        .where(eq(schema.user.isActive, true))
        .orderBy(asc(schema.user.name)),
      db
        .select({
          userId: schema.employeeProfiles.userId,
          employeeCode: schema.employeeProfiles.employeeCode,
          departmentId: schema.employeeProfiles.departmentId,
          departmentName: schema.departments.name,
        })
        .from(schema.employeeProfiles)
        .leftJoin(
          schema.departments,
          eq(schema.employeeProfiles.departmentId, schema.departments.id)
        ),
      db
        .select()
        .from(schema.leaveRequests)
        .where(
          and(
            inArray(schema.leaveRequests.status, ["APPROVED", "PENDING"]),
            lte(schema.leaveRequests.startDate, to),
            gte(schema.leaveRequests.endDate, from)
          )
        )
        .orderBy(asc(schema.leaveRequests.startDate)),
      listLeaveBalances({ year, departmentId }),
    ]);

  const profileMap = new Map(profiles.map((p) => [p.userId, p]));
  const filteredUsers = activeUsers.filter((u) => {
    if (!departmentId) return true;
    return profileMap.get(u.id)?.departmentId === departmentId;
  });
  const allowedUserIds = new Set(filteredUsers.map((u) => u.id));

  const hydratedReqs = await hydrateLeaveRequests(
    overlappingReqs.filter((r) => allowedUserIds.has(r.userId))
  );

  // Initialize per-employee accumulator
  const empMap = new Map<string, LeaveReportEmployeeRow>();
  for (const u of filteredUsers) {
    const p = profileMap.get(u.id);
    empMap.set(u.id, {
      userId: u.id,
      employeeCode: p?.employeeCode ?? null,
      name: u.name,
      username: u.username ?? null,
      departmentId: p?.departmentId ?? null,
      departmentName: p?.departmentName ?? null,
      sickDays: 0,
      personalDays: 0,
      annualDays: 0,
      otherPaidDays: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      unpaidLeaveMinutes: 0,
      totalApprovedDays: 0,
      pendingCount: 0,
      pendingDays: 0,
    });
  }

  const deptMap = new Map<
    string,
    {
      departmentName: string;
      paidLeaveDays: number;
      unpaidLeaveDays: number;
      totalApprovedDays: number;
      pendingCount: number;
    }
  >();

  const typeMap = new Map<
    string,
    {
      code: string;
      nameTh: string;
      nameEn: string;
      colorTag: string;
      isPaid: boolean;
      totalDays: number;
      requestCount: number;
    }
  >();

  const transactions: LeaveReportTransactionRow[] = [];
  let totalApprovedDays = 0;
  let paidLeaveDays = 0;
  let unpaidLeaveDays = 0;
  let unpaidLeaveMinutes = 0;
  let pendingRequestsCount = 0;
  let pendingDaysCount = 0;

  for (const req of hydratedReqs) {
    const prorated = prorateLeaveRequestToRange({
      durationType: req.durationType,
      startDate: req.startDate,
      endDate: req.endDate,
      totalDays: req.totalDays,
      totalMinutes: req.totalMinutes,
      rangeFrom: from,
      rangeTo: to,
      holidays,
    });

    if (prorated.days <= 0 && prorated.minutes <= 0) continue;

    transactions.push({
      id: req.id,
      userId: req.userId,
      employeeCode: req.employee.employeeCode,
      employeeName: req.employee.name,
      departmentName: req.employee.departmentName,
      leaveTypeCode: req.leaveType.code,
      leaveTypeNameTh: req.leaveType.nameTh,
      leaveTypeNameEn: req.leaveType.nameEn,
      isPaid: req.leaveType.isPaid,
      durationType: req.durationType,
      startDate: req.startDate,
      endDate: req.endDate,
      totalDays: req.totalDays,
      proratedDays: prorated.days,
      proratedMinutes: prorated.minutes,
      isProrated: prorated.isProrated,
      status: req.status,
      reason: req.reason,
      handoverName: req.handoverEmployee?.name ?? null,
      decidedByName: req.decidedByName,
      decidedAt: req.decidedAt,
      attachmentCount: req.attachments.length,
    });

    const emp = empMap.get(req.userId);
    const deptName = req.employee.departmentName ?? "ไม่ระบุแผนก";
    const deptAgg = deptMap.get(deptName) ?? {
      departmentName: deptName,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      totalApprovedDays: 0,
      pendingCount: 0,
    };

    if (req.status === "PENDING") {
      pendingRequestsCount += 1;
      pendingDaysCount = roundDays(pendingDaysCount + prorated.days);
      deptAgg.pendingCount += 1;
      if (emp) {
        emp.pendingCount += 1;
        emp.pendingDays = roundDays(emp.pendingDays + prorated.days);
      }
      deptMap.set(deptName, deptAgg);
      continue;
    }

    // APPROVED official payroll totals
    totalApprovedDays = roundDays(totalApprovedDays + prorated.days);
    deptAgg.totalApprovedDays = roundDays(
      deptAgg.totalApprovedDays + prorated.days
    );

    if (req.leaveType.isPaid) {
      paidLeaveDays = roundDays(paidLeaveDays + prorated.days);
      deptAgg.paidLeaveDays = roundDays(deptAgg.paidLeaveDays + prorated.days);
    } else {
      unpaidLeaveDays = roundDays(unpaidLeaveDays + prorated.days);
      unpaidLeaveMinutes += prorated.minutes;
      deptAgg.unpaidLeaveDays = roundDays(
        deptAgg.unpaidLeaveDays + prorated.days
      );
    }
    deptMap.set(deptName, deptAgg);

    const tAgg = typeMap.get(req.leaveType.code) ?? {
      code: req.leaveType.code,
      nameTh: req.leaveType.nameTh,
      nameEn: req.leaveType.nameEn,
      colorTag: req.leaveType.colorTag,
      isPaid: req.leaveType.isPaid,
      totalDays: 0,
      requestCount: 0,
    };
    tAgg.totalDays = roundDays(tAgg.totalDays + prorated.days);
    tAgg.requestCount += 1;
    typeMap.set(req.leaveType.code, tAgg);

    if (emp) {
      emp.totalApprovedDays = roundDays(emp.totalApprovedDays + prorated.days);
      if (req.leaveType.isPaid) {
        emp.paidLeaveDays = roundDays(emp.paidLeaveDays + prorated.days);
        if (req.leaveType.code === "SICK") {
          emp.sickDays = roundDays(emp.sickDays + prorated.days);
        } else if (req.leaveType.code === "PERSONAL") {
          emp.personalDays = roundDays(emp.personalDays + prorated.days);
        } else if (req.leaveType.code === "ANNUAL") {
          emp.annualDays = roundDays(emp.annualDays + prorated.days);
        } else {
          emp.otherPaidDays = roundDays(emp.otherPaidDays + prorated.days);
        }
      } else {
        emp.unpaidLeaveDays = roundDays(emp.unpaidLeaveDays + prorated.days);
        emp.unpaidLeaveMinutes += prorated.minutes;
      }
    }
  }

  const employees = Array.from(empMap.values()).sort((a, b) =>
    (a.employeeCode ?? a.name).localeCompare(b.employeeCode ?? b.name)
  );

  const employeesWithLeave = employees.filter(
    (e) => e.totalApprovedDays > 0
  ).length;

  return {
    period: { from, to, year },
    kpis: {
      totalApprovedDays,
      paidLeaveDays,
      unpaidLeaveDays,
      unpaidLeaveMinutes,
      pendingRequestsCount,
      pendingDaysCount,
      employeesWithLeave,
    },
    byDepartment: Array.from(deptMap.values()).sort(
      (a, b) => b.totalApprovedDays - a.totalApprovedDays
    ),
    byLeaveType: Array.from(typeMap.values()).sort(
      (a, b) => b.totalDays - a.totalDays
    ),
    employees,
    transactions,
    balances,
  };
}

export async function getPayrollMasterReport(params: {
  from: string;
  to: string;
  departmentId?: string;
}): Promise<PayrollMasterRow[]> {
  const year = getBangkokYear(params.to);
  const leaveSummary = await getLeaveReportSummary({
    from: params.from,
    to: params.to,
    year,
    departmentId: params.departmentId,
  });

  const userIds = leaveSummary.employees.map((e) => e.userId);
  if (userIds.length === 0) return [];

  const [attRows, sites] = await Promise.all([
    db
      .select()
      .from(schema.attendanceRecords)
      .where(
        and(
          inArray(schema.attendanceRecords.userId, userIds),
          gte(schema.attendanceRecords.workDate, params.from),
          lte(schema.attendanceRecords.workDate, params.to)
        )
      ),
    db.select().from(schema.companySites),
  ]);

  const siteCodeMap = new Map(sites.map((s) => [s.id, s.code]));

  const attAggMap = new Map<
    string,
    {
      workedDays: number;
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
      otherSiteDays: number;
    }
  >();

  for (const rec of attRows) {
    const m = calculateAttendanceMetrics({
      workDate: rec.workDate,
      checkInAt: rec.checkInAt ? rec.checkInAt.toISOString() : null,
      checkOutAt: rec.checkOutAt ? rec.checkOutAt.toISOString() : null,
    });

    const cur = attAggMap.get(rec.userId) ?? {
      workedDays: 0,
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
      otherSiteDays: 0,
    };

    cur.workedDays += 1;
    if (rec.status === "COMPLETED") cur.completedDays += 1;
    else cur.missingCheckoutDays += 1;

    if (m.lateMinutes > 0) {
      cur.lateCount += 1;
      cur.totalLateMinutes += m.lateMinutes;
    }
    cur.totalEarlyLeaveMinutes += m.earlyLeaveMinutes;
    cur.totalRegularMinutes += m.regularMinutes;
    cur.totalOtMinutes += m.otMinutes;

    const siteId = rec.checkInSiteId ?? rec.checkOutSiteId;
    const siteCode = siteId ? siteCodeMap.get(siteId) : null;
    if (siteCode === "NONG_KHAI") cur.nongKhaiDays += 1;
    else if (siteCode === "NAKHON_PHANOM") cur.nakhonPhanomDays += 1;
    else if (siteCode === "LAEM_CHABANG") cur.laemChabangDays += 1;
    else if (siteCode) cur.otherSiteDays += 1;

    attAggMap.set(rec.userId, cur);
  }

  return leaveSummary.employees.map((emp) => {
    const a = attAggMap.get(emp.userId);
    return {
      userId: emp.userId,
      employeeCode: emp.employeeCode,
      name: emp.name,
      departmentName: emp.departmentName,
      workedDays: a?.workedDays ?? 0,
      completedDays: a?.completedDays ?? 0,
      missingCheckoutDays: a?.missingCheckoutDays ?? 0,
      lateCount: a?.lateCount ?? 0,
      totalLateMinutes: a?.totalLateMinutes ?? 0,
      totalEarlyLeaveMinutes: a?.totalEarlyLeaveMinutes ?? 0,
      regularHours: minutesToHoursDecimal(a?.totalRegularMinutes ?? 0),
      otMinutes: a?.totalOtMinutes ?? 0,
      otHours: minutesToHoursDecimal(a?.totalOtMinutes ?? 0),
      sickDays: emp.sickDays,
      personalDays: emp.personalDays,
      annualDays: emp.annualDays,
      paidLeaveDays: emp.paidLeaveDays,
      unpaidLeaveDays: emp.unpaidLeaveDays,
      unpaidLeaveMinutes: emp.unpaidLeaveMinutes,
      pendingLeaveCount: emp.pendingCount,
      pendingLeaveDays: emp.pendingDays,
      nongKhaiDays: a?.nongKhaiDays ?? 0,
      nakhonPhanomDays: a?.nakhonPhanomDays ?? 0,
      laemChabangDays: a?.laemChabangDays ?? 0,
      otherSiteDays: a?.otherSiteDays ?? 0,
    };
  });
}
