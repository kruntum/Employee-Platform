import type {
  AttendanceOtReviewItem,
  AttendanceOtReviewStatus,
  OtPolicyConfig,
} from "@employee-platform/shared";
import {
  calculateAttendanceMetrics,
  ERROR_CODES,
} from "@employee-platform/shared";
import type {
  AdjustOtReviewInput,
  UpdateOtPolicyInput,
} from "@employee-platform/validation";
import { and, asc, eq } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { db } from "../../lib/db";
import { AppError } from "../../shared/app-error";
import type { RequestMeta } from "../../shared/request-meta";
import { getOtPolicyConfig } from "./attendance.service";

async function hydrateOtReview(
  row: typeof schema.attendanceOtReviews.$inferSelect
): Promise<AttendanceOtReviewItem> {
  let reviewer: { id: string; name: string } | null = null;
  if (row.reviewedBy) {
    const [u] = await db
      .select({ id: schema.user.id, name: schema.user.name })
      .from(schema.user)
      .where(eq(schema.user.id, row.reviewedBy))
      .limit(1);
    reviewer = u ? { id: u.id, name: u.name } : { id: row.reviewedBy, name: "HR" };
  }

  return {
    id: row.id,
    attendanceRecordId: row.attendanceRecordId,
    status: row.status as AttendanceOtReviewStatus,
    approvedOt15Minutes: row.approvedOt15Minutes,
    approvedHolidayBaseMinutes: row.approvedHolidayBaseMinutes,
    approvedHolidayOt3Minutes: row.approvedHolidayOt3Minutes,
    reviewedBy: reviewer,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    reviewNote: row.reviewNote,
  };
}

export async function getOtPolicy(): Promise<OtPolicyConfig> {
  return getOtPolicyConfig();
}

export async function updateOtPolicy(params: {
  input: UpdateOtPolicyInput;
  actorUserId: string;
  reqMeta: RequestMeta;
}): Promise<OtPolicyConfig> {
  const { input, actorUserId, reqMeta } = params;
  const entries: Array<{ key: string; value: number; description: string }> = [
    {
      key: "attendance.flex_weekday_regular_minutes",
      value: input.flexWeekdayRegularMinutes,
      description: "Flexible mode weekday regular threshold in minutes",
    },
    {
      key: "attendance.flex_saturday_regular_minutes",
      value: input.flexSaturdayRegularMinutes,
      description: "Flexible mode Saturday regular threshold in minutes",
    },
    {
      key: "attendance.flex_holiday_base_minutes",
      value: input.flexHolidayBaseMinutes,
      description: "Holiday/Sunday base hours before overtime multiplier in minutes",
    },
    {
      key: "attendance.ot_rate_weekday",
      value: input.otRateWeekday,
      description: "Normal workday OT multiplier",
    },
    {
      key: "attendance.ot_rate_holiday_base",
      value: input.otRateHolidayBase,
      description: "Holiday/Sunday base hours multiplier",
    },
    {
      key: "attendance.ot_rate_holiday_overtime",
      value: input.otRateHolidayOvertime,
      description: "Holiday/Sunday overtime multiplier beyond base hours",
    },
  ];

  const now = new Date();
  await db.transaction(async (tx) => {
    for (const item of entries) {
      await tx
        .insert(schema.systemSettings)
        .values({
          key: item.key,
          value: item.value,
          description: item.description,
          updatedBy: actorUserId,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: schema.systemSettings.key,
          set: {
            value: item.value,
            updatedBy: actorUserId,
            updatedAt: now,
          },
        });
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "attendance_ot_policy.updated",
      resourceType: "system_settings",
      resourceId: "attendance.ot_policy",
      summary: `Updated OT policy rates (${input.otRateWeekday}x / Hol ${input.otRateHolidayBase}x / Hol OT ${input.otRateHolidayOvertime}x)`,
      metadata: input,
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });
  });

  return getOtPolicyConfig();
}

