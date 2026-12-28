import type {
  AuthUserProfile,
  FieldCheckInDto,
  FieldCheckInType,
  FieldJobDto,
  FieldJobStatus,
  FieldJobTypeDto,
  FieldRouteGeometryResult,
} from "@employee-platform/shared";
import { ERROR_CODES, PERMISSIONS } from "@employee-platform/shared";
import type {
  CreateFieldJobTypeInput,
  FieldCheckInFieldsInput,
  FieldRouteGeometryInput,
  ForceEndFieldJobInput,
  ListFieldJobsQueryInput,
  UpdateFieldJobTypeInput,
} from "@employee-platform/validation";
import { and, asc, desc, eq, gte, inArray, lte } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { db } from "../../lib/db";
import { env } from "../../lib/env";
import { AppError } from "../../shared/app-error";
import type { RequestMeta } from "../../shared/request-meta";
import {
  getBangkokWorkDate,
  matchActiveGeofence,
  type ActiveGeofenceCandidate,
} from "../attendance/geofence";
import { getPrivateObject } from "../storage/minio.client";
import {
  cleanupOrphanedUpload,
  processAndUploadFieldPhoto,
} from "../storage/storage.service";

const LOW_ACCURACY_THRESHOLD_METERS = 250;

export function hasFieldTrackerScope(
  authUser: AuthUserProfile
): "all" | "department" | "own" {
  const isSuperAdmin = authUser.roles.some((r) => r.code === "SUPER_ADMIN");
  if (
    isSuperAdmin ||
    authUser.permissions.includes(PERMISSIONS.FIELD_TRACKER_VIEW_ALL) ||
    authUser.permissions.includes(PERMISSIONS.FIELD_TRACKER_MANAGE)
  ) {
    return "all";
  }
  if (authUser.permissions.includes(PERMISSIONS.FIELD_TRACKER_VIEW_DEPARTMENT)) {
    return "department";
  }
  return "own";
}

