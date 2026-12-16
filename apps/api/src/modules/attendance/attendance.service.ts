import type {
  AttendanceDayStatus,
  AttendanceEventType,
  AttendanceEvidenceSummary,
  AttendanceOtReviewItem,
  AttendanceOtReviewStatus,
  AttendancePrimaryAction,
  AttendanceRecordItem,
  AttendanceSessionItem,
  AttendanceSubmitResult,
  AttendanceTodayStatus,
  AttendanceValidationEventItem,
  CompanySiteSummary,
  CompanySiteWithGeofences,
  OtPolicyConfig,
  PaginationMeta,
  WorkScheduleMode,
} from "@employee-platform/shared";
import { DEFAULT_OT_POLICY, ERROR_CODES } from "@employee-platform/shared";
import type {
  AttendanceHistoryQuery,
  AttendanceSubmitFieldsInput,
  CreateCompanySiteInput,
  CreateSiteGeofenceInput,
  UpdateCompanySiteInput,
  UpdateSiteGeofenceInput,
} from "@employee-platform/validation";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
} from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { db } from "../../lib/db";
import { env } from "../../lib/env";
import { AppError } from "../../shared/app-error";
import type { RequestMeta } from "../../shared/request-meta";
import {
  cleanupOrphanedUpload,
  processAndUploadAttendancePhoto,
} from "../storage/storage.service";
import {
  getBangkokWorkDate,
  matchActiveGeofence,
  type ActiveGeofenceCandidate,
} from "./geofence";

export const OUT_OF_GEOFENCE_THAI_MESSAGE =
  "ไม่สามารถลงเวลาได้ เนื่องจากคุณอยู่นอกพื้นที่ลงเวลาของบริษัท กรุณาเข้าสู่พื้นที่สำนักงานที่กำหนดแล้วลองอีกครั้ง";

interface GpsPolicyConfig {
  warnAccuracyMeters: number;
  maxAccuracyMeters: number;
  retentionDays: number;
}

async function getAttendancePolicy(): Promise<GpsPolicyConfig> {
  const rows = await db
    .select()
    .from(schema.systemSettings)
    .where(
      inArray(schema.systemSettings.key, [
        "attendance.gps_warn_accuracy_meters",
        "attendance.gps_max_accuracy_meters",
        "attendance.retention_days",
      ])
    );

  const map = new Map(rows.map((r) => [r.key, r.value]));
  const num = (key: string, fallback: number) => {
    const val = map.get(key);
    return typeof val === "number" && Number.isFinite(val) && val > 0
      ? val
      : fallback;
  };

  return {
    warnAccuracyMeters: num("attendance.gps_warn_accuracy_meters", 80),
    maxAccuracyMeters: num("attendance.gps_max_accuracy_meters", 250),
    retentionDays: num(
      "attendance.retention_days",
      env.ATTENDANCE_RETENTION_DAYS
    ),
  };
}

export async function getOtPolicyConfig(): Promise<OtPolicyConfig> {
  const rows = await db
    .select()
    .from(schema.systemSettings)
    .where(
      inArray(schema.systemSettings.key, [
        "attendance.flex_weekday_regular_minutes",
        "attendance.flex_saturday_regular_minutes",
        "attendance.flex_holiday_base_minutes",
        "attendance.ot_rate_weekday",
        "attendance.ot_rate_holiday_base",
        "attendance.ot_rate_holiday_overtime",
      ])
    );

  const map = new Map(rows.map((r) => [r.key, r.value]));
  const num = (key: string, fallback: number) => {
    const val = map.get(key);
    return typeof val === "number" && Number.isFinite(val) && val > 0
      ? val
      : fallback;
  };

  return {
    flexWeekdayRegularMinutes: num(
      "attendance.flex_weekday_regular_minutes",
      DEFAULT_OT_POLICY.flexWeekdayRegularMinutes
    ),
    flexSaturdayRegularMinutes: num(
      "attendance.flex_saturday_regular_minutes",
      DEFAULT_OT_POLICY.flexSaturdayRegularMinutes
    ),
    flexHolidayBaseMinutes: num(
      "attendance.flex_holiday_base_minutes",
      DEFAULT_OT_POLICY.flexHolidayBaseMinutes
    ),
    otRateWeekday: num(
      "attendance.ot_rate_weekday",
      DEFAULT_OT_POLICY.otRateWeekday
    ),
    otRateHolidayBase: num(
      "attendance.ot_rate_holiday_base",
      DEFAULT_OT_POLICY.otRateHolidayBase
    ),
    otRateHolidayOvertime: num(
      "attendance.ot_rate_holiday_overtime",
      DEFAULT_OT_POLICY.otRateHolidayOvertime
    ),
  };
}

async function getUserWorkScheduleMode(userId: string): Promise<WorkScheduleMode> {
  const [prof] = await db
    .select({ workScheduleMode: schema.employeeProfiles.workScheduleMode })
    .from(schema.employeeProfiles)
    .where(eq(schema.employeeProfiles.userId, userId))
    .limit(1);
  return prof?.workScheduleMode === "FLEXIBLE" ? "FLEXIBLE" : "STANDARD";
}