export async function verifyAttendanceOt(params: {
  attendanceRecordId: string;
  actorUserId: string;
  note?: string;
  reqMeta: RequestMeta;
}): Promise<AttendanceOtReviewItem> {
  const { attendanceRecordId, actorUserId, note, reqMeta } = params;

  const [record] = await db
    .select()
    .from(schema.attendanceRecords)
    .where(eq(schema.attendanceRecords.id, attendanceRecordId))
    .limit(1);

  if (!record) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "ไม่พบข้อมูลการลงเวลาที่ระบุ",
    });
  }

  const [profile, sessions, holidayRow, otPolicy] = await Promise.all([
    db
      .select({ workScheduleMode: schema.employeeProfiles.workScheduleMode })
      .from(schema.employeeProfiles)
      .where(eq(schema.employeeProfiles.userId, record.userId))
      .limit(1),
    db
      .select()
      .from(schema.attendanceSessions)
      .where(eq(schema.attendanceSessions.attendanceRecordId, record.id))
      .orderBy(asc(schema.attendanceSessions.sessionNumber)),
    db
      .select({ id: schema.companyHolidays.id })
      .from(schema.companyHolidays)
      .where(
        and(
          eq(schema.companyHolidays.holidayDate, record.workDate),
          eq(schema.companyHolidays.isActive, true)
        )
      )
      .limit(1),
    getOtPolicyConfig(),
  ]);

  const metrics = calculateAttendanceMetrics({
    workDate: record.workDate,
    checkInAt: record.checkInAt ? record.checkInAt.toISOString() : null,
    checkOutAt: record.checkOutAt ? record.checkOutAt.toISOString() : null,
    workScheduleMode:
      profile[0]?.workScheduleMode === "FLEXIBLE" ? "FLEXIBLE" : "STANDARD",
    sessions: sessions.map((s) => ({
      clockInAt: s.clockInAt.toISOString(),
      clockOutAt: s.clockOutAt ? s.clockOutAt.toISOString() : null,
      durationMinutes: s.durationMinutes,
    })),
    isHoliday: holidayRow.length > 0,
    otPolicy,
  });

  const now = new Date();
  const [saved] = await db
    .insert(schema.attendanceOtReviews)
    .values({
      attendanceRecordId: record.id,
      status: "VERIFIED",
      approvedOt15Minutes: metrics.ot15Minutes,
      approvedHolidayBaseMinutes: metrics.holidayBaseOtMinutes,
      approvedHolidayOt3Minutes: metrics.holidayOt3Minutes,
      reviewedBy: actorUserId,
      reviewedAt: now,
      reviewNote: note?.trim() || null,
    })
    .onConflictDoUpdate({
      target: schema.attendanceOtReviews.attendanceRecordId,
      set: {
        status: "VERIFIED",
        approvedOt15Minutes: metrics.ot15Minutes,
        approvedHolidayBaseMinutes: metrics.holidayBaseOtMinutes,
        approvedHolidayOt3Minutes: metrics.holidayOt3Minutes,
        reviewedBy: actorUserId,
        reviewedAt: now,
        reviewNote: note?.trim() || null,
        updatedAt: now,
      },
    })
    .returning();

  await db.insert(schema.auditLogs).values({
    actorUserId,
    action: "attendance_ot.verified",
    resourceType: "attendance_ot_review",
    resourceId: saved!.id,
    summary: `Verified OT for ${record.workDate}`,
    metadata: {
      attendanceRecordId: record.id,
      targetUserId: record.userId,
      workDate: record.workDate,
      approvedOt15Minutes: metrics.ot15Minutes,
      approvedHolidayBaseMinutes: metrics.holidayBaseOtMinutes,
      approvedHolidayOt3Minutes: metrics.holidayOt3Minutes,
      note: note?.trim() || null,
    },
    ipAddress: reqMeta.ipAddress ?? null,
    userAgent: reqMeta.userAgent ?? null,
  });

  return hydrateOtReview(saved!);
}

export async function adjustAttendanceOt(params: {
  attendanceRecordId: string;
  actorUserId: string;
  input: AdjustOtReviewInput;
  reqMeta: RequestMeta;
}): Promise<AttendanceOtReviewItem> {
  const { attendanceRecordId, actorUserId, input, reqMeta } = params;

  const [record] = await db
    .select()
    .from(schema.attendanceRecords)
    .where(eq(schema.attendanceRecords.id, attendanceRecordId))
    .limit(1);

  if (!record) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "ไม่พบข้อมูลการลงเวลาที่ระบุ",
    });
  }

  const now = new Date();
  const [saved] = await db
    .insert(schema.attendanceOtReviews)
    .values({
      attendanceRecordId: record.id,
      status: "ADJUSTED",
      approvedOt15Minutes: input.approvedOt15Minutes,
      approvedHolidayBaseMinutes: input.approvedHolidayBaseMinutes,
      approvedHolidayOt3Minutes: input.approvedHolidayOt3Minutes,
      reviewedBy: actorUserId,
      reviewedAt: now,
      reviewNote: input.note.trim(),
    })
    .onConflictDoUpdate({
      target: schema.attendanceOtReviews.attendanceRecordId,
      set: {
        status: "ADJUSTED",
        approvedOt15Minutes: input.approvedOt15Minutes,
        approvedHolidayBaseMinutes: input.approvedHolidayBaseMinutes,
        approvedHolidayOt3Minutes: input.approvedHolidayOt3Minutes,
        reviewedBy: actorUserId,
        reviewedAt: now,
        reviewNote: input.note.trim(),
        updatedAt: now,
      },
    })
    .returning();

  await db.insert(schema.auditLogs).values({
    actorUserId,
    action: "attendance_ot.adjusted",
    resourceType: "attendance_ot_review",
    resourceId: saved!.id,
    summary: `Adjusted OT for ${record.workDate}: ${input.note.trim()}`,
    metadata: {
      attendanceRecordId: record.id,
      targetUserId: record.userId,
      workDate: record.workDate,
      approvedOt15Minutes: input.approvedOt15Minutes,
      approvedHolidayBaseMinutes: input.approvedHolidayBaseMinutes,
      approvedHolidayOt3Minutes: input.approvedHolidayOt3Minutes,
      note: input.note.trim(),
    },
    ipAddress: reqMeta.ipAddress ?? null,
    userAgent: reqMeta.userAgent ?? null,
  });

  return hydrateOtReview(saved!);
}