function toJobTypeDto(
  row: typeof schema.fieldJobTypes.$inferSelect
): FieldJobTypeDto {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function detectNearestCompanySite(
  latitude: number,
  longitude: number
): Promise<{ detectedSiteId: string | null; distanceMeters: number | null }> {
  const rows = await db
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

  if (rows.length === 0) {
    return { detectedSiteId: null, distanceMeters: null };
  }

  const candidates: ActiveGeofenceCandidate[] = rows.map((r) => ({
    id: r.geofence.id,
    siteId: r.site.id,
    name: r.geofence.name,
    latitude: r.geofence.latitude,
    longitude: r.geofence.longitude,
    radiusMeters: r.geofence.radiusMeters,
    priority: r.geofence.priority,
    site: {
      id: r.site.id,
      code: r.site.code,
      nameTh: r.site.nameTh,
      nameEn: r.site.nameEn,
      address: r.site.address,
      isActive: r.site.isActive,
    },
  }));

  const match = matchActiveGeofence(latitude, longitude, candidates);
  if (match.matched) {
    return {
      detectedSiteId: match.matched.siteId,
      distanceMeters: match.distanceMeters,
    };
  }
  return {
    detectedSiteId: null,
    distanceMeters: match.nearestDistanceMeters,
  };
}

async function hydrateFieldJobs(
  jobRows: Array<typeof schema.fieldJobs.$inferSelect>
): Promise<FieldJobDto[]> {
  if (jobRows.length === 0) return [];

  const jobIds = jobRows.map((j) => j.id);
  const userIds = Array.from(new Set(jobRows.map((j) => j.userId)));

  const [empRows, checkInRows] = await Promise.all([
    db
      .select({
        userId: schema.user.id,
        name: schema.user.name,
        username: schema.user.username,
        employeeCode: schema.employeeProfiles.employeeCode,
        departmentId: schema.employeeProfiles.departmentId,
        departmentName: schema.departments.name,
      })
      .from(schema.user)
      .leftJoin(
        schema.employeeProfiles,
        eq(schema.employeeProfiles.userId, schema.user.id)
      )
      .leftJoin(
        schema.departments,
        eq(schema.departments.id, schema.employeeProfiles.departmentId)
      )
      .where(inArray(schema.user.id, userIds)),
    db
      .select({
        ci: schema.fieldCheckIns,
        jobType: schema.fieldJobTypes,
        site: schema.companySites,
      })
      .from(schema.fieldCheckIns)
      .leftJoin(
        schema.fieldJobTypes,
        eq(schema.fieldCheckIns.jobTypeId, schema.fieldJobTypes.id)
      )
      .leftJoin(
        schema.companySites,
        eq(schema.fieldCheckIns.detectedSiteId, schema.companySites.id)
      )
      .where(inArray(schema.fieldCheckIns.jobId, jobIds))
      .orderBy(asc(schema.fieldCheckIns.checkedAt)),
  ]);

  const empMap = new Map(empRows.map((e) => [e.userId, e]));
  const checkInsByJob = new Map<string, FieldCheckInDto[]>();

  for (const row of checkInRows) {
    const list = checkInsByJob.get(row.ci.jobId) ?? [];
    list.push({
      id: row.ci.id,
      jobId: row.ci.jobId,
      userId: row.ci.userId,
      jobTypeId: row.ci.jobTypeId,
      jobType: row.jobType
        ? {
            id: row.jobType.id,
            name: row.jobType.name,
            color: row.jobType.color,
          }
        : null,
      type: row.ci.type as FieldCheckInType,
      latitude: row.ci.latitude,
      longitude: row.ci.longitude,
      accuracyMeters: row.ci.accuracyMeters,
      isLowAccuracy: row.ci.isLowAccuracy,
      detectedSite: row.site
        ? {
            id: row.site.id,
            code: row.site.code,
            nameTh: row.site.nameTh,
            nameEn: row.site.nameEn,
          }
        : null,
      distanceMeters: row.ci.distanceMeters,
      storageObjectId: row.ci.storageObjectId,
      note: row.ci.note,
      checkedAt: row.ci.checkedAt.toISOString(),
    });
    checkInsByJob.set(row.ci.jobId, list);
  }

  return jobRows.map((job) => {
    const emp = empMap.get(job.userId);
    return {
      id: job.id,
      userId: job.userId,
      employee: {
        userId: job.userId,
        name: emp?.name ?? "Unknown",
        username: emp?.username ?? null,
        employeeCode: emp?.employeeCode ?? null,
        departmentId: emp?.departmentId ?? null,
        departmentName: emp?.departmentName ?? null,
      },
      workDate: job.workDate,
      status: job.status as FieldJobStatus,
      startedAt: job.startedAt.toISOString(),
      endedAt: job.endedAt ? job.endedAt.toISOString() : null,
      isForceEnded: job.isForceEnded,
      forceEndReason: job.forceEndReason,
      note: job.note,
      checkIns: checkInsByJob.get(job.id) ?? [],
      createdAt: job.createdAt.toISOString(),
      updatedAt: job.updatedAt.toISOString(),
    };
  });
}

// =============================================================================
// Job Types CRUD
// =============================================================================

export async function listFieldJobTypes(
  includeInactive = false
): Promise<FieldJobTypeDto[]> {
  const rows = await db
    .select()
    .from(schema.fieldJobTypes)
    .where(includeInactive ? undefined : eq(schema.fieldJobTypes.isActive, true))
    .orderBy(asc(schema.fieldJobTypes.sortOrder), asc(schema.fieldJobTypes.name));

  return rows.map(toJobTypeDto);
}

export async function createFieldJobType(params: {
  actorUserId: string;
  input: CreateFieldJobTypeInput;
  reqMeta: RequestMeta;
}): Promise<FieldJobTypeDto> {
  const [existing] = await db
    .select({ id: schema.fieldJobTypes.id })
    .from(schema.fieldJobTypes)
    .where(eq(schema.fieldJobTypes.name, params.input.name))
    .limit(1);

  if (existing) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message: `ประเภทงาน "${params.input.name}" มีอยู่ในระบบแล้ว`,
    });
  }

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(schema.fieldJobTypes)
      .values({
        name: params.input.name,
        color: params.input.color,
        sortOrder: params.input.sortOrder,
        isActive: true,
      })
      .returning();

    await tx.insert(schema.auditLogs).values({
      actorUserId: params.actorUserId,
      action: "field_tracker.job_type.create",
      resourceType: "field_job_type",
      resourceId: row!.id,
      summary: `Created field job type "${row!.name}"`,
      metadata: { name: row!.name, color: row!.color },
      ipAddress: params.reqMeta.ipAddress ?? null,
      userAgent: params.reqMeta.userAgent ?? null,
    });

    return row!;
  });

  return toJobTypeDto(created);
}

