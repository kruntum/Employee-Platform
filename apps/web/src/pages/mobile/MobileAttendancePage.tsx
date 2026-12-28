import {
  CameraOutlined,
  CheckCircleFilled,
  CloseCircleFilled,
  EnvironmentOutlined,
  LogoutOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import type { AttendanceEventType, AttendanceSubmitResult } from "@employee-platform/shared";
import { ApiClientError } from "@employee-platform/api-client";
import { Alert, Button, Spin, Tag, Typography, theme } from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  captureVideoFrameAsFile,
  compressCapturedFile,
  generateIdempotencyKey,
  getCurrentGpsPosition,
  GpsCaptureError,
  type GpsReading,
} from "../../features/attendance/media-utils";
import {
  useCheckInMutation,
  useCheckOutMutation,
  useTodayAttendanceQuery,
} from "../../features/attendance/useAttendance";
import { useT } from "../../i18n";
import { apiClient } from "../../services/api";

const { Text } = Typography;

type CapturePhase =
  | "IDLE"
  | "PREPARING"
  | "CAMERA_READY"
  | "CAMERA_FALLBACK"
  | "SUBMITTING"
  | "SUCCESS"
  | "ERROR";

export function MobileAttendancePage() {
  const { token } = theme.useToken();
  const { t, bi, lang } = useT();
  const { data: today, isLoading, refetch } = useTodayAttendanceQuery();
  const checkInMutation = useCheckInMutation();
  const checkOutMutation = useCheckOutMutation();

  const [now, setNow] = useState(() => new Date());
  const [phase, setPhase] = useState<CapturePhase>("IDLE");
  const [activeAction, setActiveAction] = useState<AttendanceEventType>("CHECK_IN");
  const [gpsReading, setGpsReading] = useState<GpsReading | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorHint, setErrorHint] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<AttendanceSubmitResult | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const idempotencyKeyRef = useRef<string>("");
  const gpsAbortRef = useRef<AbortController | null>(null);

  // Live clock display (reference only; server records authoritative time)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      gpsAbortRef.current?.abort();
      stopCameraStream();
    };
  }, [stopCameraStream]);

  // Attach MediaStream once video element mounts in CAMERA_READY phase
  useEffect(() => {
    if (phase === "CAMERA_READY" && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {
        // Autoplay fallback handled by playsInline + muted
      });
    }
  }, [phase]);

  const startAttendanceFlow = useCallback(
    async (action: AttendanceEventType) => {
      if (phase === "PREPARING" || phase === "SUBMITTING") return;

      setActiveAction(action);
      setErrorMessage(null);
      setErrorHint(null);
      setLastResult(null);
      setGpsReading(null);
      idempotencyKeyRef.current = generateIdempotencyKey();
      setPhase("PREPARING");

      // Step 1: Request GPS position with watchPosition refinement (only when user taps attendance button)
      const maxAccuracyMeters = today?.gpsPolicy?.maxAccuracyMeters ?? 250;
      const warnAccuracyMeters = today?.gpsPolicy?.warnAccuracyMeters ?? 80;
      gpsAbortRef.current?.abort();
      const abortController = new AbortController();
      gpsAbortRef.current = abortController;

      try {
        const gps = await getCurrentGpsPosition(15000, {
          desiredAccuracyMeters: Math.min(50, warnAccuracyMeters),
          refineWindowMs: 8000,
          signal: abortController.signal,
          onProgress: (reading) => setGpsReading(reading),
        });
        setGpsReading(gps);

        // Pre-validate GPS accuracy before opening the camera so employees don't
        // capture a photo only to be rejected on submit.
        if (gps.accuracyMeters > maxAccuracyMeters) {
          stopCameraStream();
          const rounded = Math.round(gps.accuracyMeters);
          setErrorMessage(
            bi(
              `สัญญาณ GPS ไม่แม่นยำเพียงพอ (±${rounded} ม.) กรุณาเปิดโหมดความแม่นยำสูงหรือขยับไปในที่โล่งแล้วลองอีกครั้ง`,
              `GPS accuracy is too low (±${rounded}m, max ${maxAccuracyMeters}m). Please enable Precise Location or move to an open area and try again.`
            )
          );
          if (rounded >= 1000) {
            setErrorHint(
              bi(
                "คำแนะนำ: หากเปิดใช้ผ่านไอคอนหน้าจอหลักหรือ LINE ให้ตรวจสอบสิทธิ์ \"ตำแหน่งที่แม่นยำ (Precise Location)\" ของแอปนั้น หรือเปิดผ่าน Chrome / Safari โดยตรงแล้วลองใหม่",
                "Tip: If opened via a Home Screen icon or in-app browser, verify Precise Location is enabled for that browser/app, or open directly in Chrome / Safari."
              )
            );
          } else {
            setErrorHint(
              bi(
                "คำแนะนำ: ลองขยับเข้าใกล้หน้าต่างหรือพื้นที่โล่ง 2–3 วินาที แล้วกดลองอีกครั้ง",
                "Tip: Step closer to a window or open area for a few seconds, then tap Try Again."
              )
            );
          }
          setPhase("ERROR");
          return;
        }
      } catch (err) {
        if (abortController.signal.aborted) return;
        stopCameraStream();
        if (err instanceof GpsCaptureError) {
          setErrorMessage(err.message);
          if (err.code === "PERMISSION_DENIED") {
            setErrorHint(
              bi(
                "วิธีเปิดสิทธิ์: แตะไอคอนรูปกุญแจ/ตั้งค่าข้างแถบ URL → อนุญาตตำแหน่งที่ตั้ง (Location) แล้วรีเฟรชหน้า",
                "How to enable: tap the lock/settings icon in your browser address bar → Allow Location, then retry."
              )
            );
          }
        } else {
          setErrorMessage(
            bi(
              "ไม่สามารถระบุตำแหน่ง GPS ได้ กรุณาลองใหม่อีกครั้ง",
              "Unable to retrieve GPS location. Please try again."
            )
          );
        }
        setPhase("ERROR");
        return;
      }

      // Step 2: Request front camera with clear user-visible viewfinder (never silent)
      if (
        typeof navigator !== "undefined" &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === "function"
      ) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: "user" },
              width: { ideal: 1280 },
              height: { ideal: 960 },
            },
            audio: false,
          });
          streamRef.current = stream;
          setPhase("CAMERA_READY");
          return;
        } catch (camErr) {
          const name =
            camErr instanceof DOMException ? camErr.name : "";
          if (name === "NotAllowedError" || name === "PermissionDeniedError") {
            setErrorMessage(
              bi(
                "ไม่ได้รับอนุญาตให้เปิดกล้อง กรุณาเปิดสิทธิ์กล้อง (Camera) เพื่อถ่ายภาพยืนยันตัวตน",
                "Camera permission denied. Please allow Camera access to capture your attendance photo."
              )
            );
            setErrorHint(
              bi(
                "วิธีเปิดสิทธิ์: แตะไอคอนตั้งค่าข้างแถบ URL → อนุญาตกล้อง (Camera) แล้วลองใหม่อีกครั้ง",
                "How to enable: tap the site settings icon in your address bar → Allow Camera, then retry."
              )
            );
            setPhase("ERROR");
            return;
          }
          // Device has no getUserMedia stream or temporary issue -> offer native capture fallback
          setPhase("CAMERA_FALLBACK");
          return;
        }
      }

      // Browser lacks getUserMedia -> safe native camera capture fallback
      setPhase("CAMERA_FALLBACK");
    },
    [bi, phase, stopCameraStream, today?.gpsPolicy?.maxAccuracyMeters, today?.gpsPolicy?.warnAccuracyMeters]
  );

  const submitCapturedPhoto = useCallback(
    async (photoFile: File) => {
      if (!gpsReading) {
        setErrorMessage(
          bi("ไม่พบข้อมูลพิกัด GPS กรุณาลองใหม่", "GPS location missing. Please retry.")
        );
        setPhase("ERROR");
        return;
      }

      stopCameraStream();
      setPhase("SUBMITTING");

      const payload = {
        latitude: gpsReading.latitude,
        longitude: gpsReading.longitude,
        accuracyMeters: gpsReading.accuracyMeters,
        photo: photoFile,
        idempotencyKey: idempotencyKeyRef.current || generateIdempotencyKey(),
      };

      try {
        const res =
          activeAction === "CHECK_IN"
            ? await checkInMutation.mutateAsync(payload)
            : await checkOutMutation.mutateAsync(payload);

        setLastResult(res);
        setPhase("SUCCESS");
      } catch (err) {
        if (err instanceof ApiClientError) {
          setErrorMessage(err.message);
        } else if (!navigator.onLine) {
          setErrorMessage(
            bi(
              "ไม่มีการเชื่อมต่ออินเทอร์เน็ต ไม่สามารถยืนยันเวลาลงเวลาได้ กรุณาเชื่อมต่อเน็ตแล้วลองอีกครั้ง",
              "No internet connection. Attendance requires online verification—please reconnect and retry."
            )
          );
        } else {
          setErrorMessage(
            bi(
              "การส่งข้อมูลล้มเหลวหรือเครือข่ายช้า กรุณาลองใหม่อีกครั้ง",
              "Upload failed or timed out. Please try again."
            )
          );
        }
        setPhase("ERROR");
      }
    },
    [activeAction, bi, checkInMutation, checkOutMutation, gpsReading, stopCameraStream]
  );

  const handleLiveShutter = useCallback(async () => {
    if (!videoRef.current || phase !== "CAMERA_READY") return;
    try {
      const file = await captureVideoFrameAsFile(videoRef.current, 1600);
      await submitCapturedPhoto(file);
    } catch {
      setErrorMessage(
        bi("ไม่สามารถบันทึกภาพจากกล้องได้ กรุณาลองใหม่", "Could not capture photo from camera.")
      );
      setPhase("ERROR");
    }
  }, [bi, phase, submitCapturedPhoto]);

  const handleFallbackFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.files?.[0];
      e.target.value = "";
      if (!raw) return;
      const compressed = await compressCapturedFile(raw, 1600);
      await submitCapturedPhoto(compressed);
    },
    [submitCapturedPhoto]
  );

  const resetToIdle = useCallback(() => {
    stopCameraStream();
    setPhase("IDLE");
    setErrorMessage(null);
    setErrorHint(null);
  }, [stopCameraStream]);

  // Full-screen Camera Viewfinder Overlay (zero extra forms or site selectors)
  if (phase === "CAMERA_READY") {
    return (
      <div className="relative flex min-h-0 flex-1 flex-col justify-between bg-slate-950 p-4 text-white">
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-black/60 px-3.5 py-1.5 text-xs">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            <span>
              {gpsReading
                ? t("att.gps.ready", {
                    meters: Math.round(gpsReading.accuracyMeters),
                  })
                : t("att.gps.locating")}
            </span>
          </div>
        </div>

        <div className="my-auto flex flex-col items-center gap-3">
          <div className="relative aspect-[3/4] w-full max-w-[270px] overflow-hidden rounded-3xl border-2 border-white/75 bg-slate-900 shadow-2xl">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full -scale-x-100 object-cover"
            />
          </div>
          <span className="text-xs text-white/80">
            {t("att.camera.alignFace")}
          </span>
        </div>

        <div className="space-y-2 pb-1">
          <Button
            type="primary"
            size="large"
            block
            icon={<CameraOutlined />}
            onClick={() => void handleLiveShutter()}
            style={{
              height: 52,
              borderRadius: 16,
              backgroundColor: "#10b981",
              borderColor: "#10b981",
              fontWeight: 600,
            }}
          >
            {t("att.camera.captureSubmit")}
          </Button>
          <Button
            type="text"
            block
            onClick={resetToIdle}
            style={{ color: "rgba(255,255,255,0.75)" }}
          >
            {t("common.cancel")}
          </Button>
        </div>
      </div>
    );
  }

  // Safe Native Camera Input Fallback Overlay
  if (phase === "CAMERA_FALLBACK") {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 p-5 text-center">
        <CameraOutlined
          className="text-4xl"
          style={{ color: token.colorPrimary }}
        />
        <div className="text-base font-semibold">
          {bi("ถ่ายภาพยืนยันตัวตน", "Capture Attendance Photo")}
        </div>
        <Text type="secondary" className="max-w-xs text-xs">
          {bi(
            "กดปุ่มด้านล่างเพื่อเปิดกล้องโทรศัพท์ถ่ายรูปยืนยันการลงเวลา",
            "Tap below to open your phone camera and take your attendance photo."
          )}
        </Text>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="user"
          className="hidden"
          onChange={(e) => void handleFallbackFileChange(e)}
        />
        <Button
          type="primary"
          size="large"
          icon={<CameraOutlined />}
          onClick={() => fileInputRef.current?.click()}
          style={{ height: 48, borderRadius: 14 }}
        >
          {t("att.camera.fallbackBtn")}
        </Button>
        <Button type="text" onClick={resetToIdle}>
          {t("common.cancel")}
        </Button>
      </div>
    );
  }

  if (isLoading || !today) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  const checkInSiteName = today.record?.checkInSite
    ? lang === "th"
      ? today.record.checkInSite.nameTh
      : today.record.checkInSite.nameEn
    : null;

  const formattedDate = dayjs(now).format("dddd D MMM YYYY");
  const formattedTime = dayjs(now).format("HH:mm");

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-3 p-3.5">
      {/* Top Status Card */}
      <div
        className="shrink-0 rounded-2xl border p-4"
        style={{
          backgroundColor: token.colorBgContainer,
          borderColor: token.colorBorderSecondary,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-xs font-medium"
            style={{ color: token.colorTextSecondary }}
          >
            {formattedDate}
          </span>
          {today.dayStatus === "NOT_CHECKED_IN" && (
            <Tag color="default">{t("att.status.notCheckedIn")}</Tag>
          )}
          {today.dayStatus === "CHECKED_IN" && (
            <Tag color="success">{t("att.status.checkedIn")}</Tag>
          )}
          {today.dayStatus === "COMPLETED" && (
            <Tag color="blue">{t("att.status.completed")}</Tag>
          )}
        </div>

        <div className="mt-1 flex items-baseline justify-between">
          <div className="text-4xl font-bold tracking-tight tabular-nums">
            {formattedTime}
          </div>
          {today.record?.checkInAt && (
            <div className="text-right text-xs">
              <div style={{ color: token.colorTextSecondary }}>
                {bi("เข้างาน", "In")}{" "}
                <strong style={{ color: token.colorText }}>
                  {dayjs(today.record.checkInAt).format("HH:mm")}
                </strong>
              </div>
              {today.record.checkOutAt && (
                <div style={{ color: token.colorTextSecondary }}>
                  {bi("ออกงาน", "Out")}{" "}
                  <strong style={{ color: token.colorText }}>
                    {dayjs(today.record.checkOutAt).format("HH:mm")}
                  </strong>
                </div>
              )}
            </div>
          )}
        </div>

        {checkInSiteName && (
          <div
            className="mt-2.5 flex items-center justify-between border-t pt-2 text-xs"
            style={{ borderColor: token.colorBorderSecondary }}
          >
            <span style={{ color: token.colorTextSecondary }}>
              {t("att.site.detected")}
            </span>
            <span
              className="inline-flex items-center gap-1 font-semibold"
              style={{ color: token.colorPrimary }}
            >
              <EnvironmentOutlined />
              {checkInSiteName}
            </span>
          </div>
        )}
      </div>

      {/* Center Hero: One Primary Action / Processing / Feedback */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-2">
        {(phase === "PREPARING" || phase === "SUBMITTING") && (
          <div className="flex flex-col items-center gap-3 text-center">
            <Spin size="large" />
            <div className="text-sm font-semibold">
              {phase === "PREPARING"
                ? t("att.gps.locating")
                : t("att.camera.submitting")}
            </div>
            <Text type="secondary" className="text-xs">
              {phase === "PREPARING" && gpsReading
                ? bi(
                    `กำลังปรับความแม่นยำพิกัด GPS (±${Math.round(gpsReading.accuracyMeters)} ม.)...`,
                    `Refining GPS accuracy (±${Math.round(gpsReading.accuracyMeters)}m)...`
                  )
                : bi(
                    "กรุณารอสักครู่ ระบบกำลังดำเนินการให้อัตโนมัติ",
                    "Please wait while we verify automatically"
                  )}
            </Text>
          </div>
        )}

        {phase === "SUCCESS" && lastResult && (() => {
          const savedEv =
            lastResult.eventType === "CHECK_IN"
              ? lastResult.record.checkInEvidence
              : lastResult.record.checkOutEvidence;
          return (
            <div
              className="w-full rounded-2xl border p-4 text-center"
              style={{
                backgroundColor: token.colorBgContainer,
                borderColor: token.colorSuccessBorder,
              }}
            >
              <div className="flex items-center justify-center gap-2">
                <CheckCircleFilled
                  className="text-2xl"
                  style={{ color: token.colorSuccess }}
                />
                <span className="text-base font-bold">
                  {lastResult.eventType === "CHECK_IN"
                    ? bi("ลงเวลาเข้างานสำเร็จ", "Check-in Recorded")
                    : bi("ลงเวลาออกงานสำเร็จ", "Check-out Recorded")}
                </span>
              </div>

              {savedEv && (
                <div className="mx-auto mt-3 h-32 w-32 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-900">
                  <img
                    src={apiClient.attendance.getEvidenceContentUrl(
                      savedEv.storageObjectId
                    )}
                    alt="Attendance evidence"
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              <div
                className="mt-2.5 text-sm font-semibold"
                style={{ color: token.colorPrimary }}
              >
                <EnvironmentOutlined className="mr-1" />
                {lang === "th"
                  ? lastResult.detectedSite.nameTh
                  : lastResult.detectedSite.nameEn}
              </div>
              <div
                className="mt-0.5 text-xs"
                style={{ color: token.colorTextSecondary }}
              >
                {dayjs(lastResult.serverTimestamp).format("HH:mm:ss • D MMM YYYY")}
              </div>
              {lastResult.isSuspicious && (
                <Alert
                  className="mt-3 text-left"
                  type="warning"
                  showIcon
                  title={bi(
                    "บันทึกสำเร็จ (สัญญาณ GPS มีความคลาดเคลื่อนสูงกว่าปกติ)",
                    "Recorded with low GPS accuracy warning"
                  )}
                />
              )}
              <Button
                type="primary"
                block
                className="mt-3.5"
                onClick={() => {
                  setPhase("IDLE");
                  void refetch();
                }}
              >
                {bi("ตกลง", "Done")}
              </Button>
            </div>
          );
        })()}

        {phase === "ERROR" && (
          <div
            className="w-full rounded-2xl border p-5 text-center"
            style={{
              backgroundColor: token.colorBgContainer,
              borderColor: token.colorErrorBorder,
            }}
          >
            <CloseCircleFilled
              className="text-4xl"
              style={{ color: token.colorError }}
            />
            <div
              className="mt-2 text-sm font-bold"
              style={{ color: token.colorError }}
            >
              {bi("ไม่สามารถลงเวลาได้", "Unable to Record Attendance")}
            </div>
            <p className="mt-2 text-xs leading-relaxed">
              {errorMessage}
            </p>
            {errorHint && (
              <p
                className="mt-2 rounded-lg p-2 text-xs"
                style={{
                  backgroundColor: token.colorFillAlter,
                  color: token.colorTextSecondary,
                }}
              >
                {errorHint}
              </p>
            )}
            <div className="mt-4 flex gap-2">
              <Button block onClick={resetToIdle}>
                {t("common.close")}
              </Button>
              <Button
                type="primary"
                block
                icon={<ReloadOutlined />}
                onClick={() => void startAttendanceFlow(activeAction)}
              >
                {bi("ลองอีกครั้ง", "Try Again")}
              </Button>
            </div>
          </div>
        )}

        {phase === "IDLE" && today.primaryAction === "CHECK_IN" && (
          <div className="flex flex-col items-center gap-3.5">
            <button
              type="button"
              data-testid="mobile-checkin-btn"
              onClick={() => void startAttendanceFlow("CHECK_IN")}
              className="flex h-44 w-44 flex-col items-center justify-center gap-2 rounded-full text-white shadow-xl transition-transform active:scale-95"
              style={{
                background: `linear-gradient(135deg, ${token.colorPrimary} 0%, #10b981 100%)`,
              }}
            >
              <CameraOutlined className="text-4xl" />
              <span className="text-lg font-bold">
                {today.workScheduleMode === "FLEXIBLE"
                  ? today.sessions.length > 0
                    ? bi(
                        `เริ่มรอบที่ ${today.sessions.length + 1}`,
                        `Start Round ${today.sessions.length + 1}`
                      )
                    : bi("เริ่มงาน (รอบ 1)", "Start Shift (R1)")
                  : t("att.action.checkIn")}
              </span>
            </button>
            <Text
              type="secondary"
              className="max-w-[270px] text-center text-xs"
            >
              {today.workScheduleMode === "FLEXIBLE"
                ? bi(
                    "โหมดเวลายืดหยุ่น: สแกนเริ่ม-หยุดได้หลายรอบ ระบบรวมชั่วโมงจริงอัตโนมัติ",
                    "Flexible Mode: Start & pause multiple sessions; actual hours are summed automatically"
                  )
                : t("att.action.checkInSub")}
            </Text>
            {today.workScheduleMode === "FLEXIBLE" && today.sessions.length > 0 && (
              <div
                className="w-full rounded-xl border p-2.5 text-xs"
                style={{
                  backgroundColor: token.colorBgContainer,
                  borderColor: token.colorBorderSecondary,
                }}
              >
                <div className="mb-1 flex items-center justify-between font-semibold">
                  <span>{bi("รอบที่ทำไปแล้ววันนี้", "Completed Rounds Today")}</span>
                  <span style={{ color: token.colorPrimary }}>
                    {bi("สะสม", "Total")}{" "}
                    {(today.totalWorkedMinutesToday / 60).toFixed(2)}{" "}
                    {bi("ชม.", "h")}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {today.sessions.map((s) => (
                    <span
                      key={s.id}
                      className="rounded-md px-2 py-0.5 text-[11px]"
                      style={{
                        backgroundColor: token.colorFillAlter,
                        color: token.colorText,
                      }}
                    >
                      {bi(`รอบ ${s.sessionNumber}`, `R${s.sessionNumber}`)}:{" "}
                      {dayjs(s.clockInAt).format("HH:mm")}–
                      {s.clockOutAt ? dayjs(s.clockOutAt).format("HH:mm") : "..."}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {phase === "IDLE" && today.primaryAction === "CHECK_OUT" && (
          <div className="flex flex-col items-center gap-3.5">
            <button
              type="button"
              data-testid="mobile-checkout-btn"
              onClick={() => void startAttendanceFlow("CHECK_OUT")}
              className="flex h-44 w-44 flex-col items-center justify-center gap-2 rounded-full text-white shadow-xl transition-transform active:scale-95"
              style={{
                background: "linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)",
              }}
            >
              <LogoutOutlined className="text-4xl" />
              <span className="text-lg font-bold">
                {today.workScheduleMode === "FLEXIBLE"
                  ? bi(
                      `หยุดพัก / เลิก (รอบ ${today.openSession?.sessionNumber ?? 1})`,
                      `Pause / End (R${today.openSession?.sessionNumber ?? 1})`
                    )
                  : t("att.action.checkOut")}
              </span>
            </button>
            <Text
              type="secondary"
              className="max-w-[270px] text-center text-xs"
            >
              {today.workScheduleMode === "FLEXIBLE"
                ? bi(
                    `กำลังทำงานรอบที่ ${today.openSession?.sessionNumber ?? 1} (สะสมวันนี้ ${(today.totalWorkedMinutesToday / 60).toFixed(2)} ชม.) — ถ้าพักค่อยกดหยุด แล้วเริ่มรอบใหม่ได้`,
                    `Active Round ${today.openSession?.sessionNumber ?? 1} (Total ${(today.totalWorkedMinutesToday / 60).toFixed(2)}h) — Tap to pause or end shift`
                  )
                : t("att.action.checkOutSub")}
            </Text>
          </div>
        )}

        {phase === "IDLE" && today.primaryAction === "COMPLETED" && (
          <div className="flex flex-col items-center gap-3 text-center">
            <div
              className="flex h-24 w-24 items-center justify-center rounded-full"
              style={{
                backgroundColor: token.colorSuccessBg,
                color: token.colorSuccess,
              }}
            >
              <CheckCircleFilled className="text-5xl" />
            </div>
            <div className="text-base font-bold">
              {t("att.action.completedTitle")}
            </div>
            <Text type="secondary" className="max-w-xs text-xs">
              {t("att.action.completedSub")}
            </Text>
          </div>
        )}
      </div>
    </div>
  );
}
