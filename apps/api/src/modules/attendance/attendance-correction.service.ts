import type {
  AttendanceCorrectionRequestItem,
  AttendanceCorrectionStatus,
  AttendanceCorrectionType,
  CompanySiteSummary,
  PaginationMeta,
} from "@employee-platform/shared";
import { ERROR_CODES } from "@employee-platform/shared";
import type {
  CreateAttendanceCorrectionInput,
  ListAttendanceCorrectionsQuery,
} from "@employee-platform/validation";
import { and, asc, count, desc, eq, gte, inArray, lte } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { db } from "../../lib/db";
import { AppError } from "../../shared/app-error";
import type { RequestMeta } from "../../shared/request-meta";
import { getBangkokWorkDate } from "./geofence";

/**
 * Convert a Bangkok local date (YYYY-MM-DD) + time (HH:mm) to a UTC Date object.
 */
export function bangkokDateTimeToUtc(
  workDate: string,
  hhmm: string
): Date {
  const iso = `${workDate}T${hhmm}:00+07:00`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `Invalid date/time: ${workDate} ${hhmm}`,
    });
  }
  return d;
}

function toSiteSummary(
  row: typeof schema.companySites.$inferSelect | undefined
): CompanySiteSummary | null {
  if (!row) return null;
  return {
    id: row.id,
    code: row.code,
    nameTh: row.nameTh,
    nameEn: row.nameEn,
    address: row.address,
    isActive: row.isActive,
  };
}

async function hydrateCorrectionRows(
  rows: Array<typeof schema.attendanceCorrectionRequests.$inferSelect>
): Promise<AttendanceCorrectionRequestItem[]> {
  if (rows.length === 0) return [];

  const userIds = new Set<string>();
  const siteIds = new Set<string>();
  for (const r of rows) {
    userIds.add(r.userId);
    if (r.reviewedBy) userIds.add(r.reviewedBy);
    if (r.requestedSiteId) siteIds.add(r.requestedSiteId);
  }

  const [users, profiles, depts, sites] = await Promise.all([
    db
      .select({
        id: schema.user.id,
        name: schema.user.name,
        username: schema.user.username,
      })
      .from(schema.user)
      .where(inArray(schema.user.id, Array.from(userIds))),
    db
      .select({
        userId: schema.employeeProfiles.userId,
        employeeCode: schema.employeeProfiles.employeeCode,
        departmentId: schema.employeeProfiles.departmentId,
      })
      .from(schema.employeeProfiles)
      .where(inArray(schema.employeeProfiles.userId, Array.from(userIds))),
    db.select().from(schema.departments),
    siteIds.size > 0
      ? db
          .select()
          .from(schema.companySites)
          .where(inArray(schema.companySites.id, Array.from(siteIds)))
      : Promise.resolve([]),
  ]);

  const userMap = new Map(users.map((u) => [u.id, u]));
  const profileMap = new Map(profiles.map((p) => [p.userId, p]));
  const deptMap = new Map(depts.map((d) => [d.id, d]));
  const siteMap = new Map(sites.map((s) => [s.id, s]));

  return rows.map((r) => {
    const u = userMap.get(r.userId);
    const prof = profileMap.get(r.userId);
    const dept = prof?.departmentId ? deptMap.get(prof.departmentId) : undefined;
    const reviewer = r.reviewedBy ? userMap.get(r.reviewedBy) : undefined;
    const site = r.requestedSiteId ? siteMap.get(r.requestedSiteId) : undefined;

    return {
      id: r.id,
      userId: r.userId,
      employee: {
        userId: r.userId,
        name: u?.name ?? "Unknown",
        username: u?.username ?? null,
        employeeCode: prof?.employeeCode ?? null,
        departmentName: dept?.name ?? null,
      },
      attendanceRecordId: r.attendanceRecordId,
      workDate: r.workDate,
      correctionType: r.correctionType as AttendanceCorrectionType,
      requestedCheckInAt: r.requestedCheckInAt?.toISOString() ?? null,
      requestedCheckOutAt: r.requestedCheckOutAt?.toISOString() ?? null,
      requestedSite: toSiteSummary(site),
      originalCheckInAt: r.originalCheckInAt?.toISOString() ?? null,
      originalCheckOutAt: r.originalCheckOutAt?.toISOString() ?? null,
      reason: r.reason,
      status: r.status as AttendanceCorrectionStatus,
      reviewedBy: reviewer ? { id: reviewer.id, name: reviewer.name } : null,
      reviewedAt: r.reviewedAt?.toISOString() ?? null,
      reviewComment: r.reviewComment,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  });
}

async function notifyApprovers(params: {
  excludeUserId: string;
  title: string;
  body: string;
  link: string;
}): Promise<void> {
  const approverRoles = await db
    .select({ id: schema.roles.id })
    .from(schema.roles)
    .where(inArray(schema.roles.code, ["MANAGER", "ADMIN", "SUPER_ADMIN"]));

  if (approverRoles.length === 0) return;

  const userRoleRows = await db
    .select({ userId: schema.userRoles.userId })
    .from(schema.userRoles)
    .where(
      inArray(
        schema.userRoles.roleId,
        approverRoles.map((r) => r.id)
      )
    );

  const recipientIds = Array.from(
    new Set(
      userRoleRows
        .map((r) => r.userId)
        .filter((id) => id !== params.excludeUserId)
    )
  );
  if (recipientIds.length === 0) return;

  await db.insert(schema.notifications).values(
    recipientIds.map((recipientUserId) => ({
      recipientUserId,
      type: "ATTENDANCE_CORRECTION_SUBMITTED",
      title: params.title,
      body: params.body,
      link: params.link,
    }))
  );
}

export async function listActiveSiteOptions(): Promise<CompanySiteSummary[]> {
  const rows = await db
    .select()
    .from(schema.companySites)
    .where(eq(schema.companySites.isActive, true))
    .orderBy(asc(schema.companySites.code));
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    nameTh: r.nameTh,
    nameEn: r.nameEn,
    address: r.address,
    isActive: r.isActive,
  }));
}