async function logValidationEvent(params: {
  userId: string;
  eventType: AttendanceEventType;
  result: string;
  latitude?: number | null;
  longitude?: number | null;
  accuracyMeters?: number | null;
  matchedSiteId?: string | null;
  matchedGeofenceId?: string | null;
  distanceMeters?: number | null;
  reason?: string | null;
  reqMeta: RequestMeta;
}): Promise<void> {
  await db.insert(schema.attendanceValidationEvents).values({
    userId: params.userId,
    eventType: params.eventType,
    result: params.result,
    latitude: params.latitude ?? null,
    longitude: params.longitude ?? null,
    accuracyMeters: params.accuracyMeters ?? null,
    matchedSiteId: params.matchedSiteId ?? null,
    matchedGeofenceId: params.matchedGeofenceId ?? null,
    distanceMeters: params.distanceMeters ?? null,
    reason: params.reason ?? null,
    ipAddress: params.reqMeta.ipAddress ?? null,
    userAgent: params.reqMeta.userAgent ?? null,
  });
}

function toSiteSummary(row: {
  id: string;
  code: string;
  nameTh: string;
  nameEn: string;
  address: string | null;
  isActive: boolean;
}): CompanySiteSummary {
  return {
    id: row.id,
    code: row.code,
    nameTh: row.nameTh,
    nameEn: row.nameEn,
    address: row.address,
    isActive: row.isActive,
  };
}

async function hydrateAttendanceRecords(
  records: Array<typeof schema.attendanceRecords.$inferSelect>
): Promise<AttendanceRecordItem[]> {
  if (records.length === 0) return [];

  const recordIds = records.map((r) => r.id);
  const userIds = Array.from(new Set(records.map((r) => r.userId)));

  const [users, profiles, sites, evidences, sessionRows, otReviewRows] =
    await Promise.all([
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
          departmentName: schema.departments.name,
          workScheduleMode: schema.employeeProfiles.workScheduleMode,
        })
        .from(schema.employeeProfiles)
        .leftJoin(
          schema.departments,
          eq(schema.employeeProfiles.departmentId, schema.departments.id)
        )
        .where(inArray(schema.employeeProfiles.userId, userIds)),
      db.select().from(schema.companySites),
      db
        .select({
          evidence: schema.attendanceEvidence,
          storage: schema.storageObjects,
          geofenceName: schema.siteGeofences.name,
        })
        .from(schema.attendanceEvidence)
        .innerJoin(
          schema.storageObjects,
          eq(schema.attendanceEvidence.storageObjectId, schema.storageObjects.id)
        )
        .innerJoin(
          schema.siteGeofences,
          eq(schema.attendanceEvidence.matchedGeofenceId, schema.siteGeofences.id)
        )
        .where(inArray(schema.attendanceEvidence.attendanceRecordId, recordIds)),
      db
        .select()
        .from(schema.attendanceSessions)
        .where(inArray(schema.attendanceSessions.attendanceRecordId, recordIds))
        .orderBy(asc(schema.attendanceSessions.sessionNumber)),
      db
        .select()
        .from(schema.attendanceOtReviews)
        .where(
          inArray(schema.attendanceOtReviews.attendanceRecordId, recordIds)
        ),
    ]);

  const reviewerIds = Array.from(
    new Set(
      otReviewRows
        .map((r) => r.reviewedBy)
        .filter((id): id is string => Boolean(id))
    )
  );
  const reviewerUsers =
    reviewerIds.length > 0
      ? await db
          .select({ id: schema.user.id, name: schema.user.name })
          .from(schema.user)
          .where(inArray(schema.user.id, reviewerIds))
      : [];
  const reviewerMap = new Map(reviewerUsers.map((u) => [u.id, u.name]));

  const userMap = new Map(users.map((u) => [u.id, u]));
  const profileMap = new Map(profiles.map((p) => [p.userId, p]));
  const siteMap = new Map(sites.map((s) => [s.id, toSiteSummary(s)]));

  const sessionsByRecord = new Map<string, AttendanceSessionItem[]>();
  for (const s of sessionRows) {
    const list = sessionsByRecord.get(s.attendanceRecordId) ?? [];
    list.push({
      id: s.id,
      attendanceRecordId: s.attendanceRecordId,
      sessionNumber: s.sessionNumber,
      clockInAt: s.clockInAt.toISOString(),
      clockInSite: s.clockInSiteId ? (siteMap.get(s.clockInSiteId) ?? null) : null,
      clockOutAt: s.clockOutAt ? s.clockOutAt.toISOString() : null,
      clockOutSite: s.clockOutSiteId
        ? (siteMap.get(s.clockOutSiteId) ?? null)
        : null,
      durationMinutes: s.durationMinutes,
      status: s.status as "OPEN" | "CLOSED",
    });
    sessionsByRecord.set(s.attendanceRecordId, list);
  }

  const otReviewByRecord = new Map<string, AttendanceOtReviewItem>();
  for (const r of otReviewRows) {
    otReviewByRecord.set(r.attendanceRecordId, {
      id: r.id,
      attendanceRecordId: r.attendanceRecordId,
      status: r.status as AttendanceOtReviewStatus,
      approvedOt15Minutes: r.approvedOt15Minutes,
      approvedHolidayBaseMinutes: r.approvedHolidayBaseMinutes,
      approvedHolidayOt3Minutes: r.approvedHolidayOt3Minutes,
      reviewedBy: r.reviewedBy
        ? { id: r.reviewedBy, name: reviewerMap.get(r.reviewedBy) ?? "HR" }
        : null,
      reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
      reviewNote: r.reviewNote,
    });
  }

  const evidenceMap = new Map<
    string,
    { checkIn: AttendanceEvidenceSummary | null; checkOut: AttendanceEvidenceSummary | null }
  >();

  for (const row of evidences) {
    const site = siteMap.get(row.evidence.detectedSiteId);
    if (!site) continue;

    const summary: AttendanceEvidenceSummary = {
      id: row.evidence.id,
      eventType: row.evidence.eventType as AttendanceEventType,
      storageObjectId: row.evidence.storageObjectId,
      mimeType: row.storage.mimeType,
      byteSize: row.storage.byteSize,
      width: row.storage.width,
      height: row.storage.height,
      sha256: row.storage.sha256,
      latitude: row.evidence.latitude,
      longitude: row.evidence.longitude,
      accuracyMeters: row.evidence.accuracyMeters,
      distanceMeters: row.evidence.distanceMeters,
      detectedSite: site,
      matchedGeofenceName: row.geofenceName,
      validationResult: row.evidence.validationResult,
      isSuspicious: row.evidence.isSuspicious,
      suspiciousReason: row.evidence.suspiciousReason,
      serverTimestamp: row.evidence.serverTimestamp.toISOString(),
    };

    const bucket = evidenceMap.get(row.evidence.attendanceRecordId) ?? {
      checkIn: null,
      checkOut: null,
    };
    if (summary.eventType === "CHECK_IN") {
      bucket.checkIn = summary;
    } else {
      bucket.checkOut = summary;
    }
    evidenceMap.set(row.evidence.attendanceRecordId, bucket);
  }

  return records.map((rec) => {
    const u = userMap.get(rec.userId);
    const p = profileMap.get(rec.userId);
    const ev = evidenceMap.get(rec.id) ?? { checkIn: null, checkOut: null };

    return {
      id: rec.id,
      userId: rec.userId,
      employee: {
        userId: rec.userId,
        name: u?.name ?? "Unknown",
        username: u?.username ?? null,
        employeeCode: p?.employeeCode ?? null,
        departmentName: p?.departmentName ?? null,
        workScheduleMode:
          p?.workScheduleMode === "FLEXIBLE" ? "FLEXIBLE" : "STANDARD",
      },
      workDate: rec.workDate,
      status: rec.status as "CHECKED_IN" | "COMPLETED",
      checkInAt: rec.checkInAt ? rec.checkInAt.toISOString() : null,
      checkInSite: rec.checkInSiteId
        ? (siteMap.get(rec.checkInSiteId) ?? null)
        : null,
      checkOutAt: rec.checkOutAt ? rec.checkOutAt.toISOString() : null,
      checkOutSite: rec.checkOutSiteId
        ? (siteMap.get(rec.checkOutSiteId) ?? null)
        : null,
      checkInEvidence: ev.checkIn,
      checkOutEvidence: ev.checkOut,
      sessions: sessionsByRecord.get(rec.id) ?? [],
      otReview: otReviewByRecord.get(rec.id) ?? null,
      createdAt: rec.createdAt.toISOString(),
      updatedAt: rec.updatedAt.toISOString(),
    };
  });
}