export async function updateFieldJobType(params: {
  actorUserId: string;
  id: string;
  input: UpdateFieldJobTypeInput;
  reqMeta: RequestMeta;
}): Promise<FieldJobTypeDto> {
  const [existing] = await db
    .select()
    .from(schema.fieldJobTypes)
    .where(eq(schema.fieldJobTypes.id, params.id))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "ไม่พบประเภทงานที่ต้องการแก้ไข",
    });
  }

  if (params.input.name && params.input.name !== existing.name) {
    const [dup] = await db
      .select({ id: schema.fieldJobTypes.id })
      .from(schema.fieldJobTypes)
      .where(eq(schema.fieldJobTypes.name, params.input.name))
      .limit(1);
    if (dup) {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message: `ประเภทงาน "${params.input.name}" มีอยู่ในระบบแล้ว`,
      });
    }
  }

  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(schema.fieldJobTypes)
      .set({
        ...(params.input.name !== undefined ? { name: params.input.name } : {}),
        ...(params.input.color !== undefined ? { color: params.input.color } : {}),
        ...(params.input.sortOrder !== undefined
          ? { sortOrder: params.input.sortOrder }
          : {}),
        ...(params.input.isActive !== undefined
          ? { isActive: params.input.isActive }
          : {}),
      })
      .where(eq(schema.fieldJobTypes.id, params.id))
      .returning();

    await tx.insert(schema.auditLogs).values({
      actorUserId: params.actorUserId,
      action: "field_tracker.job_type.update",
      resourceType: "field_job_type",
      resourceId: params.id,
      summary: `Updated field job type "${row!.name}"`,
      metadata: params.input,
      ipAddress: params.reqMeta.ipAddress ?? null,
      userAgent: params.reqMeta.userAgent ?? null,
    });

    return row!;
  });

  return toJobTypeDto(updated);
}

export async function deleteFieldJobType(params: {
  actorUserId: string;
  id: string;
  reqMeta: RequestMeta;
}): Promise<{ deleted: boolean }> {
  const [existing] = await db
    .select()
    .from(schema.fieldJobTypes)
    .where(eq(schema.fieldJobTypes.id, params.id))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "ไม่พบประเภทงานที่ต้องการลบ",
    });
  }

  await db.transaction(async (tx) => {
    await tx
      .update(schema.fieldJobTypes)
      .set({ isActive: false })
      .where(eq(schema.fieldJobTypes.id, params.id));

    await tx.insert(schema.auditLogs).values({
      actorUserId: params.actorUserId,
      action: "field_tracker.job_type.deactivate",
      resourceType: "field_job_type",
      resourceId: params.id,
      summary: `Deactivated field job type "${existing.name}"`,
      ipAddress: params.reqMeta.ipAddress ?? null,
      userAgent: params.reqMeta.userAgent ?? null,
    });
  });

  return { deleted: true };
}

// =============================================================================
// Field Jobs & Check-ins
// =============================================================================

export async function getActiveFieldJob(
  userId: string
): Promise<FieldJobDto | null> {
  const rows = await db
    .select()
    .from(schema.fieldJobs)
    .where(
      and(
        eq(schema.fieldJobs.userId, userId),
        eq(schema.fieldJobs.status, "ONGOING")
      )
    )
    .orderBy(desc(schema.fieldJobs.startedAt))
    .limit(1);

  if (rows.length === 0) return null;
  const hydrated = await hydrateFieldJobs(rows);
  return hydrated[0] ?? null;
}