export async function createAttendanceCorrectionRequest(params: {
  userId: string;
  userName: string;
  input: CreateAttendanceCorrectionInput;
  reqMeta: RequestMeta;
}): Promise<AttendanceCorrectionRequestItem> {
  const { userId, userName, input, reqMeta } = params;
  const todayBangkok = getBangkokWorkDate();

  if (input.workDate > todayBangkok) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "ไม่สามารถส่งคำขอแก้ไขเวลาสำหรับวันที่ในอนาคตได้",
    });
  }

  // Prevent duplicate PENDING request for same employee + workDate
  const [existingPending] = await db
    .select({ id: schema.attendanceCorrectionRequests.id })
    .from(schema.attendanceCorrectionRequests)
    .where(
      and(
        eq(schema.attendanceCorrectionRequests.userId, userId),
        eq(schema.attendanceCorrectionRequests.workDate, input.workDate),
        eq(schema.attendanceCorrectionRequests.status, "PENDING")
      )
    )
    .limit(1);

  if (existingPending) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message: `คุณมีคำขอแก้ไขเวลาที่รออนุมัติสำหรับวันที่ ${input.workDate} อยู่แล้ว`,
    });
  }

  const requestedCheckInAt = input.requestedCheckInTime
    ? bangkokDateTimeToUtc(input.workDate, input.requestedCheckInTime)
    : null;
  const requestedCheckOutAt = input.requestedCheckOutTime
    ? bangkokDateTimeToUtc(input.workDate, input.requestedCheckOutTime)
    : null;

  // Look up existing attendance record for this date (if any)
  const [existingRecord] = await db
    .select()
    .from(schema.attendanceRecords)
    .where(
      and(
        eq(schema.attendanceRecords.userId, userId),
        eq(schema.attendanceRecords.workDate, input.workDate)
      )
    )
    .limit(1);

  const effectiveIn = requestedCheckInAt ?? existingRecord?.checkInAt ?? null;
  const effectiveOut = requestedCheckOutAt ?? existingRecord?.checkOutAt ?? null;

  if (effectiveIn && effectiveOut && effectiveOut <= effectiveIn) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "เวลาออกงานต้องมากกว่าเวลาเข้างาน",
    });
  }

  // Resolve site ID (if provided, verify it exists)
  let siteId =
    input.requestedSiteId ??
    existingRecord?.checkInSiteId ??
    existingRecord?.checkOutSiteId ??
    null;

  if (siteId) {
    const [site] = await db
      .select({ id: schema.companySites.id })
      .from(schema.companySites)
      .where(eq(schema.companySites.id, siteId))
      .limit(1);
    if (!site) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "ไม่พบสาขาที่ระบุ",
      });
    }
  } else {
    const [firstSite] = await db
      .select({ id: schema.companySites.id })
      .from(schema.companySites)
      .where(eq(schema.companySites.isActive, true))
      .orderBy(asc(schema.companySites.code))
      .limit(1);
    siteId = firstSite?.id ?? null;
  }

  const [created] = await db
    .insert(schema.attendanceCorrectionRequests)
    .values({
      userId,
      attendanceRecordId: existingRecord?.id ?? null,
      workDate: input.workDate,
      correctionType: input.correctionType,
      requestedCheckInAt,
      requestedCheckOutAt,
      requestedSiteId: siteId,
      originalCheckInAt: existingRecord?.checkInAt ?? null,
      originalCheckOutAt: existingRecord?.checkOutAt ?? null,
      reason: input.reason,
      status: "PENDING",
    })
    .returning();

  await db.insert(schema.auditLogs).values({
    actorUserId: userId,
    action: "attendance_correction.created",
    resourceType: "attendance_correction_request",
    resourceId: created!.id,
    summary: `Submitted attendance correction (${input.correctionType}) for ${input.workDate}`,
    metadata: {
      workDate: input.workDate,
      correctionType: input.correctionType,
      requestedCheckInTime: input.requestedCheckInTime ?? null,
      requestedCheckOutTime: input.requestedCheckOutTime ?? null,
      reason: input.reason,
    },
    ipAddress: reqMeta.ipAddress ?? null,
    userAgent: reqMeta.userAgent ?? null,
  });

  await notifyApprovers({
    excludeUserId: userId,
    title: "มีคำขอแก้ไขเวลาเข้า-ออกใหม่",
    body: `${userName} ส่งคำขอแก้ไขเวลาวันที่ ${input.workDate} (${input.reason})`,
    link: "/operations/attendance?tab=corrections",
  });

  const [hydrated] = await hydrateCorrectionRows([created!]);
  return hydrated!;
}

