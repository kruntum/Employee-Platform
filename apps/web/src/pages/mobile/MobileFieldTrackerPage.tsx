import {
  CameraOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleFilled,
  EnvironmentOutlined,
  FlagOutlined,
  PlusOutlined,
  ReloadOutlined,
  RetweetOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { ApiClientError } from "@employee-platform/api-client";
import type { FieldCheckInType } from "@employee-platform/shared";
import {
  App,
  Button,
  DatePicker,
  Empty,
  Image,
  Input,
  Modal,
  Spin,
  Tag,
  Typography,
  theme,
} from "antd";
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
  useActiveFieldJobQuery,
  useAddFieldCheckpointMutation,
  useEndFieldJobMutation,
  useFieldJobsQuery,
  useFieldJobTypesQuery,
  useForceEndFieldJobMutation,
  useStartFieldJobMutation,
} from "../../features/field-tracker/useFieldTracker";
import { useT } from "../../i18n";
import { apiClient } from "../../services/api";

const { Text } = Typography;

type CapturePhase =
  | "IDLE"
  | "PREPARE_FORM"
  | "LOCATING"
  | "CAMERA_READY"
  | "CAMERA_FALLBACK"
  | "SUBMITTING"
  | "ERROR";

function formatElapsed(startedAt: string, endedAt?: string | null, nowMs = Date.now()) {
  const end = endedAt ? new Date(endedAt).getTime() : nowMs;
  const diff = Math.max(0, end - new Date(startedAt).getTime());
  const h = Math.floor(diff / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  return h > 0 ? `${h} ชม. ${m} นาที` : `${m} นาที`;
}

export function MobileFieldTrackerPage() {
  const { token } = theme.useToken();
  const { bi } = useT();
  const { message } = App.useApp();

  const todayStr = dayjs().format("YYYY-MM-DD");
  const { data: activeJob, isLoading: loadingActive } = useActiveFieldJobQuery();
  const { data: jobTypes = [] } = useFieldJobTypesQuery(false);
  const { data: todayJobs = [] } = useFieldJobsQuery({ date: todayStr });

  const startMutation = useStartFieldJobMutation();
  const checkpointMutation = useAddFieldCheckpointMutation();
  const endMutation = useEndFieldJobMutation();
  const forceEndMutation = useForceEndFieldJobMutation();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [phase, setPhase] = useState<CapturePhase>("IDLE");
  const [pendingAction, setPendingAction] = useState<FieldCheckInType>("START");
  const [selectedJobTypeId, setSelectedJobTypeId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [gpsReading, setGpsReading] = useState<GpsReading | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Force-end modal state
  const [forceEndOpen, setForceEndOpen] = useState(false);
  const [forceEndAt, setForceEndAt] = useState<dayjs.Dayjs | null>(null);
  const [forceEndReason, setForceEndReason] = useState("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const idempotencyKeyRef = useRef<string>("");
  const gpsAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(t);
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

  useEffect(() => {
    if (phase === "CAMERA_READY" && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {});
    }
  }, [phase]);

  const openCamera = useCallback(
    async (mode: "environment" | "user") => {
      stopCameraStream();
      if (
        typeof navigator !== "undefined" &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === "function"
      ) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1280 },
              height: { ideal: 960 },
            },
            audio: false,
          });
          streamRef.current = stream;
          setPhase("CAMERA_READY");
          return;
        } catch (err) {
          const name = err instanceof DOMException ? err.name : "";
          if (name === "NotAllowedError" || name === "PermissionDeniedError") {
            setErrorMessage(
              bi(
                "ไม่ได้รับอนุญาตให้เปิดกล้อง กรุณาเปิดสิทธิ์กล้อง (Camera) แล้วลองใหม่อีกครั้ง",
                "Camera permission denied. Please allow camera access and try again."
              )
            );
            setPhase("ERROR");
            return;
          }
          setPhase("CAMERA_FALLBACK");
          return;
        }
      }
      setPhase("CAMERA_FALLBACK");
    },
    [bi, stopCameraStream]
  );

  const beginActionForm = (action: FieldCheckInType) => {
    setPendingAction(action);
    setSelectedJobTypeId(action === "CHECKPOINT" ? (jobTypes[0]?.id ?? null) : null);
    setNote("");
    setErrorMessage(null);
    setGpsReading(null);
    setFacingMode("environment");
    setPhase("PREPARE_FORM");
  };

  const proceedToGpsAndCamera = useCallback(async () => {
    if (pendingAction === "CHECKPOINT" && jobTypes.length > 0 && !selectedJobTypeId) {
      message.warning(bi("กรุณาเลือกประเภทงานก่อนถ่ายรูป", "Please select a job type first"));
      return;
    }

    idempotencyKeyRef.current = generateIdempotencyKey();
    setPhase("LOCATING");
    setGpsReading(null);
    setErrorMessage(null);

    gpsAbortRef.current?.abort();
    const controller = new AbortController();
    gpsAbortRef.current = controller;

    try {
      const gps = await getCurrentGpsPosition(15000, {
        desiredAccuracyMeters: 50,
        refineWindowMs: 7000,
        signal: controller.signal,
        onProgress: (r) => setGpsReading(r),
      });
      setGpsReading(gps);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof GpsCaptureError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          bi("ไม่สามารถดึงพิกัด GPS ได้ กรุณาลองใหม่", "Unable to retrieve GPS location.")
        );
      }
      setPhase("ERROR");
      return;
    }

    await openCamera(facingMode);
  }, [bi, facingMode, jobTypes.length, message, openCamera, pendingAction, selectedJobTypeId]);

  const toggleFacingMode = async () => {
    const next = facingMode === "environment" ? "user" : "environment";
    setFacingMode(next);
    await openCamera(next);
  };

  const submitPhoto = useCallback(
    async (photoFile: File) => {
      if (!gpsReading) {
        setErrorMessage(bi("ไม่พบข้อมูลพิกัด GPS กรุณาลองใหม่", "GPS reading missing."));
        setPhase("ERROR");
        return;
      }

      stopCameraStream();
      setPhase("SUBMITTING");

      const basePayload = {
        latitude: gpsReading.latitude,
        longitude: gpsReading.longitude,
        accuracyMeters: gpsReading.accuracyMeters,
        photo: photoFile,
        idempotencyKey: idempotencyKeyRef.current || generateIdempotencyKey(),
        note: note.trim(),
        jobTypeId: pendingAction === "CHECKPOINT" ? selectedJobTypeId : null,
      };

      try {
        if (pendingAction === "START") {
          await startMutation.mutateAsync(basePayload);
          message.success(bi("เริ่มงานออกนอกพื้นที่สำเร็จ", "Field job started"));
        } else if (pendingAction === "CHECKPOINT" && activeJob) {
          await checkpointMutation.mutateAsync({ ...basePayload, jobId: activeJob.id });
          message.success(bi("บันทึกจุดเช็กอินสำเร็จ", "Checkpoint recorded"));
        } else if (pendingAction === "END" && activeJob) {
          await endMutation.mutateAsync({ ...basePayload, jobId: activeJob.id });
          message.success(bi("จบงานออกนอกพื้นที่สำเร็จ", "Field job completed"));
        }
        setPhase("IDLE");
      } catch (err) {
        if (err instanceof ApiClientError) {
          setErrorMessage(err.message);
        } else {
          setErrorMessage(
            bi(
              "ส่งข้อมูลไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่",
              "Submission failed. Please check your connection and retry."
            )
          );
        }
        setPhase("ERROR");
      }
    },
    [
      activeJob,
      bi,
      checkpointMutation,
      endMutation,
      gpsReading,
      message,
      note,
      pendingAction,
      selectedJobTypeId,
      startMutation,
      stopCameraStream,
    ]
  );

  const handleLiveShutter = async () => {
    if (!videoRef.current || phase !== "CAMERA_READY") return;
    try {
      const file = await captureVideoFrameAsFile(videoRef.current, 1280);
      await submitPhoto(file);
    } catch {
      setErrorMessage(bi("ไม่สามารถถ่ายภาพได้ กรุณาลองใหม่", "Failed to capture image."));
      setPhase("ERROR");
    }
  };

  const handleFallbackFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.files?.[0];
    e.target.value = "";
    if (!raw) return;
    const compressed = await compressCapturedFile(raw, 1280);
    await submitPhoto(compressed);
  };

  const handleForceEndSubmit = async () => {
    if (!activeJob || !forceEndAt) {
      message.warning(bi("กรุณาเลือกเวลาที่จบงานจริง", "Please select end time"));
      return;
    }
    try {
      await forceEndMutation.mutateAsync({
        jobId: activeJob.id,
        endedAt: forceEndAt.toISOString(),
        reason: forceEndReason.trim(),
      });
      message.success(bi("ปิดงานย้อนหลังสำเร็จ", "Job closed retroactively"));
      setForceEndOpen(false);
      setForceEndReason("");
    } catch (err) {
      message.error(
        err instanceof ApiClientError
          ? err.message
          : bi("ไม่สามารถปิดงานย้อนหลังได้", "Failed to close job")
      );
    }
  };

  const resetToIdle = () => {
    gpsAbortRef.current?.abort();
    stopCameraStream();
    setPhase("IDLE");
    setErrorMessage(null);
  };

  // Fullscreen Camera Viewfinder (rear camera default + front toggle)
  if (phase === "CAMERA_READY") {
    const isLowAcc = (gpsReading?.accuracyMeters ?? 0) > 250;
    return (
      <div className="relative flex min-h-0 flex-1 flex-col justify-between bg-slate-950 p-4 text-white">
        <div className="flex items-center justify-between gap-2">
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs ${
              isLowAcc
                ? "border-amber-400/50 bg-amber-950/70 text-amber-200"
                : "border-emerald-400/40 bg-black/60 text-white"
            }`}
          >
            {isLowAcc ? (
              <WarningOutlined className="text-amber-400" />
            ) : (
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            )}
            <span>
              GPS ±{Math.round(gpsReading?.accuracyMeters ?? 0)} {bi("ม.", "m")}
              {isLowAcc ? bi(" (สัญญาณอ่อน — บันทึกได้)", " (Low accuracy)") : ""}
            </span>
          </div>

          <Button
            size="small"
            shape="round"
            icon={<RetweetOutlined />}
            onClick={() => void toggleFacingMode()}
          >
            {facingMode === "environment" ? bi("สลับกล้องหน้า", "Front") : bi("สลับกล้องหลัง", "Rear")}
          </Button>
        </div>

        <div className="my-auto flex flex-col items-center gap-3">
          <div className="relative aspect-[3/4] w-full max-w-[300px] overflow-hidden rounded-3xl border-2 border-white/75 bg-slate-900 shadow-2xl">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`h-full w-full object-cover ${
                facingMode === "user" ? "-scale-x-100" : ""
              }`}
            />
          </div>
          <span className="text-xs text-white/80">
            {pendingAction === "START"
              ? bi("ถ่ายภาพจุดเริ่มต้นออกนอกพื้นที่", "Capture start photo")
              : pendingAction === "CHECKPOINT"
                ? bi("ถ่ายภาพหลักฐานจุดแวะทำงาน", "Capture checkpoint photo")
                : bi("ถ่ายภาพยืนยันจบงาน", "Capture end photo")}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 pb-2">
          <Button ghost onClick={resetToIdle}>
            {bi("ยกเลิก", "Cancel")}
          </Button>
          <button
            type="button"
            onClick={() => void handleLiveShutter()}
            className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-white/20 active:scale-95"
            aria-label="Capture photo"
          >
            <div className="h-12 w-12 rounded-full bg-white" />
          </button>
          <div className="w-16" />
        </div>
      </div>
    );
  }

  if (phase === "CAMERA_FALLBACK") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture={facingMode}
          className="hidden"
          onChange={(e) => void handleFallbackFile(e)}
        />
        <CameraOutlined className="text-5xl" style={{ color: token.colorPrimary }} />
        <div className="text-base font-bold">
          {bi("ถ่ายภาพหลักฐานผ่านกล้องมือถือ", "Capture photo using device camera")}
        </div>
        <Button
          type="primary"
          size="large"
          icon={<CameraOutlined />}
          onClick={() => fileInputRef.current?.click()}
          style={{ height: 48, borderRadius: 14 }}
        >
          {bi("เปิดกล้องถ่ายภาพ", "Open Camera")}
        </Button>
        <Button type="text" onClick={resetToIdle}>
          {bi("ยกเลิก", "Cancel")}
        </Button>
      </div>
    );
  }

  if (loadingActive) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  const completedToday = todayJobs.filter((j) => j.status === "COMPLETED");

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3.5">
      {/* Phase: Prepare Form (Select Job Type & Note before GPS + Camera) */}
      {phase === "PREPARE_FORM" && (
        <div
          className="rounded-2xl border p-4"
          style={{
            backgroundColor: token.colorBgContainer,
            borderColor: token.colorBorderSecondary,
          }}
        >
          <div className="mb-3 text-base font-bold">
            {pendingAction === "START"
              ? bi("เริ่มงานออกนอกพื้นที่", "Start Off-site Field Job")
              : pendingAction === "CHECKPOINT"
                ? bi("บันทึกจุดแวะทำงาน (Checkpoint)", "Record Checkpoint")
                : bi("จบงานออกนอกพื้นที่", "End Field Job")}
          </div>

          {pendingAction === "CHECKPOINT" && (
            <div className="mb-4">
              <div className="mb-2 text-xs font-semibold" style={{ color: token.colorTextSecondary }}>
                {bi("เลือกประเภทงาน", "Select Job Type")}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {jobTypes.map((jt) => {
                  const selected = selectedJobTypeId === jt.id;
                  return (
                    <button
                      key={jt.id}
                      type="button"
                      onClick={() => setSelectedJobTypeId(jt.id)}
                      className="flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-all"
                      style={{
                        borderColor: selected ? jt.color : token.colorBorderSecondary,
                        backgroundColor: selected ? `${jt.color}18` : token.colorBgContainer,
                        boxShadow: selected ? `0 0 0 1px ${jt.color}` : "none",
                      }}
                    >
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: jt.color }}
                      />
                      <span className="truncate">{jt.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mb-4">
            <div className="mb-1.5 text-xs font-semibold" style={{ color: token.colorTextSecondary }}>
              {bi("หมายเหตุ / สถานที่ (ไม่บังคับ)", "Note / Location (Optional)")}
            </div>
            <Input.TextArea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={bi(
                "เช่น ด่านศุลกากร, ท่าเรือ, พบลูกค้า...",
                "e.g. Customs checkpoint, port, client site..."
              )}
              maxLength={500}
            />
          </div>

          <div className="flex gap-2">
            <Button block onClick={resetToIdle}>
              {bi("ยกเลิก", "Cancel")}
            </Button>
            <Button
              type="primary"
              block
              icon={<CameraOutlined />}
              onClick={() => void proceedToGpsAndCamera()}
            >
              {bi("ดึงพิกัดและถ่ายรูป", "Get GPS & Photo")}
            </Button>
          </div>
        </div>
      )}

      {/* Phase: Locating / Submitting */}
      {(phase === "LOCATING" || phase === "SUBMITTING") && (
        <div
          className="flex flex-col items-center justify-center gap-3 rounded-2xl border p-8 text-center"
          style={{
            backgroundColor: token.colorBgContainer,
            borderColor: token.colorBorderSecondary,
          }}
        >
          <Spin size="large" />
          <div className="text-sm font-semibold">
            {phase === "LOCATING"
              ? bi("กำลังจับสัญญาณ GPS...", "Acquiring GPS signal...")
              : bi("กำลังอัปโหลดรูปและบันทึกข้อมูล...", "Uploading photo and saving...")}
          </div>
          {phase === "LOCATING" && gpsReading && (
            <Text type="secondary" className="text-xs">
              {bi(
                `กำลังปรับความแม่นยำพิกัด GPS (±${Math.round(gpsReading.accuracyMeters)} ม.)...`,
                `Refining GPS accuracy (±${Math.round(gpsReading.accuracyMeters)}m)...`
              )}
            </Text>
          )}
          <Button size="small" type="text" onClick={resetToIdle}>
            {bi("ยกเลิก", "Cancel")}
          </Button>
        </div>
      )}

      {/* Phase: Error */}
      {phase === "ERROR" && (
        <div
          className="rounded-2xl border p-5 text-center"
          style={{
            backgroundColor: token.colorBgContainer,
            borderColor: token.colorErrorBorder,
          }}
        >
          <CloseCircleFilled className="text-4xl" style={{ color: token.colorError }} />
          <div className="mt-2 text-sm font-bold" style={{ color: token.colorError }}>
            {bi("ไม่สามารถดำเนินการได้", "Action Failed")}
          </div>
          <p className="mt-2 text-xs">{errorMessage}</p>
          <div className="mt-4 flex gap-2">
            <Button block onClick={resetToIdle}>
              {bi("ปิด", "Close")}
            </Button>
            <Button
              type="primary"
              block
              icon={<ReloadOutlined />}
              onClick={() => void proceedToGpsAndCamera()}
            >
              {bi("ลองอีกครั้ง", "Try Again")}
            </Button>
          </div>
        </div>
      )}

      {/* Phase: IDLE -> Active Job or Start New Job */}
      {phase === "IDLE" && (
        <>
          {!activeJob ? (
            <div
              className="flex flex-col items-center gap-4 rounded-2xl border p-6 text-center"
              style={{
                backgroundColor: token.colorBgContainer,
                borderColor: token.colorBorderSecondary,
              }}
            >
              <div className="text-sm font-semibold" style={{ color: token.colorTextSecondary }}>
                {bi("งานออกนอกพื้นที่ / ภาคสนาม", "Off-site Field Work")}
              </div>
              <button
                type="button"
                onClick={() => beginActionForm("START")}
                className="flex h-40 w-40 flex-col items-center justify-center gap-2 rounded-full text-white shadow-xl transition-transform active:scale-95"
                style={{
                  background: `linear-gradient(135deg, ${token.colorPrimary} 0%, #0ea5e9 100%)`,
                }}
              >
                <EnvironmentOutlined className="text-4xl" />
                <span className="text-base font-bold">
                  {bi("เริ่มงานนอกพื้นที่", "Start Field Job")}
                </span>
              </button>
              <Text type="secondary" className="max-w-[260px] text-xs">
                {bi(
                  "กดเพื่อบันทึกจุดเริ่มต้น พร้อมถ่ายรูปและพิกัด GPS (สามารถใช้งานอิสระจากการลงเวลาเข้างาน)",
                  "Tap to record your start point with photo and GPS (independent of daily attendance)"
                )}
              </Text>
            </div>
          ) : (
            <div
              className="rounded-2xl border p-4"
              style={{
                backgroundColor: token.colorBgContainer,
                borderColor: token.colorPrimaryBorder,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <Tag color="processing" icon={<ClockCircleOutlined />}>
                  {bi("กำลังปฏิบัติงานนอกพื้นที่", "Ongoing Field Job")}
                </Tag>
                <span className="text-xs font-semibold" style={{ color: token.colorPrimary }}>
                  {formatElapsed(activeJob.startedAt, null, nowMs)}
                </span>
              </div>

              <div className="mt-2 text-xs" style={{ color: token.colorTextSecondary }}>
                {bi("เริ่มเมื่อ", "Started")}:{" "}
                <strong>{dayjs(activeJob.startedAt).format("DD/MM/YYYY HH:mm")}</strong> •{" "}
                {activeJob.checkIns.length} {bi("จุด", "points")}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <Button
                  type="primary"
                  size="large"
                  icon={<PlusOutlined />}
                  onClick={() => beginActionForm("CHECKPOINT")}
                  style={{ height: 48, borderRadius: 14 }}
                >
                  {bi("เช็กอินจุดแวะ", "Checkpoint")}
                </Button>
                <Button
                  danger
                  size="large"
                  icon={<FlagOutlined />}
                  onClick={() => beginActionForm("END")}
                  style={{ height: 48, borderRadius: 14 }}
                >
                  {bi("จบงาน", "End Job")}
                </Button>
              </div>

              <div className="mt-3 text-right">
                <Button
                  type="link"
                  size="small"
                  onClick={() => {
                    setForceEndAt(dayjs());
                    setForceEndReason("");
                    setForceEndOpen(true);
                  }}
                >
                  {bi("ลืมปิดงาน? ปิดงานย้อนหลัง", "Forgot to end? Force-end job")}
                </Button>
              </div>

              {/* Check-in Timeline for active job */}
              <div className="mt-3 space-y-2 border-t pt-3" style={{ borderColor: token.colorBorderSecondary }}>
                <Image.PreviewGroup>
                  {activeJob.checkIns.map((ci, idx) => {
                    const badgeColor =
                      ci.type === "START"
                        ? "#10B981"
                        : ci.type === "END"
                          ? "#EF4444"
                          : ci.jobType?.color ?? "#3B82F6";
                    const label =
                      ci.type === "START"
                        ? bi("เริ่มงาน", "Start")
                        : ci.type === "END"
                          ? bi("จบงาน", "End")
                          : ci.jobType?.name ?? bi("จุดแวะ", "Checkpoint");

                    return (
                      <div
                        key={ci.id}
                        className="flex items-center gap-3 rounded-xl border p-2.5"
                        style={{ borderColor: token.colorBorderSecondary }}
                      >
                        <div
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: badgeColor }}
                        >
                          {idx + 1}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-xs font-semibold">
                            <span className="truncate">{label}</span>
                            <span className="text-[11px] font-normal" style={{ color: token.colorTextSecondary }}>
                              {dayjs(ci.checkedAt).format("HH:mm")}
                            </span>
                            {ci.isLowAccuracy && (
                              <Tag color="warning" className="!m-0 !text-[10px]">
                                ±{Math.round(ci.accuracyMeters)}m
                              </Tag>
                            )}
                          </div>
                          {ci.note && (
                            <div className="truncate text-[11px]" style={{ color: token.colorTextSecondary }}>
                              {ci.note}
                            </div>
                          )}
                        </div>
                        <Image
                          src={apiClient.fieldTracker.getEvidenceContentUrl(ci.storageObjectId)}
                          alt={label}
                          width={44}
                          height={44}
                          className="rounded-lg object-cover"
                        />
                      </div>
                    );
                  })}
                </Image.PreviewGroup>
              </div>
            </div>
          )}

          {/* Completed jobs today */}
          <div
            className="rounded-2xl border p-4"
            style={{
              backgroundColor: token.colorBgContainer,
              borderColor: token.colorBorderSecondary,
            }}
          >
            <div className="mb-2.5 text-xs font-bold" style={{ color: token.colorTextSecondary }}>
              {bi("รอบงานที่เสร็จสิ้นวันนี้", "Completed Today")} ({completedToday.length})
            </div>
            {completedToday.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={bi("ยังไม่มีรอบงานที่เสร็จสิ้นวันนี้", "No completed jobs today")}
              />
            ) : (
              <div className="space-y-2">
                {completedToday.map((job) => (
                  <div
                    key={job.id}
                    className="flex items-center justify-between rounded-xl border p-3 text-xs"
                    style={{ borderColor: token.colorBorderSecondary }}
                  >
                    <div>
                      <div className="flex items-center gap-1.5 font-semibold">
                        <CheckCircleOutlined style={{ color: token.colorSuccess }} />
                        <span>
                          {dayjs(job.startedAt).format("HH:mm")} –{" "}
                          {job.endedAt ? dayjs(job.endedAt).format("HH:mm") : "-"}
                        </span>
                        {job.isForceEnded && (
                          <Tag color="orange" className="!m-0 !text-[10px]">
                            {bi("ปิดย้อนหลัง", "Force-ended")}
                          </Tag>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px]" style={{ color: token.colorTextSecondary }}>
                        {job.checkIns.length} {bi("จุด", "points")} •{" "}
                        {formatElapsed(job.startedAt, job.endedAt)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Force-end Modal */}
      <Modal
        open={forceEndOpen}
        title={bi("ปิดงานย้อนหลัง (Force-end)", "Close Job Retroactively")}
        onCancel={() => setForceEndOpen(false)}
        onOk={() => void handleForceEndSubmit()}
        confirmLoading={forceEndMutation.isPending}
        okText={bi("ยืนยันปิดงาน", "Confirm Close")}
        cancelText={bi("ยกเลิก", "Cancel")}
      >
        <div className="space-y-3 pt-2">
          <div>
            <div className="mb-1 text-xs font-medium">
              {bi("เวลาที่จบงานจริง", "Actual End Time")}
            </div>
            <DatePicker
              showTime={{ format: "HH:mm" }}
              format="DD/MM/YYYY HH:mm"
              className="w-full"
              value={forceEndAt}
              onChange={(val) => setForceEndAt(val)}
              disabledDate={(current) => current && current > dayjs().endOf("day")}
            />
          </div>
          <div>
            <div className="mb-1 text-xs font-medium">
              {bi("เหตุผล (ไม่บังคับ)", "Reason (Optional)")}
            </div>
            <Input
              value={forceEndReason}
              onChange={(e) => setForceEndReason(e.target.value)}
              placeholder={bi("เช่น ลืมกดปิดงานตอนกลับออฟฟิศ", "e.g. Forgot to end job")}
              maxLength={300}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