export async function getTodayAttendance(
  userId: string
): Promise<AttendanceTodayStatus> {
  const now = new Date();
  const workDate = getBangkokWorkDate(now);
  const [policy, otPolicy, workScheduleMode] = await Promise.all([
    getAttendancePolicy(),
    getOtPolicyConfig(),
    getUserWorkScheduleMode(userId),
  ]);

  const [record] = await db
    .select()
    .from(schema.attendanceRecords)
    .where(
      and(
        eq(schema.attendanceRecords.userId, userId),
        eq(schema.attendanceRecords.workDate, workDate)
      )
    )
    .limit(1);

  const hydrated = record ? (await hydrateAttendanceRecords([record]))[0]! : null;
  const sessions = hydrated?.sessions ?? [];
  const openSession = sessions.find((s) => s.status === "OPEN") ?? null;

  let totalWorkedMinutesToday = 0;
  for (const s of sessions) {
    if (typeof s.durationMinutes === "number" && s.durationMinutes > 0) {
      totalWorkedMinutesToday += s.durationMinutes;
    } else if (s.status === "OPEN") {
      const elapsed = Math.floor(
        (now.getTime() - new Date(s.clockInAt).getTime()) / 60_000
      );
      if (elapsed > 0) totalWorkedMinutesToday += elapsed;
    }
  }

  let dayStatus: AttendanceDayStatus = "NOT_CHECKED_IN";
  let primaryAction: AttendancePrimaryAction = "CHECK_IN";

  if (workScheduleMode === "FLEXIBLE") {
    if (openSession) {
      dayStatus = "CHECKED_IN";
      primaryAction = "CHECK_OUT";
    } else {
      dayStatus = sessions.length > 0 ? "COMPLETED" : "NOT_CHECKED_IN";
      primaryAction = "CHECK_IN";
    }
  } else {
    if (hydrated?.checkInAt && hydrated?.checkOutAt) {
      dayStatus = "COMPLETED";
      primaryAction = "COMPLETED";
    } else if (hydrated?.checkInAt) {
      dayStatus = "CHECKED_IN";
      primaryAction = "CHECK_OUT";
    }
  }

  return {
    workDate,
    serverTime: now.toISOString(),
    workScheduleMode,
    dayStatus,
    primaryAction,
    record: hydrated,
    sessions,
    openSession,
    totalWorkedMinutesToday,
    gpsPolicy: {
      warnAccuracyMeters: policy.warnAccuracyMeters,
      maxAccuracyMeters: policy.maxAccuracyMeters,
    },
    otPolicy,
  };
}