export async function listAttendanceCorrectionRequests(params: {
  query: ListAttendanceCorrectionsQuery;
  restrictToUserId?: string;
}): Promise<{
  data: AttendanceCorrectionRequestItem[];
  pagination: PaginationMeta;
  pendingCount: number;
}> {
  const { query, restrictToUserId } = params;
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (restrictToUserId) {
    conditions.push(
      eq(schema.attendanceCorrectionRequests.userId, restrictToUserId)
    );
  } else if (query.userId) {
    conditions.push(
      eq(schema.attendanceCorrectionRequests.userId, query.userId)
    );
  }
  if (query.status) {
    conditions.push(eq(schema.attendanceCorrectionRequests.status, query.status));
  }
  if (query.from) {
    conditions.push(gte(schema.attendanceCorrectionRequests.workDate, query.from));
  }
  if (query.to) {
    conditions.push(lte(schema.attendanceCorrectionRequests.workDate, query.to));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const pendingConditions = [
    eq(schema.attendanceCorrectionRequests.status, "PENDING"),
  ];
  if (restrictToUserId) {
    pendingConditions.push(
      eq(schema.attendanceCorrectionRequests.userId, restrictToUserId)
    );
  }

  const [rows, totalRows, pendingRows] = await Promise.all([
    db
      .select()
      .from(schema.attendanceCorrectionRequests)
      .where(whereClause)
      .orderBy(desc(schema.attendanceCorrectionRequests.createdAt))
      .limit(pageSize)
      .offset(offset),
    db
      .select({ value: count() })
      .from(schema.attendanceCorrectionRequests)
      .where(whereClause),
    db
      .select({ value: count() })
      .from(schema.attendanceCorrectionRequests)
      .where(and(...pendingConditions)),
  ]);

  const total = Number(totalRows[0]?.value ?? 0);
  const pendingCount = Number(pendingRows[0]?.value ?? 0);
  const hydrated = await hydrateCorrectionRows(rows);

  return {
    data: hydrated,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
    pendingCount,
  };
}

export async function cancelAttendanceCorrectionRequest(params: {
  id: string;
  userId: string;
  reqMeta: RequestMeta;
}): Promise<AttendanceCorrectionRequestItem> {
  const { id, userId, reqMeta } = params;
  const [existing] = await db
    .select()
    .from(schema.attendanceCorrectionRequests)
    .where(eq(schema.attendanceCorrectionRequests.id, id))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "ไม่พบคำขอแก้ไขเวลาที่ระบุ",
    });
  }
  if (existing.userId !== userId) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "คุณสามารถยกเลิกได้เฉพาะคำขอของตนเองเท่านั้น",
    });
  }
  if (existing.status !== "PENDING") {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "สามารถยกเลิกได้เฉพาะคำขอที่ยังรออนุมัติเท่านั้น",
    });
  }

  const [updated] = await db
    .update(schema.attendanceCorrectionRequests)
    .set({ status: "CANCELLED" })
    .where(eq(schema.attendanceCorrectionRequests.id, id))
    .returning();

  await db.insert(schema.auditLogs).values({
    actorUserId: userId,
    action: "attendance_correction.cancelled",
    resourceType: "attendance_correction_request",
    resourceId: id,
    summary: `Cancelled attendance correction for ${existing.workDate}`,
    metadata: { workDate: existing.workDate },
    ipAddress: reqMeta.ipAddress ?? null,
    userAgent: reqMeta.userAgent ?? null,
  });

  const [hydrated] = await hydrateCorrectionRows([updated!]);
  return hydrated!;
}