export async function startFieldJob(params: {
  userId: string;
  fields: FieldCheckInFieldsInput;
  photoBytes: Uint8Array;
  reqMeta: RequestMeta;
}): Promise<{ job: FieldJobDto; checkIn: FieldCheckInDto; idempotentReplay: boolean }> {
  // 1. Idempotency check
  const [existingCi] = await db
    .select()
    .from(schema.fieldCheckIns)
    .where(eq(schema.fieldCheckIns.idempotencyKey, params.fields.idempotencyKey))
    .limit(1);

  if (existingCi) {
    const [jobRow] = await db
      .select()
      .from(schema.fieldJobs)
      .where(eq(schema.fieldJobs.id, existingCi.jobId))
      .limit(1);
    if (jobRow) {
      const [hydrated] = await hydrateFieldJobs([jobRow]);
      const ciDto = hydrated!.checkIns.find((c) => c.id === existingCi.id) ?? hydrated!.checkIns[0]!;
      return { job: hydrated!, checkIn: ciDto, idempotentReplay: true };
    }
  }

  // 2. Ensure no active ongoing job exists for this user
  const [ongoing] = await db
    .select({ id: schema.fieldJobs.id })
    .from(schema.fieldJobs)
    .where(
      and(
        eq(schema.fieldJobs.userId, params.userId),
        eq(schema.fieldJobs.status, "ONGOING")
      )
    )
    .limit(1);

  if (ongoing) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message: "คุณมีรอบงานออกนอกพื้นที่ที่ยังไม่ปิดอยู่ กรุณาจบงานรอบเดิมก่อนเริ่มรอบใหม่",
    });
  }

  // 3. Process & upload WebP photo + detect nearest company site
  const uploaded = await processAndUploadFieldPhoto(params.photoBytes);
  const serverNow = new Date();
  const workDate = getBangkokWorkDate(serverNow);
  const siteMatch = await detectNearestCompanySite(
    params.fields.latitude,
    params.fields.longitude
  );
  const isLowAccuracy =
    params.fields.accuracyMeters > LOW_ACCURACY_THRESHOLD_METERS;

  let createdJobId: string;
  let createdCiId: string;

  try {
    const res = await db.transaction(async (tx) => {
      const [storageObj] = await tx
        .insert(schema.storageObjects)
        .values({
          bucket: uploaded.bucket,
          objectKey: uploaded.objectKey,
          category: uploaded.category,
          ownerUserId: params.userId,
          mimeType: uploaded.processed.mimeType,
          byteSize: uploaded.processed.byteSize,
          width: uploaded.processed.width,
          height: uploaded.processed.height,
          sha256: uploaded.processed.sha256,
          retentionUntil: uploaded.retentionUntil,
        })
        .returning();

      const [job] = await tx
        .insert(schema.fieldJobs)
        .values({
          userId: params.userId,
          workDate,
          status: "ONGOING",
          startedAt: serverNow,
          note: params.fields.note ?? "",
        })
        .returning();

      const [ci] = await tx
        .insert(schema.fieldCheckIns)
        .values({
          jobId: job!.id,
          userId: params.userId,
          jobTypeId: null,
          type: "START",
          latitude: params.fields.latitude,
          longitude: params.fields.longitude,
          accuracyMeters: params.fields.accuracyMeters,
          isLowAccuracy,
          detectedSiteId: siteMatch.detectedSiteId,
          distanceMeters: siteMatch.distanceMeters,
          storageObjectId: storageObj!.id,
          idempotencyKey: params.fields.idempotencyKey,
          note: params.fields.note ?? "",
          checkedAt: serverNow,
        })
        .returning();

      return { jobId: job!.id, ciId: ci!.id };
    });

    createdJobId = res.jobId;
    createdCiId = res.ciId;
  } catch (err) {
    await cleanupOrphanedUpload(uploaded);
    throw err;
  }

  const [jobRow] = await db
    .select()
    .from(schema.fieldJobs)
    .where(eq(schema.fieldJobs.id, createdJobId))
    .limit(1);

  const [hydrated] = await hydrateFieldJobs([jobRow!]);
  const ciDto = hydrated!.checkIns.find((c) => c.id === createdCiId) ?? hydrated!.checkIns[0]!;
  return { job: hydrated!, checkIn: ciDto, idempotentReplay: false };
}

