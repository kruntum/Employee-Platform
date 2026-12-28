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

export interface GpsCaptureOptions {
  /** Target accuracy in meters; resolves immediately once reached (default: 50). */
  desiredAccuracyMeters?: number;
  /** How long (ms) to keep refining after the first coarse fix arrives (default: 8000). */
  refineWindowMs?: number;
  /** Optional callback invoked whenever a more accurate reading arrives. */
  onProgress?: (reading: GpsReading) => void;
  /** Optional AbortSignal to cancel GPS watching early (e.g. on unmount). */
  signal?: AbortSignal;
}

export function getCurrentGpsPosition(
  timeoutMs = 15000,
  options?: GpsCaptureOptions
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

    const desiredAccuracy = options?.desiredAccuracyMeters ?? 50;
    const refineWindowMs = Math.min(options?.refineWindowMs ?? 8000, timeoutMs);
    const signal = options?.signal;

    let settled = false;
    let watchId: number | null = null;
    let deadlineTimer: number | null = null;
    let refineTimer: number | null = null;
    let bestReading: GpsReading | null = null;

    const cleanup = () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
      }
      if (deadlineTimer !== null) {
        window.clearTimeout(deadlineTimer);
        deadlineTimer = null;
      }
      if (refineTimer !== null) {
        window.clearTimeout(refineTimer);
        refineTimer = null;
      }
      if (signal) {
        signal.removeEventListener("abort", onAbort);
      }
    };

    const finishResolve = (reading: GpsReading) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(reading);
    };

    const finishReject = (err: GpsCaptureError) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const onAbort = () => {
      finishReject(
        new GpsCaptureError(
          "TIMEOUT",
          "ยกเลิกการดึงตำแหน่ง GPS แล้ว"
        )
      );
    };

    if (signal?.aborted) {
      onAbort();
      return;
    }
    signal?.addEventListener("abort", onAbort, { once: true });

    deadlineTimer = window.setTimeout(() => {
      if (bestReading) {
        finishResolve(bestReading);
      } else {
        finishReject(
          new GpsCaptureError(
            "TIMEOUT",
            "ไม่สามารถรับสัญญาณ GPS ได้ภายในเวลาที่กำหนด กรุณาขยับไปในที่โล่งแล้วลองอีกครั้ง"
          )
        );
      }
    }, timeoutMs);

    // Use watchPosition instead of single getCurrentPosition so Android/iOS can
    // upgrade an initial coarse network/cell-tower fix (e.g. ±2000m) to a true
    // high-accuracy GNSS/Wi-Fi fix within the refine window.
    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (settled) return;
        const rawAccuracy = pos.coords.accuracy;
        const accuracyMeters =
          Number.isFinite(rawAccuracy) && rawAccuracy > 0
            ? Math.round(rawAccuracy * 10) / 10
            : 9999;

        const reading: GpsReading = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracyMeters,
        };

        if (!bestReading || reading.accuracyMeters < bestReading.accuracyMeters) {
          bestReading = reading;
          options?.onProgress?.(reading);
        }

        // Fast path: already accurate enough -> resolve immediately with zero extra wait
        if (bestReading.accuracyMeters <= desiredAccuracy) {
          finishResolve(bestReading);
          return;
        }

        // Start refinement window after the first reading arrives so coarse
        // fixes have time to settle without waiting the full deadline unnecessarily.
        if (refineTimer === null) {
          refineTimer = window.setTimeout(() => {
            if (bestReading) {
              finishResolve(bestReading);
            }
          }, refineWindowMs);
        }
      },
      (err) => {
        if (settled) return;
        if (err.code === err.PERMISSION_DENIED) {
          finishReject(
            new GpsCaptureError(
              "PERMISSION_DENIED",
              "ไม่ได้รับอนุญาตให้เข้าถึงตำแหน่ง GPS กรุณาเปิดสิทธิ์ตำแหน่ง (Location) ในการตั้งค่าเบราว์เซอร์แล้วลองใหม่"
            )
          );
          return;
        }
        // If we already captured at least one fix before a transient timeout/unavailable,
        // return the best reading we have instead of failing outright.
        if (bestReading) {
          finishResolve(bestReading);
          return;
        }
        if (err.code === err.TIMEOUT) {
          finishReject(
            new GpsCaptureError(
              "TIMEOUT",
              "ไม่สามารถรับสัญญาณ GPS ได้ภายในเวลาที่กำหนด กรุณาขยับไปในที่โล่งแล้วลองอีกครั้ง"
            )
          );
          return;
        }
        finishReject(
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
