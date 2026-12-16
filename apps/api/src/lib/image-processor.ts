import { createHash } from "node:crypto";
import { ERROR_CODES } from "@employee-platform/shared";
import sharp from "sharp";
import { AppError } from "../shared/app-error";

export const MAX_ATTENDANCE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB raw upload ceiling
export const MAX_IMAGE_DIMENSION = 1600;
export const MAX_INPUT_PIXELS = 40_000_000; // ~6324x6324 max to prevent decompression bombs
export const WEBP_QUALITY = 84;

export interface ProcessedImageResult {
  buffer: Buffer;
  mimeType: "image/webp";
  byteSize: number;
  width: number;
  height: number;
  sha256: string;
}

/**
 * Validates actual image contents (never trusting client filename or MIME),
 * normalizes orientation, resizes to <= 1600x1600 preserving aspect ratio,
 * strips EXIF/metadata, re-encodes to WebP (quality 84), and computes SHA-256.
 */
export async function processAttendanceImage(
  rawBytes: Uint8Array | Buffer
): Promise<ProcessedImageResult> {
  if (!rawBytes || rawBytes.byteLength === 0) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.INVALID_IMAGE,
      message: "กรุณาถ่ายภาพยืนยันตัวตนก่อนลงเวลา (Image file is required)",
    });
  }

  if (rawBytes.byteLength > MAX_ATTENDANCE_UPLOAD_BYTES) {
    throw new AppError({
      statusCode: 413,
      code: ERROR_CODES.INVALID_IMAGE,
      message: "ไฟล์รูปภาพมีขนาดใหญ่เกินกำหนด (สูงสุด 10 MB)",
    });
  }

  try {
    const inputBuffer = Buffer.isBuffer(rawBytes)
      ? rawBytes
      : Buffer.from(rawBytes);

    // Decode & inspect actual image binary headers via Sharp
    const probe = sharp(inputBuffer, {
      limitInputPixels: MAX_INPUT_PIXELS,
      failOn: "error",
    });
    const meta = await probe.metadata();

    if (!meta.format || !meta.width || !meta.height) {
      throw new Error("Unsupported or unreadable image format");
    }

    const allowedFormats = new Set(["jpeg", "png", "webp", "heif", "avif"]);
    if (!allowedFormats.has(meta.format)) {
      throw new Error(`Disallowed image format: ${meta.format}`);
    }

    // Re-encode to WebP, auto-rotate from EXIF, strip EXIF/metadata (Sharp default)
    const { data, info } = await sharp(inputBuffer, {
      limitInputPixels: MAX_INPUT_PIXELS,
      failOn: "error",
    })
      .rotate()
      .resize({
        width: MAX_IMAGE_DIMENSION,
        height: MAX_IMAGE_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: WEBP_QUALITY, effort: 4 })
      .toBuffer({ resolveWithObject: true });

    const sha256 = createHash("sha256").update(data).digest("hex");

    return {
      buffer: data,
      mimeType: "image/webp",
      byteSize: info.size,
      width: info.width,
      height: info.height,
      sha256,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.INVALID_IMAGE,
      message:
        "ไฟล์รูปภาพไม่ถูกต้องหรือไม่สามารถประมวลผลได้ กรุณาถ่ายภาพใหม่อีกครั้ง",
    });
  }
}
