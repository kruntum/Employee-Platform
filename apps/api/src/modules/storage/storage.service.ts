import { createHash, randomUUID } from "node:crypto";
import { ERROR_CODES } from "@employee-platform/shared";
import { eq } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { db } from "../../lib/db";
import { env } from "../../lib/env";
import {
  processAttendanceImage,
  type ProcessedImageResult,
} from "../../lib/image-processor";
import { AppError } from "../../shared/app-error";
import {
  deletePrivateObjectBestEffort,
  getPrivateObject,
  putPrivateObject,
} from "./minio.client";

export type StorageCategory =
  | "attendance"
  | "field-tracker"
  | "leave-attachments"
  | "employee-profiles"
  | "other-documents";

/**
 * Generate randomized, PII-free object key inside the private bucket.
 * Example: attendance/2026/12/f9e4c3b1-....webp
 */
export function buildRandomizedObjectKey(
  category: StorageCategory,
  extension: string,
  now: Date = new Date()
): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${category}/${year}/${month}/${randomUUID()}.${extension}`;
}

export interface UploadedPrivateImage {
  bucket: string;
  objectKey: string;
  category: StorageCategory;
  processed: ProcessedImageResult;
  retentionUntil: Date;
}

/**
 * Validates, re-encodes to WebP via Sharp, and uploads an attendance photo to private MinIO.
 */
export async function processAndUploadAttendancePhoto(
  rawBytes: Uint8Array | Buffer,
  retentionDays: number = env.ATTENDANCE_RETENTION_DAYS
): Promise<UploadedPrivateImage> {
  return processAndUploadPrivatePhoto("attendance", rawBytes, retentionDays);
}

export async function processAndUploadFieldPhoto(
  rawBytes: Uint8Array | Buffer,
  retentionDays: number = env.ATTENDANCE_RETENTION_DAYS
): Promise<UploadedPrivateImage> {
  return processAndUploadPrivatePhoto("field-tracker", rawBytes, retentionDays);
}

async function processAndUploadPrivatePhoto(
  category: "attendance" | "field-tracker",
  rawBytes: Uint8Array | Buffer,
  retentionDays: number = env.ATTENDANCE_RETENTION_DAYS
): Promise<UploadedPrivateImage> {
  const processed = await processAttendanceImage(rawBytes);
  const now = new Date();
  const bucket = env.MINIO_BUCKET;
  const objectKey = buildRandomizedObjectKey(category, "webp", now);
  const retentionUntil = new Date(
    now.getTime() + retentionDays * 24 * 60 * 60 * 1000
  );

  try {
    await putPrivateObject({
      bucket,
      objectKey,
      body: processed.buffer,
      contentType: processed.mimeType,
      sha256: processed.sha256,
    });
  } catch {
    throw new AppError({
      statusCode: 503,
      code: ERROR_CODES.SERVICE_UNAVAILABLE,
      message:
        "ไม่สามารถบันทึกไฟล์หลักฐานลงระบบจัดเก็บได้ชั่วคราว กรุณาลองใหม่อีกครั้ง",
    });
  }

  return {
    bucket,
    objectKey,
    category,
    processed,
    retentionUntil,
  };
}

export async function cleanupOrphanedUpload(
  uploaded: Pick<UploadedPrivateImage, "bucket" | "objectKey">
): Promise<void> {
  await deletePrivateObjectBestEffort({
    bucket: uploaded.bucket,
    objectKey: uploaded.objectKey,
  });
}

export interface UploadedLeaveAttachment {
  bucket: string;
  objectKey: string;
  category: "leave-attachments";
  mimeType: string;
  byteSize: number;
  width: number | null;
  height: number | null;
  sha256: string;
  retentionUntil: Date;
}

const MAX_LEAVE_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Validates and uploads a leave attachment (PDF or Image) to private MinIO (`leave-attachments/`).
 * - PDFs are verified by `%PDF-` magic header bytes.
 * - Images (JPEG/PNG/WebP) are decoded & re-encoded to EXIF-stripped WebP via Sharp.
 */
export async function processAndUploadLeaveAttachment(
  rawBytes: Uint8Array | Buffer,
  retentionDays: number = env.ATTENDANCE_RETENTION_DAYS
): Promise<UploadedLeaveAttachment> {
  if (!rawBytes || rawBytes.byteLength === 0) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "กรุณาเลือกไฟล์แนบ (File is required)",
    });
  }
  if (rawBytes.byteLength > MAX_LEAVE_ATTACHMENT_BYTES) {
    throw new AppError({
      statusCode: 413,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "ไฟล์แนบมีขนาดใหญ่เกิน 10 MB",
    });
  }

  const now = new Date();
  const bucket = env.MINIO_BUCKET;
  const retentionUntil = new Date(
    now.getTime() + retentionDays * 24 * 60 * 60 * 1000
  );

  // Detect PDF magic bytes (%PDF-)
  const isPdf =
    rawBytes.byteLength >= 5 &&
    rawBytes[0] === 0x25 &&
    rawBytes[1] === 0x50 &&
    rawBytes[2] === 0x44 &&
    rawBytes[3] === 0x46 &&
    rawBytes[4] === 0x2d;

  if (isPdf) {
    const buffer = Buffer.isBuffer(rawBytes) ? rawBytes : Buffer.from(rawBytes);
    const sha256 = createHash("sha256").update(buffer).digest("hex");
    const objectKey = buildRandomizedObjectKey("leave-attachments", "pdf", now);

    try {
      await putPrivateObject({
        bucket,
        objectKey,
        body: buffer,
        contentType: "application/pdf",
        sha256,
      });
    } catch {
      throw new AppError({
        statusCode: 503,
        code: ERROR_CODES.SERVICE_UNAVAILABLE,
        message: "ไม่สามารถอัปโหลดไฟล์แนบได้ชั่วคราว กรุณาลองใหม่อีกครั้ง",
      });
    }

    return {
      bucket,
      objectKey,
      category: "leave-attachments",
      mimeType: "application/pdf",
      byteSize: buffer.byteLength,
      width: null,
      height: null,
      sha256,
      retentionUntil,
    };
  }

  // Otherwise validate & re-encode as WebP image via Sharp
  const processed = await processAttendanceImage(rawBytes);
  const objectKey = buildRandomizedObjectKey("leave-attachments", "webp", now);

  try {
    await putPrivateObject({
      bucket,
      objectKey,
      body: processed.buffer,
      contentType: processed.mimeType,
      sha256: processed.sha256,
    });
  } catch {
    throw new AppError({
      statusCode: 503,
      code: ERROR_CODES.SERVICE_UNAVAILABLE,
      message: "ไม่สามารถอัปโหลดไฟล์แนบได้ชั่วคราว กรุณาลองใหม่อีกครั้ง",
    });
  }

  return {
    bucket,
    objectKey,
    category: "leave-attachments",
    mimeType: processed.mimeType,
    byteSize: processed.byteSize,
    width: processed.width,
    height: processed.height,
    sha256: processed.sha256,
    retentionUntil,
  };
}

/**
 * Retrieves a private object from MinIO after verifying ownership or management permission.
 */
export async function getAuthorizedPrivateObject(params: {
  objectId: string;
  actorUserId: string;
  canViewAllAttendance: boolean;
}): Promise<{
  body: Uint8Array;
  mimeType: string;
  byteSize: number;
  sha256: string;
}> {
  const [record] = await db
    .select()
    .from(schema.storageObjects)
    .where(eq(schema.storageObjects.id, params.objectId))
    .limit(1);

  if (!record || record.deletionStatus !== "ACTIVE") {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Object not found",
    });
  }

  const isOwner = record.ownerUserId === params.actorUserId;
  if (!isOwner && !params.canViewAllAttendance) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "You do not have permission to access this private file",
    });
  }

  const obj = await getPrivateObject({
    bucket: record.bucket,
    objectKey: record.objectKey,
  });

  if (!obj) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Stored file content is unavailable",
    });
  }

  return {
    body: obj.body,
    mimeType: record.mimeType,
    byteSize: record.byteSize,
    sha256: record.sha256,
  };
}