export async function approveAttendanceCorrectionRequest(params: {
  id: string;
  actorUserId: string;
  actorName: string;
  actorRoles: string[];
  comment?: string;
  reqMeta: RequestMeta;
}): Promise<AttendanceCorrectionRequestItem> {
  const { id, actorUserId, actorName, actorRoles, comment, reqMeta } = params;

  const updated = await db.transaction(async (tx) => {
    const [reqRow] = await tx
      .select()
      .from(schema.attendanceCorrectionRequests)
      .where(eq(schema.attendanceCorrectionRequests.id, id))
      .limit(1);

    if (!reqRow) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "ไม่พบคำขอแก้ไขเวลาที่ระบุ",
      });
    }
    if (reqRow.status !== "PENDING") {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "คำขอนี้ได้รับการพิจารณาไปแล้ว",
      });
    }
    if (
      reqRow.userId === actorUserId &&
      !actorRoles.includes("SUPER_ADMIN")
    ) {
      throw new AppError({
        statusCode: 403,
        code: ERROR_CODES.FORBIDDEN,
        message: "ไม่สามารถอนุมัติคำขอแก้ไขเวลาของตนเองได้",
      });
    }

    const [existingRecord] = await tx
      .select()
      .from(schema.attendanceRecords)
      .where(
        and(
          eq(schema.attendanceRecords.userId, reqRow.userId),
          eq(schema.attendanceRecords.workDate, reqRow.workDate)
        )
      )
      .limit(1);

    const origIn = existingRecord?.checkInAt ?? null;
    const origOut = existingRecord?.checkOutAt ?? null;

    const nextIn = reqRow.requestedCheckInAt ?? origIn;
    const nextOut = reqRow.requestedCheckOutAt ?? origOut;

    if (nextIn && nextOut && nextOut <= nextIn) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "เวลาออกงานต้องมากกว่าเวลาเข้างาน ไม่สามารถอนุมัติได้",
      });
    }

    const nextStatus = nextIn && nextOut ? "COMPLETED" : "CHECKED_IN";
    const nextCheckInSiteId =
      existingRecord?.checkInSiteId ?? reqRow.requestedSiteId ?? null;
    const nextCheckOutSiteId = nextOut
      ? (existingRecord?.checkOutSiteId ?? reqRow.requestedSiteId ?? null)
      : (existingRecord?.checkOutSiteId ?? null);

    let attendanceRecordId: string;
    if (existingRecord) {
      await tx
        .update(schema.attendanceRecords)
        .set({
          checkInAt: nextIn,
          checkOutAt: nextOut,
          checkInSiteId: nextCheckInSiteId,
          checkOutSiteId: nextCheckOutSiteId,
          status: nextStatus,
        })
        .where(eq(schema.attendanceRecords.id, existingRecord.id));
      attendanceRecordId = existingRecord.id;
    } else {
      const [insertedRec] = await tx
        .insert(schema.attendanceRecords)
        .values({
          userId: reqRow.userId,
          workDate: reqRow.workDate,
          checkInAt: nextIn,
          checkOutAt: nextOut,
          checkInSiteId: nextCheckInSiteId,
          checkOutSiteId: nextCheckOutSiteId,
          status: nextStatus,
        })
        .returning();
      attendanceRecordId = insertedRec!.id;
    }

    const [approvedRow] = await tx
      .update(schema.attendanceCorrectionRequests)
      .set({
        status: "APPROVED",
        attendanceRecordId,
        originalCheckInAt: origIn,
        originalCheckOutAt: origOut,
        reviewedBy: actorUserId,
        reviewedAt: new Date(),
        reviewComment: comment?.trim() || null,
      })
      .where(eq(schema.attendanceCorrectionRequests.id, id))
      .returning();

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "attendance_correction.approved",
      resourceType: "attendance_correction_request",
      resourceId: id,
      summary: `Approved attendance correction for ${reqRow.workDate}`,
      metadata: {
        targetUserId: reqRow.userId,
        workDate: reqRow.workDate,
        attendanceRecordId,
        originalCheckInAt: origIn?.toISOString() ?? null,
        originalCheckOutAt: origOut?.toISOString() ?? null,
        newCheckInAt: nextIn?.toISOString() ?? null,
        newCheckOutAt: nextOut?.toISOString() ?? null,
        comment: comment?.trim() || null,
      },
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });

    await tx.insert(schema.notifications).values({
      recipientUserId: reqRow.userId,
      type: "ATTENDANCE_CORRECTION_APPROVED",
      title: "คำขอแก้ไขเวลาได้รับการอนุมัติแล้ว",
      body: `คำขอแก้ไขเวลาวันที่ ${reqRow.workDate} ได้รับการอนุมัติโดย ${actorName}${comment ? ` (${comment})` : ""}`,
      link: "/m/history",
    });

    return approvedRow!;
  });

  const [hydrated] = await hydrateCorrectionRows([updated]);
  return hydrated!;
}

