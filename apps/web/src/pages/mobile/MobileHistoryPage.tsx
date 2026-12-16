import { EnvironmentOutlined } from "@ant-design/icons";
import {
  calculateAttendanceMetrics,
  minutesToHoursDecimal,
  type AttendanceRecordItem,
} from "@employee-platform/shared";
import { Empty, Modal, Spin, Tag, Typography, theme } from "antd";
import dayjs from "dayjs";
import { useState } from "react";
import { useMyAttendanceHistoryQuery } from "../../features/attendance/useAttendance";
import { useT } from "../../i18n";
import { apiClient } from "../../services/api";

const { Text } = Typography;

export function MobileHistoryPage() {
  const { token } = theme.useToken();
  const { t, bi, lang } = useT();
  const { data, isLoading } = useMyAttendanceHistoryQuery({
    page: 1,
    pageSize: 31,
  });
  const [previewRecord, setPreviewRecord] =
    useState<AttendanceRecordItem | null>(null);

  const records = data?.data ?? [];

  return (
    <div className="flex min-h-0 flex-1 flex-col p-3.5">
      <div className="mb-3 flex shrink-0 items-center justify-between">
        <h2 className="m-0 text-base font-bold">{t("att.history.title")}</h2>
        <Tag>{bi("31 วันล่าสุด", "Last 31 records")}</Tag>
      </div>

      {isLoading ? (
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
                        className="h-10 w-10 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                      />
                    )}
                    {rec.checkOutEvidence && (
                      <img
                        src={apiClient.attendance.getEvidenceContentUrl(
                          rec.checkOutEvidence.storageObjectId
                        )}
                        alt="Check-out"
                        className="h-10 w-10 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(previewRecord)}
        onCancel={() => setPreviewRecord(null)}
        footer={null}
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
    </div>
  );
}