export async function addFieldCheckpoint(params: {
  userId: string;
  jobId: string;
  fields: FieldCheckInFieldsInput;
  photoBytes: Uint8Array;
  reqMeta: RequestMeta;
}): Promise<{ checkIn: FieldCheckInDto; idempotentReplay: boolean }> {
  // 1. Idempotency check
  const [existingCi] = await db
    .select()
    .from(schema.fieldCheckIns)
    .where(eq(schema.fieldCheckIns.idempotencyKey, params.fields.idempotencyKey))
    .limit(1);

  if (existingCi) {
    const [jobRow] = await db
      .select()
      .from(schema.fieldJobs)
      .where(eq(schema.fieldJobs.id, existingCi.jobId))
      .limit(1);
    if (jobRow) {
      const [hydrated] = await hydrateFieldJobs([jobRow]);
      const ciDto = hydrated!.checkIns.find((c) => c.id === existingCi.id)!;
      return { checkIn: ciDto, idempotentReplay: true };
    }
  }

  // 2. Verify active job owned by user
  const [job] = await db
    .select()
    .from(schema.fieldJobs)
    .where(eq(schema.fieldJobs.id, params.jobId))
    .limit(1);

  if (!job) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "ไม่พบรอบงานที่ระบุ",
    });
  }
  if (job.userId !== params.userId) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "คุณไม่มีสิทธิ์บันทึกจุดเช็กอินในรอบงานของผู้อื่น",
    });
  }
  if (job.status !== "ONGOING") {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message: "รอบงานนี้ถูกปิดไปแล้ว ไม่สามารถเพิ่มจุดแวะได้",
    });
  }

  // 3. Validate jobTypeId if provided
  let jobTypeId: string | null = params.fields.jobTypeId ?? null;
  if (jobTypeId) {
    const [jt] = await db
      .select({ id: schema.fieldJobTypes.id, isActive: schema.fieldJobTypes.isActive })
      .from(schema.fieldJobTypes)
      .where(eq(schema.fieldJobTypes.id, jobTypeId))
      .limit(1);
    if (!jt || !jt.isActive) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "ประเภทงานที่เลือกไม่ถูกต้องหรือถูกปิดใช้งานแล้ว",
      });
    }
  }

  const uploaded = await processAndUploadFieldPhoto(params.photoBytes);
  const serverNow = new Date();
  const siteMatch = await detectNearestCompanySite(
    params.fields.latitude,
    params.fields.longitude
  );
  const isLowAccuracy =
    params.fields.accuracyMeters > LOW_ACCURACY_THRESHOLD_METERS;

  let createdCiId: string;
  try {
    createdCiId = await db.transaction(async (tx) => {
      const [storageObj] = await tx
        .insert(schema.storageObjects)
        .values({
          bucket: uploaded.bucket,
          objectKey: uploaded.objectKey,
          category: uploaded.category,
          ownerUserId: params.userId,
          mimeType: uploaded.processed.mimeType,
          byteSize: uploaded.processed.byteSize,
          width: uploaded.processed.width,
          height: uploaded.processed.height,
          sha256: uploaded.processed.sha256,
          retentionUntil: uploaded.retentionUntil,
        })
        .returning();

      const [ci] = await tx
        .insert(schema.fieldCheckIns)
        .values({
          jobId: job.id,
          userId: params.userId,
          jobTypeId,
          type: "CHECKPOINT",
          latitude: params.fields.latitude,
          longitude: params.fields.longitude,
          accuracyMeters: params.fields.accuracyMeters,
          isLowAccuracy,
          detectedSiteId: siteMatch.detectedSiteId,
          distanceMeters: siteMatch.distanceMeters,
          storageObjectId: storageObj!.id,
          idempotencyKey: params.fields.idempotencyKey,
          note: params.fields.note ?? "",
          checkedAt: serverNow,
        })
        .returning();

      return ci!.id;
    });
  } catch (err) {
    await cleanupOrphanedUpload(uploaded);
    throw err;
  }

  const [hydrated] = await hydrateFieldJobs([job]);
  const ciDto = hydrated!.checkIns.find((c) => c.id === createdCiId)!;
  return { checkIn: ciDto, idempotentReplay: false };
}

