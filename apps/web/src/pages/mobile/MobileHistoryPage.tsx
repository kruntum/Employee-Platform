import {
  EditOutlined,
  EnvironmentOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import {
  calculateAttendanceMetrics,
  minutesToHoursDecimal,
  type AttendanceCorrectionType,
  type AttendanceRecordItem,
} from "@employee-platform/shared";
import {
  App,
  Button,
  DatePicker,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Spin,
  Tag,
  TimePicker,
  Typography,
  theme,
} from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useState } from "react";
import {
  getCorrectionStatusTag,
  getCorrectionTypeLabel,
} from "../../features/attendance/AttendanceCorrectionsTab";
import {
  useCancelCorrectionMutation,
  useCreateCorrectionMutation,
  useMyAttendanceHistoryQuery,
  useMyCorrectionsQuery,
  useSiteOptionsQuery,
} from "../../features/attendance/useAttendance";
import { useT } from "../../i18n";
import { apiClient } from "../../services/api";

const { Text } = Typography;

interface CorrectionFormValues {
  workDate: Dayjs;
  correctionType: AttendanceCorrectionType;
  requestedCheckInTime?: Dayjs | null;
  requestedCheckOutTime?: Dayjs | null;
  requestedSiteId?: string;
  reason: string;
}

export function MobileHistoryPage() {
  const { token } = theme.useToken();
  const { message } = App.useApp();
  const { t, bi, lang } = useT();

  const [viewMode, setViewMode] = useState<"history" | "corrections">("history");
  const { data, isLoading } = useMyAttendanceHistoryQuery({
    page: 1,
    pageSize: 31,
  });
  const { data: correctionsData, isLoading: correctionsLoading } =
    useMyCorrectionsQuery({ page: 1, pageSize: 30 });
  const { data: siteOptions } = useSiteOptionsQuery();

  const createCorrectionMutation = useCreateCorrectionMutation();
  const cancelCorrectionMutation = useCancelCorrectionMutation();

  const [previewRecord, setPreviewRecord] =
    useState<AttendanceRecordItem | null>(null);
  const [correctionModalOpen, setCorrectionModalOpen] = useState(false);
  const [form] = Form.useForm<CorrectionFormValues>();
  const watchedType = Form.useWatch("correctionType", form);

  const records = data?.data ?? [];
  const corrections = correctionsData?.data ?? [];
  const pendingCount = corrections.filter((c) => c.status === "PENDING").length;

  const openCorrectionModal = (presetRecord?: AttendanceRecordItem) => {
    form.resetFields();
    if (presetRecord) {
      const hasIn = Boolean(presetRecord.checkInAt);
      const hasOut = Boolean(presetRecord.checkOutAt);
      const defaultType: AttendanceCorrectionType = !hasIn
        ? "MISSING_CHECK_IN"
        : !hasOut
          ? "MISSING_CHECK_OUT"
          : "EDIT_TIME";

      form.setFieldsValue({
        workDate: dayjs(presetRecord.workDate),
        correctionType: defaultType,
        requestedCheckInTime: presetRecord.checkInAt
          ? dayjs(presetRecord.checkInAt)
          : dayjs("08:30", "HH:mm"),
        requestedCheckOutTime: presetRecord.checkOutAt
          ? dayjs(presetRecord.checkOutAt)
          : dayjs("17:30", "HH:mm"),
        requestedSiteId:
          presetRecord.checkInSite?.id ??
          presetRecord.checkOutSite?.id ??
          siteOptions?.[0]?.id,
      });
    } else {
      form.setFieldsValue({
        workDate: dayjs(),
        correctionType: "MISSING_CHECK_OUT",
        requestedCheckInTime: dayjs("08:30", "HH:mm"),
        requestedCheckOutTime: dayjs("17:30", "HH:mm"),
        requestedSiteId: siteOptions?.[0]?.id,
      });
    }
    setCorrectionModalOpen(true);
  };

  const handleSubmitCorrection = async (values: CorrectionFormValues) => {
    try {
      const checkInStr =
        values.correctionType === "MISSING_CHECK_OUT"
          ? null
          : values.requestedCheckInTime?.format("HH:mm") ?? null;
      const checkOutStr =
        values.correctionType === "MISSING_CHECK_IN"
          ? null
          : values.requestedCheckOutTime?.format("HH:mm") ?? null;

      await createCorrectionMutation.mutateAsync({
        workDate: values.workDate.format("YYYY-MM-DD"),
        correctionType: values.correctionType,
        requestedCheckInTime: checkInStr,
        requestedCheckOutTime: checkOutStr,
        requestedSiteId: values.requestedSiteId ?? null,
        reason: values.reason.trim(),
      });

      void message.success(
        bi(
          "ส่งคำขอแก้ไขเวลาเรียบร้อยแล้ว รอ HR พิจารณา",
          "Correction request submitted for HR approval"
        )
      );
      setCorrectionModalOpen(false);
      setViewMode("corrections");
    } catch (err) {
      void message.error(
        err instanceof Error
          ? err.message
          : bi("ส่งคำขอไม่สำเร็จ", "Failed to submit request")
      );
    }
  };

  const handleCancelCorrection = async (id: string) => {
    try {
      await cancelCorrectionMutation.mutateAsync(id);
      void message.success(bi("ยกเลิกคำขอแล้ว", "Request cancelled"));
    } catch (err) {
      void message.error(
        err instanceof Error
          ? err.message
          : bi("ยกเลิกไม่สำเร็จ", "Failed to cancel")
      );
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col p-3.5">
      <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2">
        <h2 className="m-0 text-base font-bold">{t("att.history.title")}</h2>
        <Button
          type="primary"
          size="small"
          icon={<PlusOutlined />}
          onClick={() => openCorrectionModal()}
        >
          {bi("ขอแก้เวลา / ลืมสแกน", "Fix Time")}
        </Button>
      </div>

      <div className="mb-3 shrink-0">
        <Segmented
          block
          value={viewMode}
          onChange={(val) => setViewMode(val as "history" | "corrections")}
          options={[
            {
              value: "history",
              label: bi("ประวัติลงเวลา", "Attendance"),
            },
            {
              value: "corrections",
              label:
                pendingCount > 0
                  ? `${bi("คำขอแก้ไขเวลา", "Corrections")} (${pendingCount})`
                  : bi("คำขอแก้ไขเวลา", "Corrections"),
            },
          ]}
        />
      </div>

      {viewMode === "history" ? (
        isLoading ? (
          <div className="flex flex-1 items-center justify-center">
            <Spin />
          </div>
        ) : records.length === 0 ? (
          <div className="flex flex-1 items-center justify-center">
            <Empty description={t("att.history.empty")} />
          </div>
        ) : (
          <div className="flex-1 space-y-2.5 overflow-y-auto pr-0.5">
            {records.map((rec) => {
              const site = rec.checkInSite ?? rec.checkOutSite;
              const siteName = site
                ? lang === "th"
                  ? site.nameTh
                  : site.nameEn
                : "-";
              const metrics = calculateAttendanceMetrics({
                workDate: rec.workDate,
                checkInAt: rec.checkInAt,
                checkOutAt: rec.checkOutAt,
              });

              return (
                <div
                  key={rec.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setPreviewRecord(rec)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setPreviewRecord(rec);
                  }}
                  className="cursor-pointer rounded-xl border p-3 transition-colors"
                  style={{
                    backgroundColor: token.colorBgContainer,
                    borderColor: token.colorBorderSecondary,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0 text-sm font-bold">
                        {dayjs(rec.workDate).format("D MMM YYYY")}
                      </span>
                      <Tag color="blue" icon={<EnvironmentOutlined />}>
                        {siteName}
                      </Tag>
                    </div>
                    <Tag color={rec.status === "COMPLETED" ? "success" : "processing"}>
                      {rec.status === "COMPLETED"
                        ? bi("ครบถ้วน", "Complete")
                        : bi("เข้างานแล้ว", "Checked in")}
                    </Tag>
                  </div>

                  <div
                    className="mt-2 flex items-center justify-between gap-2 border-t pt-2 text-xs"
                    style={{ borderColor: token.colorBorderSecondary }}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-3">
                        <Text type="secondary">
                          {bi("เข้างาน:", "In:")}{" "}
                          <strong style={{ color: token.colorText }}>
                            {rec.checkInAt
                              ? dayjs(rec.checkInAt).format("HH:mm")
                              : "-"}
                          </strong>
                        </Text>
                        <Text type="secondary">
                          {bi("ออกงาน:", "Out:")}{" "}
                          <strong style={{ color: token.colorText }}>
                            {rec.checkOutAt
                              ? dayjs(rec.checkOutAt).format("HH:mm")
                              : "-"}
                          </strong>
                        </Text>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {metrics.lateMinutes > 0 && (
                          <Tag color="error" className="!m-0 !text-[11px]">
                            {bi(
                              `สาย ${metrics.lateMinutes} นาที`,
                              `Late ${metrics.lateMinutes}m`
                            )}
                          </Tag>
                        )}
                        {metrics.otMinutes > 0 && (
                          <Tag color="purple" className="!m-0 !text-[11px]">
                            OT {minutesToHoursDecimal(metrics.otMinutes)}{" "}
                            {bi("ชม.", "h")}
                          </Tag>
                        )}
                      </div>
                    </div>

                    {/* Private Evidence Thumbnails */}
                    <div className="flex shrink-0 items-center gap-1.5">
                      {rec.checkInEvidence && (
                        <img
                          src={apiClient.attendance.getEvidenceContentUrl(
                            rec.checkInEvidence.storageObjectId
                          )}
                          alt="Check-in"
                          className="h-10 w-10 rounded-lg border object-cover"
                          style={{ borderColor: token.colorBorderSecondary }}
                        />
                      )}
                      {rec.checkOutEvidence && (
                        <img
                          src={apiClient.attendance.getEvidenceContentUrl(
                            rec.checkOutEvidence.storageObjectId
                          )}
                          alt="Check-out"
                          className="h-10 w-10 rounded-lg border object-cover"
                          style={{ borderColor: token.colorBorderSecondary }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : correctionsLoading ? (
        <div className="flex flex-1 items-center justify-center">
          <Spin />
        </div>
      ) : corrections.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3">
          <Empty
            description={bi(
              "ยังไม่มีคำขอแก้ไขเวลา",
              "No correction requests yet"
            )}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => openCorrectionModal()}
          >
            {bi("ส่งคำขอแก้ไขเวลา", "Submit Correction Request")}
          </Button>
        </div>
      ) : (
        <div className="flex-1 space-y-2.5 overflow-y-auto pr-0.5">
          {corrections.map((req) => (
            <div
              key={req.id}
              className="rounded-xl border p-3"
              style={{
                backgroundColor: token.colorBgContainer,
                borderColor: token.colorBorderSecondary,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold">
                    {dayjs(req.workDate).format("D MMM YYYY")}
                  </span>
                  <Tag color="blue" className="!m-0 !text-[11px]">
                    {getCorrectionTypeLabel(req.correctionType, bi)}
                  </Tag>
                </div>
                {getCorrectionStatusTag(req.status, bi)}
              </div>

              <div className="mt-2 space-y-1 text-xs">
                <div>
                  <Text type="secondary">{bi("เวลาที่ขอ:", "Requested:")} </Text>
                  <strong>
                    {req.requestedCheckInAt
                      ? dayjs(req.requestedCheckInAt).format("HH:mm")
                      : req.originalCheckInAt
                        ? dayjs(req.originalCheckInAt).format("HH:mm")
                        : "-"}{" "}
                    –{" "}
                    {req.requestedCheckOutAt
                      ? dayjs(req.requestedCheckOutAt).format("HH:mm")
                      : req.originalCheckOutAt
                        ? dayjs(req.originalCheckOutAt).format("HH:mm")
                        : "-"}
                  </strong>
                </div>
                <div>
                  <Text type="secondary">{bi("เหตุผล:", "Reason:")} </Text>
                  <span>{req.reason}</span>
                </div>
                {req.reviewComment && (
                  <div
                    className="rounded-lg px-2 py-1 text-xs"
                    style={{ backgroundColor: token.colorFillAlter }}
                  >
                    <Text type="secondary">
                      {bi("หมายเหตุจาก HR:", "HR Note:")}{" "}
                    </Text>
                    <span>{req.reviewComment}</span>
                  </div>
                )}
              </div>

              {req.status === "PENDING" && (
                <div className="mt-2 flex justify-end">
                  <Popconfirm
                    title={bi("ยืนยันยกเลิกคำขอนี้?", "Cancel this request?")}
                    okText={bi("ยืนยัน", "Yes")}
                    cancelText={bi("ไม่", "No")}
                    onConfirm={() => void handleCancelCorrection(req.id)}
                  >
                    <Button size="small" danger>
                      {bi("ยกเลิกคำขอ", "Cancel")}
                    </Button>
                  </Popconfirm>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Evidence Preview Modal */}
      <Modal
        open={Boolean(previewRecord)}
        onCancel={() => setPreviewRecord(null)}
        footer={
          previewRecord ? (
            <Button
              icon={<EditOutlined />}
              onClick={() => {
                const target = previewRecord;
                setPreviewRecord(null);
                openCorrectionModal(target);
              }}
            >
              {bi("ขอแก้ไขเวลาวันนี้", "Request Time Correction")}
            </Button>
          ) : null
        }
        title={
          previewRecord
            ? `${bi("หลักฐานการลงเวลา", "Attendance Evidence")} — ${dayjs(
                previewRecord.workDate
              ).format("D MMM YYYY")}`
            : ""
        }
      >
        {previewRecord && (
          <div className="space-y-3 pt-2">
            {(
              [
                {
                  label: bi("เข้างาน (Check-in)", "Check-in"),
                  ev: previewRecord.checkInEvidence,
                },
                {
                  label: bi("ออกงาน (Check-out)", "Check-out"),
                  ev: previewRecord.checkOutEvidence,
                },
              ] as const
            ).map(({ label, ev }) => (
              <div
                key={label}
                className="space-y-1.5 rounded-xl border p-2.5"
                style={{
                  borderColor: token.colorBorderSecondary,
                  backgroundColor: token.colorBgContainer,
                }}
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{label}</span>
                  {ev && (
                    <span style={{ color: token.colorPrimary }}>
                      {dayjs(ev.serverTimestamp).format("HH:mm:ss")} •{" "}
                      {lang === "th"
                        ? ev.detectedSite.nameTh
                        : ev.detectedSite.nameEn}
                    </span>
                  )}
                </div>
                {ev ? (
                  <img
                    src={apiClient.attendance.getEvidenceContentUrl(
                      ev.storageObjectId
                    )}
                    alt={label}
                    className="max-h-60 w-full rounded-lg object-contain"
                    style={{ backgroundColor: token.colorFillAlter }}
                  />
                ) : (
                  <Text type="secondary" className="text-xs">
                    {bi("ยังไม่มีข้อมูล", "Not recorded")}
                  </Text>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Submit Attendance Correction Modal */}
      <Modal
        open={correctionModalOpen}
        onCancel={() => setCorrectionModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createCorrectionMutation.isPending}
        okText={bi("ส่งคำขอให้ HR อนุมัติ", "Submit Request")}
        cancelText={bi("ยกเลิก", "Cancel")}
        title={bi("ขอแก้ไขเวลาเข้า-ออก / ลืมสแกน", "Attendance Correction Request")}
      >
        <Form<CorrectionFormValues>
          form={form}
          layout="vertical"
          onFinish={(values) => void handleSubmitCorrection(values)}
          className="pt-2"
        >
          <Form.Item
            name="workDate"
            label={bi("วันที่ปฏิบัติงาน", "Work Date")}
            rules={[{ required: true, message: bi("กรุณาเลือกวันที่", "Required") }]}
          >
            <DatePicker
              className="w-full"
              format="DD/MM/YYYY"
              disabledDate={(current) =>
                Boolean(current && current.isAfter(dayjs().endOf("day")))
              }
            />
          </Form.Item>

          <Form.Item
            name="correctionType"
            label={bi("ประเภทคำขอ", "Request Type")}
            rules={[{ required: true }]}
          >
            <Select
              options={[
                {
                  value: "MISSING_CHECK_OUT",
                  label: bi("ลืมสแกนออกงาน", "Forgot Check-out"),
                },
                {
                  value: "MISSING_CHECK_IN",
                  label: bi("ลืมสแกนเข้างาน", "Forgot Check-in"),
                },
                {
                  value: "EDIT_TIME",
                  label: bi("ขอแก้ไขเวลาเข้า-ออก", "Edit Check-in / Check-out Time"),
                },
              ]}
            />
          </Form.Item>

          <div className="grid grid-cols-2 gap-3">
            {watchedType !== "MISSING_CHECK_OUT" && (
              <Form.Item
                name="requestedCheckInTime"
                label={bi("เวลาเข้างาน", "Check-in Time")}
                rules={[
                  {
                    required: watchedType === "MISSING_CHECK_IN",
                    message: bi("ระบุเวลาเข้า", "Required"),
                  },
                ]}
              >
                <TimePicker className="w-full" format="HH:mm" minuteStep={1} />
              </Form.Item>
            )}

            {watchedType !== "MISSING_CHECK_IN" && (
              <Form.Item
                name="requestedCheckOutTime"
                label={bi("เวลาออกงาน", "Check-out Time")}
                rules={[
                  {
                    required: watchedType === "MISSING_CHECK_OUT",
                    message: bi("ระบุเวลาออก", "Required"),
                  },
                ]}
              >
                <TimePicker className="w-full" format="HH:mm" minuteStep={1} />
              </Form.Item>
            )}
          </div>

          <Form.Item
            name="requestedSiteId"
            label={bi("สาขาที่เข้าปฏิบัติงาน", "Company Site")}
          >
            <Select
              allowClear
              placeholder={bi("เลือกสาขา", "Select site")}
              options={(siteOptions ?? []).map((s) => ({
                value: s.id,
                label: lang === "th" ? s.nameTh : s.nameEn,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="reason"
            label={bi("เหตุผลประกอบคำขอ", "Reason")}
            rules={[
              {
                required: true,
                message: bi("กรุณาระบุเหตุผล", "Please enter a reason"),
              },
              {
                min: 5,
                message: bi(
                  "กรุณาระบุเหตุผลอย่างน้อย 5 ตัวอักษร",
                  "At least 5 characters"
                ),
              },
            ]}
          >
            <Input.TextArea
              rows={3}
              placeholder={bi(
                "เช่น ลืมสแกนออกงานหลังเลิกงาน, แบตมือถือหมด, ออกพบลูกค้า...",
                "e.g., Forgot to check out after shift, phone battery died..."
              )}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