export async function rejectAttendanceCorrectionRequest(params: {
  id: string;
  actorUserId: string;
  actorName: string;
  actorRoles: string[];
  comment: string;
  reqMeta: RequestMeta;
}): Promise<AttendanceCorrectionRequestItem> {
  const { id, actorUserId, actorName, actorRoles, comment, reqMeta } = params;

  const updated = await db.transaction(async (tx) => {
    const [reqRow] = await tx
      .select()
      .from(schema.attendanceCorrectionRequests)
      .where(eq(schema.attendanceCorrectionRequests.id, id))
      .limit(1);

    if (!reqRow) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "ไม่พบคำขอแก้ไขเวลาที่ระบุ",
      });
    }
    if (reqRow.status !== "PENDING") {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "คำขอนี้ได้รับการพิจารณาไปแล้ว",
      });
    }
    if (
      reqRow.userId === actorUserId &&
      !actorRoles.includes("SUPER_ADMIN")
    ) {
      throw new AppError({
        statusCode: 403,
        code: ERROR_CODES.FORBIDDEN,
        message: "ไม่สามารถพิจารณาคำขอแก้ไขเวลาของตนเองได้",
      });
    }

    const [rejectedRow] = await tx
      .update(schema.attendanceCorrectionRequests)
      .set({
        status: "REJECTED",
        reviewedBy: actorUserId,
        reviewedAt: new Date(),
        reviewComment: comment.trim(),
      })
      .where(eq(schema.attendanceCorrectionRequests.id, id))
      .returning();

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "attendance_correction.rejected",
      resourceType: "attendance_correction_request",
      resourceId: id,
      summary: `Rejected attendance correction for ${reqRow.workDate}`,
      metadata: {
        targetUserId: reqRow.userId,
        workDate: reqRow.workDate,
        comment: comment.trim(),
      },
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });

    await tx.insert(schema.notifications).values({
      recipientUserId: reqRow.userId,
      type: "ATTENDANCE_CORRECTION_REJECTED",
      title: "คำขอแก้ไขเวลาไม่ได้รับการอนุมัติ",
      body: `คำขอแก้ไขเวลาวันที่ ${reqRow.workDate} ไม่ได้รับการอนุมัติโดย ${actorName}: ${comment.trim()}`,
      link: "/m/history",
    });

    return rejectedRow!;
  });

  const [hydrated] = await hydrateCorrectionRows([updated]);
  return hydrated!;
}