export async function endFieldJob(params: {
  userId: string;
  jobId: string;
  fields: FieldCheckInFieldsInput;
  photoBytes: Uint8Array;
  reqMeta: RequestMeta;
}): Promise<{ job: FieldJobDto; checkIn: FieldCheckInDto; idempotentReplay: boolean }> {
  const [existingCi] = await db
    .select()
    .from(schema.fieldCheckIns)
    .where(eq(schema.fieldCheckIns.idempotencyKey, params.fields.idempotencyKey))
    .limit(1);

  if (existingCi) {
    const [jobRow] = await db
      .select()
      .from(schema.fieldJobs)
      .where(eq(schema.fieldJobs.id, existingCi.jobId))
      .limit(1);
    if (jobRow) {
      const [hydrated] = await hydrateFieldJobs([jobRow]);
      const ciDto = hydrated!.checkIns.find((c) => c.id === existingCi.id)!;
      return { job: hydrated!, checkIn: ciDto, idempotentReplay: true };
    }
  }

  const [job] = await db
    .select()
    .from(schema.fieldJobs)
    .where(eq(schema.fieldJobs.id, params.jobId))
    .limit(1);

  if (!job) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "ไม่พบรอบงานที่ระบุ",
    });
  }
  if (job.userId !== params.userId) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "คุณไม่มีสิทธิ์ปิดรอบงานของผู้อื่น",
    });
  }
  if (job.status !== "ONGOING") {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message: "รอบงานนี้ถูกปิดไปแล้ว",
    });
  }

  const uploaded = await processAndUploadFieldPhoto(params.photoBytes);
  const serverNow = new Date();
  const siteMatch = await detectNearestCompanySite(
    params.fields.latitude,
    params.fields.longitude
  );
  const isLowAccuracy =
    params.fields.accuracyMeters > LOW_ACCURACY_THRESHOLD_METERS;

  let createdCiId: string;
  try {
    createdCiId = await db.transaction(async (tx) => {
      const [storageObj] = await tx
        .insert(schema.storageObjects)
        .values({
          bucket: uploaded.bucket,
          objectKey: uploaded.objectKey,
          category: uploaded.category,
          ownerUserId: params.userId,
          mimeType: uploaded.processed.mimeType,
          byteSize: uploaded.processed.byteSize,
          width: uploaded.processed.width,
          height: uploaded.processed.height,
          sha256: uploaded.processed.sha256,
          retentionUntil: uploaded.retentionUntil,
        })
        .returning();

      const [ci] = await tx
        .insert(schema.fieldCheckIns)
        .values({
          jobId: job.id,
          userId: params.userId,
          jobTypeId: null,
          type: "END",
          latitude: params.fields.latitude,
          longitude: params.fields.longitude,
          accuracyMeters: params.fields.accuracyMeters,
          isLowAccuracy,
          detectedSiteId: siteMatch.detectedSiteId,
          distanceMeters: siteMatch.distanceMeters,
          storageObjectId: storageObj!.id,
          idempotencyKey: params.fields.idempotencyKey,
          note: params.fields.note ?? "",
          checkedAt: serverNow,
        })
        .returning();

      await tx
        .update(schema.fieldJobs)
        .set({
          status: "COMPLETED",
          endedAt: serverNow,
        })
        .where(eq(schema.fieldJobs.id, job.id));

      return ci!.id;
    });
  } catch (err) {
    await cleanupOrphanedUpload(uploaded);
    throw err;
  }

  const [updatedJob] = await db
    .select()
    .from(schema.fieldJobs)
    .where(eq(schema.fieldJobs.id, job.id))
    .limit(1);

  const [hydrated] = await hydrateFieldJobs([updatedJob!]);
  const ciDto = hydrated!.checkIns.find((c) => c.id === createdCiId)!;
  return { job: hydrated!, checkIn: ciDto, idempotentReplay: false };
}