export async function submitAttendanceEvent(params: {
  userId: string;
  eventType: AttendanceEventType;
  fields: AttendanceSubmitFieldsInput;
  photoBytes: Uint8Array;
  reqMeta: RequestMeta;
}): Promise<AttendanceSubmitResult> {
  const { userId, eventType, fields, photoBytes, reqMeta } = params;

  // 1. Idempotency replay check (prevents duplicate submissions on retries / double taps)
  const [existingIdempotent] = await db
    .select()
    .from(schema.attendanceEvidence)
    .where(eq(schema.attendanceEvidence.idempotencyKey, fields.idempotencyKey))
    .limit(1);

  if (existingIdempotent) {
    if (
      existingIdempotent.userId !== userId ||
      existingIdempotent.eventType !== eventType
    ) {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message: "Idempotency key already used for another operation",
      });
    }

    const [rec] = await db
      .select()
      .from(schema.attendanceRecords)
      .where(eq(schema.attendanceRecords.id, existingIdempotent.attendanceRecordId))
      .limit(1);
    const hydrated = rec ? (await hydrateAttendanceRecords([rec]))[0]! : null;
    const ev =
      eventType === "CHECK_IN"
        ? hydrated?.checkInEvidence
        : hydrated?.checkOutEvidence;

    if (hydrated && ev) {
      return {
        eventType,
        idempotentReplay: true,
        detectedSite: ev.detectedSite,
        distanceMeters: ev.distanceMeters,
        serverTimestamp: ev.serverTimestamp,
        isSuspicious: ev.isSuspicious,
        suspiciousReason: ev.suspiciousReason,
        record: hydrated,
      };
    }
  }

  // 2. Load policy & validate GPS accuracy threshold
  const policy = await getAttendancePolicy();
  if (fields.accuracyMeters > policy.maxAccuracyMeters) {
    await logValidationEvent({
      userId,
      eventType,
      result: "REJECTED_GPS_ACCURACY",
      latitude: fields.latitude,
      longitude: fields.longitude,
      accuracyMeters: fields.accuracyMeters,
      reason: `GPS accuracy ${Math.round(fields.accuracyMeters)}m exceeds max ${policy.maxAccuracyMeters}m`,
      reqMeta,
    });
    throw new AppError({
      statusCode: 422,
      code: ERROR_CODES.GPS_INACCURATE,
      message: `สัญญาณ GPS ไม่แม่นยำเพียงพอ (±${Math.round(fields.accuracyMeters)} ม.) กรุณาเปิดโหมดความแม่นยำสูงหรือขยับไปในที่โล่งแล้วลองอีกครั้ง`,
    });
  }

  const isSuspicious = fields.accuracyMeters > policy.warnAccuracyMeters;
  const suspiciousReason = isSuspicious
    ? `Low GPS accuracy (±${Math.round(fields.accuracyMeters)}m > ${policy.warnAccuracyMeters}m threshold)`
    : null;

  // 3. Validate current daily attendance state
  const serverNow = new Date();
  const workDate = getBangkokWorkDate(serverNow);
  const workScheduleMode = await getUserWorkScheduleMode(userId);

  const [existingDay] = await db
    .select()
    .from(schema.attendanceRecords)
    .where(
      and(
        eq(schema.attendanceRecords.userId, userId),
        eq(schema.attendanceRecords.workDate, workDate)
      )
    )
    .limit(1);

  const existingSessions = existingDay
    ? await db
        .select()
        .from(schema.attendanceSessions)
        .where(eq(schema.attendanceSessions.attendanceRecordId, existingDay.id))
        .orderBy(asc(schema.attendanceSessions.sessionNumber))
    : [];
  const openSession = existingSessions.find((s) => s.status === "OPEN") ?? null;

  if (workScheduleMode === "FLEXIBLE") {
    if (eventType === "CHECK_IN" && openSession) {
      await logValidationEvent({
        userId,
        eventType,
        result: "REJECTED_DUPLICATE",
        latitude: fields.latitude,
        longitude: fields.longitude,
        accuracyMeters: fields.accuracyMeters,
        reason: "Open session already exists for current workDate",
        reqMeta,
      });
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.DUPLICATE_ATTENDANCE,
        message: "คุณมีรอบการทำงานที่กำลังเปิดอยู่ กรุณากดหยุดพัก/เลิกงานก่อนเริ่มรอบใหม่",
      });
    }
    if (eventType === "CHECK_OUT" && !openSession) {
      await logValidationEvent({
        userId,
        eventType,
        result: "REJECTED_INVALID_STATE",
        latitude: fields.latitude,
        longitude: fields.longitude,
        accuracyMeters: fields.accuracyMeters,
        reason: "No open session to check out",
        reqMeta,
      });
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message: "ยังไม่มีรอบการทำงานที่เปิดอยู่ กรุณากดเริ่มงานก่อน",
      });
    }
  } else {
    if (eventType === "CHECK_IN" && existingDay?.checkInAt) {
      await logValidationEvent({
        userId,
        eventType,
        result: "REJECTED_DUPLICATE",
        latitude: fields.latitude,
        longitude: fields.longitude,
        accuracyMeters: fields.accuracyMeters,
        reason: "Already checked in for current workDate",
        reqMeta,
      });
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.DUPLICATE_ATTENDANCE,
        message: "คุณได้ลงเวลาเข้างานของวันนี้เรียบร้อยแล้ว",
      });
    }

    if (eventType === "CHECK_OUT") {
      if (!existingDay?.checkInAt) {
        await logValidationEvent({
          userId,
          eventType,
          result: "REJECTED_INVALID_STATE",
          latitude: fields.latitude,
          longitude: fields.longitude,
          accuracyMeters: fields.accuracyMeters,
          reason: "Cannot check out before checking in",
          reqMeta,
        });
        throw new AppError({
          statusCode: 409,
          code: ERROR_CODES.CONFLICT,
          message: "ยังไม่มีข้อมูลการลงเวลาเข้างานของวันนี้ กรุณาลงเวลาเข้างานก่อน",
        });
      }
      if (existingDay.checkOutAt) {
        await logValidationEvent({
          userId,
          eventType,
          result: "REJECTED_DUPLICATE",
          latitude: fields.latitude,
          longitude: fields.longitude,
          accuracyMeters: fields.accuracyMeters,
          reason: "Already checked out for current workDate",
          reqMeta,
        });
        throw new AppError({
          statusCode: 409,
          code: ERROR_CODES.DUPLICATE_ATTENDANCE,
          message: "คุณได้ลงเวลาออกงานของวันนี้เรียบร้อยแล้ว",
        });
      }
    }
  }

  // 4. Match active company geofences automatically (frontend cannot override site)
  const activeRows = await db
    .select({
      geofence: schema.siteGeofences,
      site: schema.companySites,
    })
    .from(schema.siteGeofences)
    .innerJoin(
      schema.companySites,
      eq(schema.siteGeofences.siteId, schema.companySites.id)
    )
    .where(
      and(
        eq(schema.siteGeofences.isActive, true),
        eq(schema.companySites.isActive, true)
      )
    );

  const candidates: ActiveGeofenceCandidate[] = activeRows.map((row) => ({
    id: row.geofence.id,
    siteId: row.geofence.siteId,
    name: row.geofence.name,
    latitude: row.geofence.latitude,
    longitude: row.geofence.longitude,
    radiusMeters: row.geofence.radiusMeters,
    priority: row.geofence.priority,
    site: toSiteSummary(row.site),
  }));

  const geofenceMatch = matchActiveGeofence(
    fields.latitude,
    fields.longitude,
    candidates
  );

  if (!geofenceMatch.matched || geofenceMatch.distanceMeters === null) {
    await logValidationEvent({
      userId,
      eventType,
      result: "REJECTED_OUT_OF_GEOFENCE",
      latitude: fields.latitude,
      longitude: fields.longitude,
      accuracyMeters: fields.accuracyMeters,
      matchedSiteId: geofenceMatch.nearestSite?.id ?? null,
      distanceMeters: geofenceMatch.nearestDistanceMeters,
      reason: geofenceMatch.nearestSite
        ? `Outside all geofences (nearest: ${geofenceMatch.nearestSite.nameEn} at ${geofenceMatch.nearestDistanceMeters}m)`
        : "No active company geofences configured",
      reqMeta,
    });

    throw new AppError({
      statusCode: 422,
      code: ERROR_CODES.OUT_OF_GEOFENCE,
      message: OUT_OF_GEOFENCE_THAI_MESSAGE,
    });
  }

  // 5. Validate, re-encode via Sharp (WebP, <=1600px, EXIF stripped, SHA-256), and upload to private MinIO
  let uploaded: Awaited<ReturnType<typeof processAndUploadAttendancePhoto>>;
  try {
    uploaded = await processAndUploadAttendancePhoto(
      photoBytes,
      policy.retentionDays
    );
  } catch (err) {
    if (err instanceof AppError && err.code === ERROR_CODES.INVALID_IMAGE) {
      await logValidationEvent({
        userId,
        eventType,
        result: "REJECTED_INVALID_IMAGE",
        latitude: fields.latitude,
        longitude: fields.longitude,
        accuracyMeters: fields.accuracyMeters,
        matchedSiteId: geofenceMatch.matched.siteId,
        matchedGeofenceId: geofenceMatch.matched.id,
        distanceMeters: geofenceMatch.distanceMeters,
        reason: err.message,
        reqMeta,
      });
    }
    throw err;
  }

  // 6. Persist storage metadata, attendance record, evidence, and validation event atomically
  let savedRecordId: string;
  try {
    savedRecordId = await db.transaction(async (tx) => {
      const [storageRow] = await tx
        .insert(schema.storageObjects)
        .values({
          bucket: uploaded.bucket,
          objectKey: uploaded.objectKey,
          category: uploaded.category,
          mimeType: uploaded.processed.mimeType,
          byteSize: uploaded.processed.byteSize,
          width: uploaded.processed.width,
          height: uploaded.processed.height,
          sha256: uploaded.processed.sha256,
          ownerUserId: userId,
          retentionUntil: uploaded.retentionUntil,
          deletionStatus: "ACTIVE",
        })
        .returning();

      if (!storageRow) {
        throw new Error("Failed to insert storage_objects metadata");
      }

      let attendanceRecordId: string;
      if (eventType === "CHECK_IN") {
        if (!existingDay) {
          const [insertedRecord] = await tx
            .insert(schema.attendanceRecords)
            .values({
              userId,
              workDate,
              checkInAt: serverNow,
              checkInSiteId: geofenceMatch.matched!.siteId,
              status: "CHECKED_IN",
            })
            .returning();

          if (!insertedRecord) {
            throw new Error("Failed to create attendance record");
          }
          attendanceRecordId = insertedRecord.id;
        } else {
          // FLEXIBLE mode starting Round 2, 3, ...
          const [updatedRecord] = await tx
            .update(schema.attendanceRecords)
            .set({
              status: "CHECKED_IN",
              updatedAt: serverNow,
            })
            .where(eq(schema.attendanceRecords.id, existingDay.id))
            .returning();
          attendanceRecordId = updatedRecord!.id;
        }
      } else {
        const [updatedRecord] = await tx
          .update(schema.attendanceRecords)
          .set({
            checkOutAt: serverNow,
            checkOutSiteId: geofenceMatch.matched!.siteId,
            status: "COMPLETED",
            updatedAt: serverNow,
          })
          .where(
            and(
              eq(schema.attendanceRecords.id, existingDay!.id),
              eq(schema.attendanceRecords.userId, userId)
            )
          )
          .returning();

        if (!updatedRecord) {
          throw new Error("Failed to update attendance record for check-out");
        }
        attendanceRecordId = updatedRecord.id;
      }

      await tx
        .update(schema.storageObjects)
        .set({ relatedAttendanceId: attendanceRecordId })
        .where(eq(schema.storageObjects.id, storageRow.id));

      const validationResult = isSuspicious
        ? "ACCEPTED_WITH_WARNING"
        : "ACCEPTED";

      const [evidenceRow] = await tx
        .insert(schema.attendanceEvidence)
        .values({
          attendanceRecordId,
          userId,
          eventType,
          storageObjectId: storageRow.id,
          latitude: fields.latitude,
          longitude: fields.longitude,
          accuracyMeters: fields.accuracyMeters,
          detectedSiteId: geofenceMatch.matched!.siteId,
          matchedGeofenceId: geofenceMatch.matched!.id,
          distanceMeters: geofenceMatch.distanceMeters!,
          validationResult,
          isSuspicious,
          suspiciousReason,
          idempotencyKey: fields.idempotencyKey,
          serverTimestamp: serverNow,
        })
        .returning();

      // Record / close multi-session row for unified reporting & flexible split-shift math
      if (eventType === "CHECK_IN") {
        const nextSessionNumber =
          existingSessions.length > 0
            ? existingSessions[existingSessions.length - 1]!.sessionNumber + 1
            : 1;
        await tx.insert(schema.attendanceSessions).values({
          attendanceRecordId,
          userId,
          workDate,
          sessionNumber: nextSessionNumber,
          clockInAt: serverNow,
          clockInSiteId: geofenceMatch.matched!.siteId,
          clockInEvidenceId: evidenceRow?.id ?? null,
          status: "OPEN",
        });
      } else if (openSession) {
        const durMin = Math.max(
          0,
          Math.floor((serverNow.getTime() - openSession.clockInAt.getTime()) / 60_000)
        );
        await tx
          .update(schema.attendanceSessions)
          .set({
            clockOutAt: serverNow,
            clockOutSiteId: geofenceMatch.matched!.siteId,
            clockOutEvidenceId: evidenceRow?.id ?? null,
            durationMinutes: durMin,
            status: "CLOSED",
            updatedAt: serverNow,
          })
          .where(eq(schema.attendanceSessions.id, openSession.id));
      }

      await tx.insert(schema.attendanceValidationEvents).values({
        userId,
        eventType,
        result: validationResult,
        latitude: fields.latitude,
        longitude: fields.longitude,
        accuracyMeters: fields.accuracyMeters,
        matchedSiteId: geofenceMatch.matched!.siteId,
        matchedGeofenceId: geofenceMatch.matched!.id,
        distanceMeters: geofenceMatch.distanceMeters!,
        reason: suspiciousReason,
        ipAddress: reqMeta.ipAddress ?? null,
        userAgent: reqMeta.userAgent ?? null,
      });

      return attendanceRecordId;
    });
  } catch (err) {
    // Clean up orphaned MinIO object if DB transaction aborted (e.g. concurrent duplicate race)
    await cleanupOrphanedUpload(uploaded);

    const pgCode =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (pgCode === "23505") {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.DUPLICATE_ATTENDANCE,
        message:
          eventType === "CHECK_IN"
            ? "คุณได้ลงเวลาเข้างานของวันนี้เรียบร้อยแล้ว"
            : "คุณได้ลงเวลาออกงานของวันนี้เรียบร้อยแล้ว",
      });
    }
    throw err;
  }

  const [finalRow] = await db
    .select()
    .from(schema.attendanceRecords)
    .where(eq(schema.attendanceRecords.id, savedRecordId))
    .limit(1);

  const hydrated = (await hydrateAttendanceRecords([finalRow!]))[0]!;

  return {
    eventType,
    idempotentReplay: false,
    detectedSite: geofenceMatch.matched.site,
    distanceMeters: geofenceMatch.distanceMeters,
    serverTimestamp: serverNow.toISOString(),
    isSuspicious,
    suspiciousReason,
    record: hydrated,
  };
}

