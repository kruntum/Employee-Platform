import {
  PaperClipOutlined,
  PlusOutlined,
  StopOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import { ApiClientError } from "@employee-platform/api-client";
import type {
  LeaveDurationPreviewResult,
  LeaveDurationType,
  LeaveRequestStatus,
} from "@employee-platform/shared";
import {
  Alert,
  App,
  Button,
  Checkbox,
  DatePicker,
  Drawer,
  Empty,
  Form,
  Input,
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
import { useEffect, useMemo, useRef, useState } from "react";
import {
  useCancelLeaveMutation,
  useCreateLeaveRequestMutation,
  useLeaveColleaguesQuery,
  useLeaveRequestsQuery,
  useLeaveTypesQuery,
  useMyLeaveBalancesQuery,
  usePreviewLeaveDurationMutation,
} from "../../features/leave/useLeave";
import { useT } from "../../i18n";
import { apiClient } from "../../services/api";

const { Text } = Typography;
const { RangePicker } = DatePicker;

const STATUS_COLORS: Record<LeaveRequestStatus, string> = {
  PENDING: "processing",
  APPROVED: "success",
  REJECTED: "error",
  CANCELLED: "default",
};

export function MobileLeavePage() {
  const { token } = theme.useToken();
  const { message } = App.useApp();
  const { t, bi, lang } = useT();
  const currentYear = dayjs().year();

  const { data: leaveTypes } = useLeaveTypesQuery(false);
  const { data: balances, isLoading: balLoading } =
    useMyLeaveBalancesQuery(currentYear);
  const { data: requestsRes, isLoading: reqLoading } = useLeaveRequestsQuery({
    page: 1,
    pageSize: 30,
    scope: "own",
  });
  const { data: colleagues } = useLeaveColleaguesQuery();

  const previewMutation = usePreviewLeaveDurationMutation();
  const createMutation = useCreateLeaveRequestMutation();
  const cancelMutation = useCancelLeaveMutation();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form] = Form.useForm();
  const [preview, setPreview] = useState<LeaveDurationPreviewResult | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedTypeId = Form.useWatch("leaveTypeId", form) as
    | string
    | undefined;
  const durationType = (Form.useWatch("durationType", form) ??
    "FULL_DAY") as LeaveDurationType;
  const dateRange = Form.useWatch("dateRange", form) as
    | [Dayjs, Dayjs]
    | undefined;
  const singleDate = Form.useWatch("singleDate", form) as Dayjs | undefined;
  const halfDayPeriod = Form.useWatch("halfDayPeriod", form) as
    | "MORNING"
    | "AFTERNOON"
    | undefined;
  const timeRange = Form.useWatch("timeRange", form) as
    | [Dayjs, Dayjs]
    | undefined;

  const selectedLeaveType = useMemo(
    () => (leaveTypes ?? []).find((lt) => lt.id === selectedTypeId),
    [leaveTypes, selectedTypeId]
  );

  // Live duration preview via POST /api/leave/requests/preview-duration
  useEffect(() => {
    if (!drawerOpen || !selectedTypeId) {
      setPreview(null);
      setPreviewError(null);
      return;
    }

    let startDate: string | null = null;
    let endDate: string | null = null;
    if (durationType === "FULL_DAY" && dateRange?.[0] && dateRange?.[1]) {
      startDate = dateRange[0].format("YYYY-MM-DD");
      endDate = dateRange[1].format("YYYY-MM-DD");
    } else if (durationType !== "FULL_DAY" && singleDate) {
      startDate = singleDate.format("YYYY-MM-DD");
      endDate = startDate;
    }

    if (!startDate || !endDate) {
      setPreview(null);
      setPreviewError(null);
      return;
    }

    if (durationType === "HALF_DAY" && !halfDayPeriod) return;
    if (durationType === "HOURLY" && (!timeRange?.[0] || !timeRange?.[1])) return;

    const timer = window.setTimeout(() => {
      previewMutation
        .mutateAsync({
          leaveTypeId: selectedTypeId,
          durationType,
          startDate: startDate!,
          endDate: endDate!,
          halfDayPeriod: durationType === "HALF_DAY" ? halfDayPeriod ?? null : null,
          startTime:
            durationType === "HOURLY" ? timeRange![0].format("HH:mm") : null,
          endTime:
            durationType === "HOURLY" ? timeRange![1].format("HH:mm") : null,
        })
        .then((res) => {
          setPreview(res);
          setPreviewError(null);
        })
        .catch((err) => {
          setPreview(null);
          setPreviewError(
            err instanceof Error ? err.message : "Cannot preview duration"
          );
        });
    }, 250);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    drawerOpen,
    selectedTypeId,
    durationType,
    dateRange,
    singleDate,
    halfDayPeriod,
    timeRange,
  ]);

  const openRequestDrawer = () => {
    const firstType = leaveTypes?.[0];
    form.resetFields();
    form.setFieldsValue({
      leaveTypeId: firstType?.id,
      durationType: "FULL_DAY",
      dateRange: [dayjs(), dayjs()],
      singleDate: dayjs(),
      halfDayPeriod: "MORNING",
      blackoutAcknowledged: false,
    });
    setAttachmentFile(null);
    setPreview(null);
    setPreviewError(null);
    setDrawerOpen(true);
  };

  const handleSubmit = async () => {
    const values = await form.validateFields();
    const startDate =
      values.durationType === "FULL_DAY"
        ? values.dateRange[0].format("YYYY-MM-DD")
        : values.singleDate.format("YYYY-MM-DD");
    const endDate =
      values.durationType === "FULL_DAY"
        ? values.dateRange[1].format("YYYY-MM-DD")
        : startDate;

    if (preview?.attachmentRequired && !attachmentFile) {
      message.warning(
        bi(
          "ประเภทการลานี้จำเป็นต้องแนบเอกสารประกอบ (เช่น ใบรับรองแพทย์)",
          "Supporting document attachment is required for this leave duration"
        )
      );
      return;
    }

    try {
      await createMutation.mutateAsync({
        body: {
          leaveTypeId: values.leaveTypeId,
          durationType: values.durationType,
          startDate,
          endDate,
          halfDayPeriod:
            values.durationType === "HALF_DAY" ? values.halfDayPeriod : null,
          startTime:
            values.durationType === "HOURLY"
              ? values.timeRange[0].format("HH:mm")
              : null,
          endTime:
            values.durationType === "HOURLY"
              ? values.timeRange[1].format("HH:mm")
              : null,
          reason: values.reason,
          handoverUserId: values.handoverUserId || null,
          handoverNotes: values.handoverNotes || null,
          blackoutAcknowledged: Boolean(values.blackoutAcknowledged),
        },
        attachmentFile,
      });
      message.success(
        bi("ส่งใบลาเรียบร้อยแล้ว รอการอนุมัติ", "Leave request submitted")
      );
      setDrawerOpen(false);
    } catch (err) {
      message.error(
        err instanceof ApiClientError
          ? err.message
          : bi("ไม่สามารถส่งใบลาได้", "Failed to submit leave request")
      );
    }
  };

  const durationOptions = useMemo(() => {
    const opts: Array<{ label: string; value: LeaveDurationType }> = [];
    if (!selectedLeaveType || selectedLeaveType.allowFullDay) {
      opts.push({ label: t("leave.duration.FULL_DAY"), value: "FULL_DAY" });
    }
    if (!selectedLeaveType || selectedLeaveType.allowHalfDay) {
      opts.push({ label: t("leave.duration.HALF_DAY"), value: "HALF_DAY" });
    }
    if (selectedLeaveType?.allowHourly) {
      opts.push({ label: t("leave.duration.HOURLY"), value: "HOURLY" });
    }
    return opts;
  }, [selectedLeaveType, t]);

  const requests = requestsRes?.data ?? [];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-3.5">
      {/* Header + Primary Action */}
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div>
          <h2 className="m-0 text-base font-bold">{t("leave.myTitle")}</h2>
          <Text type="secondary" className="text-xs">
            {bi(`ปี ${currentYear}`, `Year ${currentYear}`)}
          </Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={openRequestDrawer}
          style={{ borderRadius: 10 }}
        >
          {t("leave.requestBtn")}
        </Button>
      </div>

      {/* Compact Leave Balances Strip */}
      <div className="shrink-0">
        {balLoading ? (
          <Spin size="small" />
        ) : (balances ?? []).length === 0 ? (
          <div
            className="rounded-xl border p-2.5 text-xs"
            style={{
              backgroundColor: token.colorBgContainer,
              borderColor: token.colorBorderSecondary,
              color: token.colorTextSecondary,
            }}
          >
            {bi(
              "ยังไม่มีการจัดสรรโควตาวันลาปีนี้ (ติดต่อ HR หรือยื่นลาไม่รับค่าจ้างได้)",
              "No annual leave quota allocated yet (contact HR)"
            )}
          </div>
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {(balances ?? []).map((b) => (
              <div
                key={b.id}
                className="min-w-[125px] shrink-0 rounded-xl border p-2.5"
                style={{
                  backgroundColor: token.colorBgContainer,
                  borderColor: token.colorBorderSecondary,
                }}
              >
                <Tag color={b.leaveType.colorTag} className="!mb-1">
                  {lang === "th" ? b.leaveType.nameTh : b.leaveType.nameEn}
                </Tag>
                <div className="text-lg font-bold leading-tight">
                  {b.remainingDays}{" "}
                  <span className="text-xs font-normal text-slate-500">
                    / {b.entitledDays} {bi("วัน", "d")}
                  </span>
                </div>
                {b.pendingDays > 0 && (
                  <div className="text-[11px] text-blue-500">
                    {bi(`รออนุมัติ ${b.pendingDays} วัน`, `Pending ${b.pendingDays}d`)}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Personal Leave Request List */}
      <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
        {reqLoading ? (
          <div className="flex justify-center py-8">
            <Spin />
          </div>
        ) : requests.length === 0 ? (
          <div className="py-8">
            <Empty
              description={bi("ยังไม่มีประวัติการลางาน", "No leave requests yet")}
            />
          </div>
        ) : (
          <div className="space-y-2.5">
            {requests.map((req) => {
              const canCancel =
                req.status === "PENDING" ||
                (req.status === "APPROVED" &&
                  req.startDate > dayjs().format("YYYY-MM-DD"));
              return (
                <div
                  key={req.id}
                  className="rounded-xl border p-3"
                  style={{
                    backgroundColor: token.colorBgContainer,
                    borderColor: token.colorBorderSecondary,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Tag color={req.leaveType.colorTag}>
                      {lang === "th"
                        ? req.leaveType.nameTh
                        : req.leaveType.nameEn}
                    </Tag>
                    <Tag color={STATUS_COLORS[req.status]}>
                      {t(`leave.status.${req.status}` as Parameters<typeof t>[0])}
                    </Tag>
                  </div>
                  <div className="mt-1.5 text-sm font-semibold">
                    {req.startDate === req.endDate
                      ? dayjs(req.startDate).format("D MMM YYYY")
                      : `${dayjs(req.startDate).format("D MMM")} – ${dayjs(
                          req.endDate
                        ).format("D MMM YYYY")}`}{" "}
                    <span className="text-xs font-normal text-slate-500">
                      ({req.totalDays} {bi("วัน", "d")})
                    </span>
                  </div>
                  <div
                    className="mt-1 text-xs"
                    style={{ color: token.colorTextSecondary }}
                  >
                    {req.reason}
                  </div>
                  {req.decisionComment && (
                    <div
                      className="mt-1.5 rounded-lg px-2 py-1 text-xs"
                      style={{
                        backgroundColor: token.colorFillAlter,
                        color: token.colorText,
                      }}
                    >
                      {bi("ความเห็นผู้อนุมัติ:", "Approver note:")}{" "}
                      {req.decisionComment}
                    </div>
                  )}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      {req.attachments.map((att) => (
                        <a
                          key={att.id}
                          href={apiClient.leave.getAttachmentUrl(att.id)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-blue-600 underline"
                        >
                          <PaperClipOutlined />
                          {att.originalFileName}
                        </a>
                      ))}
                    </div>
                    {canCancel && (
                      <Popconfirm
                        title={bi("ยืนยันยกเลิกใบลานี้?", "Cancel this leave request?")}
                        onConfirm={async () => {
                          try {
                            await cancelMutation.mutateAsync({ id: req.id });
                            message.success(
                              bi("ยกเลิกใบลาเรียบร้อยแล้ว", "Leave request cancelled")
                            );
                          } catch (err) {
                            message.error(
                              err instanceof Error ? err.message : "Cancel failed"
                            );
                          }
                        }}
                      >
                        <Button size="small" danger icon={<StopOutlined />}>
                          {t("common.cancel")}
                        </Button>
                      </Popconfirm>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Request Leave Bottom/Side Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={t("leave.requestBtn")}
        placement="bottom"
        size="large"
        extra={
          <Button
            type="primary"
            loading={createMutation.isPending}
            disabled={
              Boolean(previewError) ||
              (preview?.balanceImpact.deductsBalance &&
                !preview.balanceImpact.sufficient)
            }
            onClick={() => void handleSubmit()}
          >
            {bi("ส่งใบลา", "Submit")}
          </Button>
        }
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="leaveTypeId"
            label={bi("ประเภทการลา", "Leave Type")}
            rules={[{ required: true }]}
          >
            <Select
              onChange={() => {
                form.setFieldValue("durationType", "FULL_DAY");
              }}
              options={(leaveTypes ?? []).map((lt) => ({
                value: lt.id,
                label: lang === "th" ? lt.nameTh : lt.nameEn,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="durationType"
            label={bi("รูปแบบการลา", "Duration")}
            rules={[{ required: true }]}
          >
            <Segmented block options={durationOptions} />
          </Form.Item>

          {durationType === "FULL_DAY" ? (
            <Form.Item
              name="dateRange"
              label={bi("วันที่ลา (เริ่มต้น – สิ้นสุด)", "Date Range")}
              rules={[{ required: true }]}
            >
              <RangePicker style={{ width: "100%" }} />
            </Form.Item>
          ) : (
            <Form.Item
              name="singleDate"
              label={bi("วันที่ลา", "Leave Date")}
              rules={[{ required: true }]}
            >
              <DatePicker style={{ width: "100%" }} />
            </Form.Item>
          )}

          {durationType === "HALF_DAY" && (
            <Form.Item
              name="halfDayPeriod"
              label={bi("ช่วงเวลา", "Period")}
              rules={[{ required: true }]}
            >
              <Select
                options={[
                  { value: "MORNING", label: t("leave.period.MORNING") },
                  { value: "AFTERNOON", label: t("leave.period.AFTERNOON") },
                ]}
              />
            </Form.Item>
          )}

          {durationType === "HOURLY" && (
            <Form.Item
              name="timeRange"
              label={bi("ช่วงเวลา (08:30 – 17:30)", "Time Range")}
              rules={[{ required: true }]}
            >
              <TimePicker.RangePicker
                format="HH:mm"
                minuteStep={15}
                style={{ width: "100%" }}
              />
            </Form.Item>
          )}

          {/* Live Duration Preview Box */}
          {previewError && (
            <Alert
              type="error"
              showIcon
              className="mb-3"
              title={previewError}
            />
          )}

          {preview && (
            <div
              className="mb-3 space-y-2 rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: token.colorInfoBg,
                borderColor: token.colorInfoBorder,
                color: token.colorText,
              }}
            >
              <div className="flex items-center justify-between font-semibold">
                <span>{bi("จำนวนวันลาที่หักจริง:", "Calculated leave:")}</span>
                <span className="text-sm" style={{ color: token.colorPrimary }}>
                  {preview.totalDays} {bi("วัน", "days")} ({preview.totalMinutes}{" "}
                  {bi("นาที", "min")})
                </span>
              </div>
              {preview.excludedDaysCount > 0 && (
                <div style={{ color: token.colorTextSecondary }}>
                  {bi(
                    `ไม่นับวันอาทิตย์/วันหยุดบริษัท ${preview.excludedDaysCount} วัน`,
                    `Excluded ${preview.excludedDaysCount} Sunday/holiday day(s)`
                  )}
                </div>
              )}
              {preview.balanceImpact.deductsBalance && (
                <div>
                  {bi("ยอดคงเหลือ:", "Remaining balance:")}{" "}
                  <strong>{preview.balanceImpact.currentRemainingDays}</strong> →{" "}
                  <strong
                    className={
                      preview.balanceImpact.sufficient
                        ? "text-emerald-600"
                        : "text-red-500"
                    }
                  >
                    {preview.balanceImpact.projectedRemainingDays}{" "}
                    {bi("วัน", "days")}
                  </strong>
                </div>
              )}
              {preview.blackoutWarnings.map((b) => (
                <Alert
                  key={b.id}
                  type={b.enforcementMode === "BLOCK" ? "error" : "warning"}
                  showIcon
                  title={`${b.name} (${b.startDate} – ${b.endDate})`}
                />
              ))}
            </div>
          )}

          {preview &&
            preview.blackoutWarnings.some(
              (b) => b.enforcementMode === "WARN"
            ) && (
              <Form.Item
                name="blackoutAcknowledged"
                valuePropName="checked"
                rules={[
                  {
                    validator: (_, v) =>
                      v
                        ? Promise.resolve()
                        : Promise.reject(
                            new Error(
                              bi(
                                "กรุณายืนยันรับทราบคำเตือนช่วงเวลาจำกัดการลา",
                                "Please acknowledge the restricted period warning"
                              )
                            )
                          ),
                  },
                ]}
              >
                <Checkbox>
                  {bi(
                    "รับทราบว่าอยู่ในช่วงเวลาจำกัดการลาและยืนยันส่งใบลา",
                    "I acknowledge this falls in a restricted period"
                  )}
                </Checkbox>
              </Form.Item>
            )}

          <Form.Item
            name="reason"
            label={bi("เหตุผลการลา", "Reason")}
            rules={[{ required: true, min: 2 }]}
          >
            <Input.TextArea rows={2} placeholder={bi("ระบุเหตุผล...", "Enter reason...")} />
          </Form.Item>

          {/* Progressive disclosure: Handover person */}
          {selectedLeaveType?.requiresHandoverPerson && (
            <>
              <Form.Item
                name="handoverUserId"
                label={bi("ผู้รับผิดชอบงานแทน (จำเป็น)", "Handover Colleague (Required)")}
                rules={[{ required: true }]}
              >
                <Select
                  showSearch
                  optionFilterProp="label"
                  options={(colleagues ?? []).map((c) => ({
                    value: c.userId,
                    label: c.employeeCode ? `${c.employeeCode} — ${c.name}` : c.name,
                  }))}
                />
              </Form.Item>
              <Form.Item
                name="handoverNotes"
                label={bi("รายละเอียดงานที่ฝากไว้", "Handover Notes")}
              >
                <Input.TextArea rows={2} />
              </Form.Item>
            </>
          )}

          {/* Private File Attachment (PDF / Image) */}
          <div className="mb-3 space-y-1.5">
            <div className="text-xs font-medium">
              {bi("เอกสารแนบ (ใบรับรองแพทย์ / PDF / รูปภาพ)", "Attachment (PDF / Image)")}
              {preview?.attachmentRequired && (
                <Tag color="red" className="ml-2">
                  {bi("จำเป็นต้องแนบ", "Required")}
                </Tag>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                setAttachmentFile(e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
            <Button
              icon={<UploadOutlined />}
              onClick={() => fileInputRef.current?.click()}
            >
              {attachmentFile
                ? attachmentFile.name
                : bi("เลือกไฟล์หรือถ่ายรูปเอกสาร", "Choose file or photo")}
            </Button>
          </div>
        </Form>
      </Drawer>
    </div>
  );
}