export async function forceEndFieldJob(params: {
  authUser: AuthUserProfile;
  jobId: string;
  input: ForceEndFieldJobInput;
  reqMeta: RequestMeta;
}): Promise<FieldJobDto> {
  const [job] = await db
    .select()
    .from(schema.fieldJobs)
    .where(eq(schema.fieldJobs.id, params.jobId))
    .limit(1);

  if (!job) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "ไม่พบรอบงานที่ระบุ",
    });
  }

  const isOwner = job.userId === params.authUser.id;
  const canManage =
    params.authUser.roles.some((r) => r.code === "SUPER_ADMIN") ||
    params.authUser.permissions.includes(PERMISSIONS.FIELD_TRACKER_MANAGE);

  if (!isOwner && !canManage) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "คุณไม่มีสิทธิ์ปิดงานย้อนหลังของผู้อื่น",
    });
  }

  if (job.status !== "ONGOING") {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message: "รอบงานนี้ถูกปิดไปแล้ว",
    });
  }

  const endTime = new Date(params.input.endedAt);
  const now = new Date();
  if (Number.isNaN(endTime.getTime())) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "รูปแบบเวลาสิ้นสุดไม่ถูกต้อง",
    });
  }
  if (endTime > now) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "เวลาปิดงานย้อนหลังไม่สามารถเป็นอนาคตได้",
    });
  }
  if (endTime <= job.startedAt) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "เวลาปิดงานย้อนหลังต้องมากกว่าเวลาเริ่มงาน",
    });
  }

  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(schema.fieldJobs)
      .set({
        status: "COMPLETED",
        endedAt: endTime,
        isForceEnded: true,
        forceEndReason: params.input.reason || "ปิดงานย้อนหลัง (Force-end)",
      })
      .where(eq(schema.fieldJobs.id, job.id))
      .returning();

    await tx.insert(schema.auditLogs).values({
      actorUserId: params.authUser.id,
      action: "field_tracker.job.force_end",
      resourceType: "field_job",
      resourceId: job.id,
      summary: `Force-ended field job for user ${job.userId}`,
      metadata: {
        endedAt: endTime.toISOString(),
        reason: params.input.reason || null,
        selfForceEnd: isOwner,
      },
      ipAddress: params.reqMeta.ipAddress ?? null,
      userAgent: params.reqMeta.userAgent ?? null,
    });

    return row!;
  });

  const [hydrated] = await hydrateFieldJobs([updated]);
  return hydrated!;
}

// =============================================================================
// Query & Scope-Enforced Evidence / Routing
// =============================================================================

async function getDepartmentUserIds(departmentId: string): Promise<string[]> {
  const rows = await db
    .select({ userId: schema.employeeProfiles.userId })
    .from(schema.employeeProfiles)
    .where(eq(schema.employeeProfiles.departmentId, departmentId));
  return rows.map((r) => r.userId);
}

export async function listFieldJobs(params: {
  authUser: AuthUserProfile;
  query: ListFieldJobsQueryInput;
}): Promise<FieldJobDto[]> {
  const scope = hasFieldTrackerScope(params.authUser);
  const conditions = [];

  if (scope === "own") {
    conditions.push(eq(schema.fieldJobs.userId, params.authUser.id));
  } else if (scope === "department") {
    const deptId = params.authUser.employeeProfile?.department?.id;
    if (!deptId) {
      conditions.push(eq(schema.fieldJobs.userId, params.authUser.id));
    } else {
      const allowedUserIds = await getDepartmentUserIds(deptId);
      if (!allowedUserIds.includes(params.authUser.id)) {
        allowedUserIds.push(params.authUser.id);
      }
      if (params.query.userId && params.query.userId !== "ALL") {
        if (!allowedUserIds.includes(params.query.userId)) {
          return [];
        }
        conditions.push(eq(schema.fieldJobs.userId, params.query.userId));
      } else {
        conditions.push(inArray(schema.fieldJobs.userId, allowedUserIds));
      }
    }
  } else {
    // scope === "all"
    if (params.query.userId && params.query.userId !== "ALL") {
      conditions.push(eq(schema.fieldJobs.userId, params.query.userId));
    }
  }

  if (params.query.date) {
    conditions.push(eq(schema.fieldJobs.workDate, params.query.date));
  } else {
    if (params.query.from) {
      conditions.push(gte(schema.fieldJobs.workDate, params.query.from));
    }
    if (params.query.to) {
      conditions.push(lte(schema.fieldJobs.workDate, params.query.to));
    }
  }

  const rows = await db
    .select()
    .from(schema.fieldJobs)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(schema.fieldJobs.startedAt));

  return hydrateFieldJobs(rows);
}