export async function listAttendanceRecords(params: {
  query: AttendanceHistoryQuery;
  restrictToUserId?: string;
}): Promise<{ data: AttendanceRecordItem[]; meta: PaginationMeta }> {
  const { query, restrictToUserId } = params;
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (restrictToUserId) {
    conditions.push(eq(schema.attendanceRecords.userId, restrictToUserId));
  } else if (query.userId) {
    conditions.push(eq(schema.attendanceRecords.userId, query.userId));
  }
  if (query.from) {
    conditions.push(gte(schema.attendanceRecords.workDate, query.from));
  }
  if (query.to) {
    conditions.push(lte(schema.attendanceRecords.workDate, query.to));
  }
  if (query.siteId) {
    conditions.push(
      or(
        eq(schema.attendanceRecords.checkInSiteId, query.siteId),
        eq(schema.attendanceRecords.checkOutSiteId, query.siteId)
      )
    );
  }

  if (query.search && !restrictToUserId) {
    const pattern = `%${query.search}%`;
    const matchedUsers = await db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(
        or(
          ilike(schema.user.name, pattern),
          ilike(schema.user.username, pattern)
        )
      );
    if (matchedUsers.length === 0) {
      return {
        data: [],
        meta: { page, pageSize, total: 0, totalPages: 0 },
      };
    }
    conditions.push(
      inArray(
        schema.attendanceRecords.userId,
        matchedUsers.map((u) => u.id)
      )
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [totalRow] = await db
    .select({ value: count() })
    .from(schema.attendanceRecords)
    .where(whereClause);

  const rows = await db
    .select()
    .from(schema.attendanceRecords)
    .where(whereClause)
    .orderBy(desc(schema.attendanceRecords.workDate), desc(schema.attendanceRecords.createdAt))
    .limit(pageSize)
    .offset(offset);

  const total = Number(totalRow?.value ?? 0);
  const data = await hydrateAttendanceRecords(rows);

  return {
    data,
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function listValidationEvents(params: {
  page: number;
  pageSize: number;
}): Promise<{ data: AttendanceValidationEventItem[]; meta: PaginationMeta }> {
  const offset = (params.page - 1) * params.pageSize;
  const [totalRow] = await db
    .select({ value: count() })
    .from(schema.attendanceValidationEvents);

  const rows = await db
    .select({
      event: schema.attendanceValidationEvents,
      userName: schema.user.name,
      siteNameTh: schema.companySites.nameTh,
      siteNameEn: schema.companySites.nameEn,
    })
    .from(schema.attendanceValidationEvents)
    .leftJoin(
      schema.user,
      eq(schema.attendanceValidationEvents.userId, schema.user.id)
    )
    .leftJoin(
      schema.companySites,
      eq(schema.attendanceValidationEvents.matchedSiteId, schema.companySites.id)
    )
    .orderBy(desc(schema.attendanceValidationEvents.createdAt))
    .limit(params.pageSize)
    .offset(offset);

  const total = Number(totalRow?.value ?? 0);
  return {
    data: rows.map((r) => ({
      id: r.event.id,
      userId: r.event.userId,
      userName: r.userName ?? null,
      eventType: r.event.eventType as AttendanceEventType,
      result: r.event.result,
      latitude: r.event.latitude,
      longitude: r.event.longitude,
      accuracyMeters: r.event.accuracyMeters,
      matchedSiteNameTh: r.siteNameTh ?? null,
      matchedSiteNameEn: r.siteNameEn ?? null,
      distanceMeters: r.event.distanceMeters,
      reason: r.event.reason,
      ipAddress: r.event.ipAddress,
      createdAt: r.event.createdAt.toISOString(),
    })),
    meta: {
      page: params.page,
      pageSize: params.pageSize,
      total,
      totalPages: Math.ceil(total / params.pageSize),
    },
  };
}

export async function listCompanySitesWithGeofences(): Promise<
  CompanySiteWithGeofences[]
> {
  const [sites, geofences] = await Promise.all([
    db
      .select()
      .from(schema.companySites)
      .orderBy(asc(schema.companySites.code)),
    db
      .select()
      .from(schema.siteGeofences)
      .orderBy(asc(schema.siteGeofences.priority), asc(schema.siteGeofences.name)),
  ]);

  const bySite = new Map<string, typeof geofences>();
  for (const g of geofences) {
    const arr = bySite.get(g.siteId) ?? [];
    arr.push(g);
    bySite.set(g.siteId, arr);
  }

  return sites.map((s) => ({
    ...toSiteSummary(s),
    geofences: (bySite.get(s.id) ?? []).map((g) => ({
      id: g.id,
      siteId: g.siteId,
      name: g.name,
      latitude: g.latitude,
      longitude: g.longitude,
      radiusMeters: g.radiusMeters,
      priority: g.priority,
      isActive: g.isActive,
      createdAt: g.createdAt.toISOString(),
      updatedAt: g.updatedAt.toISOString(),
    })),
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  }));
}

async function getSiteWithGeofencesById(
  siteId: string
): Promise<CompanySiteWithGeofences> {
  const all = await listCompanySitesWithGeofences();
  const found = all.find((s) => s.id === siteId);
  if (!found) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Company site not found",
    });
  }
  return found;
}

export async function createCompanySite(
  input: CreateCompanySiteInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<CompanySiteWithGeofences> {
  const [existing] = await db
    .select({ id: schema.companySites.id })
    .from(schema.companySites)
    .where(eq(schema.companySites.code, input.code))
    .limit(1);

  if (existing) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message: `Site code "${input.code}" already exists`,
    });
  }

  const created = await db.transaction(async (tx) => {
    const [site] = await tx
      .insert(schema.companySites)
      .values({
        code: input.code,
        nameTh: input.nameTh,
        nameEn: input.nameEn,
        address: input.address ?? null,
        isActive: input.isActive ?? true,
      })
      .returning();

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "attendance.site.create",
      resourceType: "company_site",
      resourceId: site!.id,
      summary: `Created company site ${input.code} (${input.nameEn})`,
      metadata: { code: input.code, nameTh: input.nameTh, nameEn: input.nameEn },
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });

    return site!;
  });

  return getSiteWithGeofencesById(created.id);
}

