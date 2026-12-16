export interface GpsReading {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
}

export type GpsErrorCode =
  | "UNSUPPORTED"
  | "PERMISSION_DENIED"
  | "POSITION_UNAVAILABLE"
  | "TIMEOUT";

export class GpsCaptureError extends Error {
  public readonly code: GpsErrorCode;
  constructor(code: GpsErrorCode, message: string) {
    super(message);
    this.name = "GpsCaptureError";
    this.code = code;
  }
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `att-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function getCurrentGpsPosition(
  timeoutMs = 15000
): Promise<GpsReading> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      reject(
        new GpsCaptureError(
          "UNSUPPORTED",
          "อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับการระบุตำแหน่ง GPS"
        )
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracyMeters: Math.round(pos.coords.accuracy * 10) / 10,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(
            new GpsCaptureError(
              "PERMISSION_DENIED",
              "ไม่ได้รับอนุญาตให้เข้าถึงตำแหน่ง GPS กรุณาเปิดสิทธิ์ตำแหน่ง (Location) ในการตั้งค่าเบราว์เซอร์แล้วลองใหม่"
            )
          );
          return;
        }
        if (err.code === err.TIMEOUT) {
          reject(
            new GpsCaptureError(
              "TIMEOUT",
              "ไม่สามารถรับสัญญาณ GPS ได้ภายในเวลาที่กำหนด กรุณาขยับไปในที่โล่งแล้วลองอีกครั้ง"
            )
          );
          return;
        }
        reject(
          new GpsCaptureError(
            "POSITION_UNAVAILABLE",
            "ไม่สามารถระบุตำแหน่ง GPS ได้ในขณะนี้ กรุณาตรวจสอบว่าเปิด GPS บนโทรศัพท์แล้ว"
          )
        );
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 0,
      }
    );
  });
}

function canvasToCompressedBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (webpBlob) => {
        if (webpBlob && webpBlob.type === "image/webp" && webpBlob.size > 0) {
          resolve(webpBlob);
          return;
        }
        // Safe fallback when WebP canvas encoding is unsupported (e.g., older Safari)
        canvas.toBlob(
          (jpegBlob) => {
            if (jpegBlob && jpegBlob.size > 0) {
              resolve(jpegBlob);
            } else {
              reject(new Error("Failed to encode attendance photo"));
            }
          },
          "image/jpeg",
          0.85
        );
      },
      "image/webp",
      0.84
    );
  });
}

/**
 * Resizes and compresses a video frame from live camera to <= 1600px WebP (or JPEG fallback).
 */
export async function captureVideoFrameAsFile(
  video: HTMLVideoElement,
  maxDimension = 1600
): Promise<File> {
  const srcWidth = video.videoWidth || 1280;
  const srcHeight = video.videoHeight || 720;
  const scale = Math.min(1, maxDimension / Math.max(srcWidth, srcHeight));
  const width = Math.max(1, Math.round(srcWidth * scale));
  const height = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable");
  }
  ctx.drawImage(video, 0, 0, width, height);

  const blob = await canvasToCompressedBlob(canvas);
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  return new File([blob], `attendance.${ext}`, { type: blob.type });
}

/**
 * Compresses a file selected from fallback native camera input before upload.
 */
export async function compressCapturedFile(
  file: File,
  maxDimension = 1600
): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(
      1,
      maxDimension / Math.max(bitmap.width, bitmap.height)
    );
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await canvasToCompressedBlob(canvas);
    const ext = blob.type === "image/webp" ? "webp" : "jpg";
    return new File([blob], `attendance.${ext}`, { type: blob.type });
  } catch {
    // Fallback to raw file; backend Sharp will validate & re-encode anyway
    return file;
  }
}