export async function getAuthorizedFieldEvidenceObject(params: {
  authUser: AuthUserProfile;
  storageObjectId: string;
}): Promise<{
  body: Uint8Array;
  mimeType: string;
  byteSize: number;
  sha256: string;
}> {
  const [record] = await db
    .select()
    .from(schema.storageObjects)
    .where(
      and(
        eq(schema.storageObjects.id, params.storageObjectId),
        eq(schema.storageObjects.category, "field-tracker")
      )
    )
    .limit(1);

  if (!record || record.deletionStatus !== "ACTIVE") {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "ไม่พบไฟล์รูปภาพหลักฐาน",
    });
  }

  const scope = hasFieldTrackerScope(params.authUser);
  const isOwner = record.ownerUserId === params.authUser.id;

  if (!isOwner && scope !== "all") {
    const actorDeptId = params.authUser.employeeProfile?.department?.id;
    if (scope === "department" && actorDeptId) {
      const deptUserIds = await getDepartmentUserIds(actorDeptId);
      if (!record.ownerUserId || !deptUserIds.includes(record.ownerUserId)) {
        throw new AppError({
          statusCode: 403,
          code: ERROR_CODES.FORBIDDEN,
          message: "คุณไม่มีสิทธิ์เข้าถึงรูปภาพของพนักงานต่างแผนก",
        });
      }
    } else {
      throw new AppError({
        statusCode: 403,
        code: ERROR_CODES.FORBIDDEN,
        message: "คุณไม่มีสิทธิ์เข้าถึงรูปภาพหลักฐานนี้",
      });
    }
  }

  const obj = await getPrivateObject({
    bucket: record.bucket,
    objectKey: record.objectKey,
  });

  if (!obj) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "ไม่สามารถโหลดไฟล์รูปภาพจากระบบจัดเก็บได้",
    });
  }

  return {
    body: obj.body,
    mimeType: record.mimeType,
    byteSize: record.byteSize,
    sha256: record.sha256,
  };
}

/**
 * Optional server-side proxy to OpenRouteService (ORS) so ORS_API_KEY is never
 * exposed to the browser bundle. Gracefully falls back to straight-line points
 * when ORS_API_KEY is unset or ORS fails/times out.
 */
export async function fetchFieldRouteGeometry(
  input: FieldRouteGeometryInput
): Promise<FieldRouteGeometryResult> {
  const apiKey = env.ORS_API_KEY;
  if (!apiKey) {
    return {
      fallback: true,
      coordinates: input.coordinates,
      distanceMeters: null,
      durationSeconds: null,
    };
  }

  // ORS expects [longitude, latitude]
  const orsCoords = input.coordinates.map(([lat, lng]) => [lng, lat]);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(env.ORS_API_BASE_URL, {
      method: "POST",
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          Accept: "application/json, application/geo+json",
          Authorization: apiKey,
        },
        body: JSON.stringify({
          coordinates: orsCoords,
          preference: input.preference,
        }),
        signal: controller.signal,
      }
    );

    if (!res.ok) {
      return {
        fallback: true,
        coordinates: input.coordinates,
        distanceMeters: null,
        durationSeconds: null,
      };
    }

    const data = (await res.json()) as {
      features?: Array<{
        geometry?: { coordinates?: Array<[number, number]> };
        properties?: { summary?: { distance?: number; duration?: number } };
      }>;
    };

    const feature = data.features?.[0];
    const geoCoords = feature?.geometry?.coordinates;
    if (!geoCoords || geoCoords.length < 2) {
      return {
        fallback: true,
        coordinates: input.coordinates,
        distanceMeters: null,
        durationSeconds: null,
      };
    }

    return {
      fallback: false,
      coordinates: geoCoords.map(([lng, lat]) => [lat, lng] as [number, number]),
      distanceMeters: feature?.properties?.summary?.distance ?? null,
      durationSeconds: feature?.properties?.summary?.duration ?? null,
    };
  } catch {
    return {
      fallback: true,
      coordinates: input.coordinates,
      distanceMeters: null,
      durationSeconds: null,
    };
  } finally {
    clearTimeout(timer);
  }
}