export async function updateCompanySite(
  siteId: string,
  input: UpdateCompanySiteInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<CompanySiteWithGeofences> {
  const [existing] = await db
    .select()
    .from(schema.companySites)
    .where(eq(schema.companySites.id, siteId))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Company site not found",
    });
  }

  await db.transaction(async (tx) => {
    await tx
      .update(schema.companySites)
      .set({
        nameTh: input.nameTh ?? existing.nameTh,
        nameEn: input.nameEn ?? existing.nameEn,
        address: input.address !== undefined ? input.address : existing.address,
        isActive: input.isActive ?? existing.isActive,
        updatedAt: new Date(),
      })
      .where(eq(schema.companySites.id, siteId));

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "attendance.site.update",
      resourceType: "company_site",
      resourceId: siteId,
      summary: `Updated company site ${existing.code}`,
      metadata: input,
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });
  });

  return getSiteWithGeofencesById(siteId);
}

export async function createSiteGeofence(
  input: CreateSiteGeofenceInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<CompanySiteWithGeofences> {
  const [site] = await db
    .select({ id: schema.companySites.id, code: schema.companySites.code })
    .from(schema.companySites)
    .where(eq(schema.companySites.id, input.siteId))
    .limit(1);

  if (!site) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Company site not found",
    });
  }

  await db.transaction(async (tx) => {
    const [geo] = await tx
      .insert(schema.siteGeofences)
      .values({
        siteId: input.siteId,
        name: input.name,
        latitude: input.latitude,
        longitude: input.longitude,
        radiusMeters: input.radiusMeters,
        priority: input.priority ?? 10,
        isActive: input.isActive ?? true,
      })
      .returning();

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "attendance.geofence.create",
      resourceType: "site_geofence",
      resourceId: geo!.id,
      summary: `Created geofence "${input.name}" for site ${site.code}`,
      metadata: input,
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });
  });

  return getSiteWithGeofencesById(input.siteId);
}

export async function updateSiteGeofence(
  geofenceId: string,
  input: UpdateSiteGeofenceInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<CompanySiteWithGeofences> {
  const [existing] = await db
    .select()
    .from(schema.siteGeofences)
    .where(eq(schema.siteGeofences.id, geofenceId))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Geofence not found",
    });
  }

  await db.transaction(async (tx) => {
    await tx
      .update(schema.siteGeofences)
      .set({
        name: input.name ?? existing.name,
        latitude: input.latitude ?? existing.latitude,
        longitude: input.longitude ?? existing.longitude,
        radiusMeters: input.radiusMeters ?? existing.radiusMeters,
        priority: input.priority ?? existing.priority,
        isActive: input.isActive ?? existing.isActive,
        updatedAt: new Date(),
      })
      .where(eq(schema.siteGeofences.id, geofenceId));

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "attendance.geofence.update",
      resourceType: "site_geofence",
      resourceId: geofenceId,
      summary: `Updated geofence "${existing.name}"`,
      metadata: input,
      ipAddress: reqMeta.ipAddress ?? null,
      userAgent: reqMeta.userAgent ?? null,
    });
  });

  return getSiteWithGeofencesById(existing.siteId);
}
