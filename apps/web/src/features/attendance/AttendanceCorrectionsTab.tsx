import { CheckOutlined, CloseOutlined } from "@ant-design/icons";
import type {
  AttendanceCorrectionRequestItem,
  AttendanceCorrectionStatus,
  AttendanceCorrectionType,
} from "@employee-platform/shared";
import {
  App,
  Button,
  Input,
  Modal,
  Select,
  Space,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { useState } from "react";
import { DataTableCard } from "../../components/DataTableCard";
import { useT } from "../../i18n";
import {
  useAllCorrectionsQuery,
  useApproveCorrectionMutation,
  useRejectCorrectionMutation,
} from "./useAttendance";

const { Text } = Typography;

export function getCorrectionTypeLabel(
  type: AttendanceCorrectionType,
  bi: (th: string, en: string) => string
): string {
  switch (type) {
    case "MISSING_CHECK_IN":
      return bi("ลืมสแกนเข้างาน", "Missed Check-in");
    case "MISSING_CHECK_OUT":
      return bi("ลืมสแกนออกงาน", "Missed Check-out");
    case "EDIT_TIME":
      return bi("ขอแก้ไขเวลา", "Edit Time");
  }
}

export function getCorrectionStatusTag(
  status: AttendanceCorrectionStatus,
  bi: (th: string, en: string) => string
) {
  switch (status) {
    case "PENDING":
      return <Tag color="processing">{bi("รออนุมัติ", "Pending")}</Tag>;
    case "APPROVED":
      return <Tag color="success">{bi("อนุมัติแล้ว", "Approved")}</Tag>;
    case "REJECTED":
      return <Tag color="error">{bi("ไม่อนุมัติ", "Rejected")}</Tag>;
    case "CANCELLED":
      return <Tag color="default">{bi("ยกเลิกแล้ว", "Cancelled")}</Tag>;
  }
}

export function AttendanceCorrectionsTab() {
  const { message } = App.useApp();
  const { bi, lang } = useT();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [statusFilter, setStatusFilter] = useState<
    AttendanceCorrectionStatus | undefined
  >("PENDING");

  const [reviewTarget, setReviewTarget] = useState<{
    item: AttendanceCorrectionRequestItem;
    action: "approve" | "reject";
  } | null>(null);
  const [reviewComment, setReviewComment] = useState("");

  const { data, isLoading } = useAllCorrectionsQuery({
    page,
    pageSize,
    status: statusFilter,
  });

  const approveMutation = useApproveCorrectionMutation();
  const rejectMutation = useRejectCorrectionMutation();

  const handleConfirmReview = async () => {
    if (!reviewTarget) return;
    if (reviewTarget.action === "reject" && reviewComment.trim().length < 3) {
      void message.warning(
        bi(
          "กรุณาระบุเหตุผลในการไม่อนุมัติอย่างน้อย 3 ตัวอักษร",
          "Please enter a rejection reason (at least 3 characters)"
        )
      );
      return;
    }

    try {
      if (reviewTarget.action === "approve") {
        await approveMutation.mutateAsync({
          id: reviewTarget.item.id,
          comment: reviewComment.trim() || undefined,
        });
        void message.success(
          bi(
            "อนุมัติคำขอและอัปเดตเวลาลงงานเรียบร้อยแล้ว",
            "Correction approved and attendance record updated"
          )
        );
      } else {
        await rejectMutation.mutateAsync({
          id: reviewTarget.item.id,
          comment: reviewComment.trim(),
        });
        void message.success(
          bi("ปฏิเสธคำขอแก้ไขเวลาเรียบร้อยแล้ว", "Correction request rejected")
        );
      }
      setReviewTarget(null);
      setReviewComment("");
    } catch (err) {
      void message.error(
        err instanceof Error
          ? err.message
          : bi("ดำเนินการไม่สำเร็จ", "Action failed")
      );
    }
  };

  const columns: ColumnsType<AttendanceCorrectionRequestItem> = [
    {
      title: bi("พนักงาน", "Employee"),
      key: "employee",
      width: 200,
      render: (_, r) => (
        <div>
          <div className="font-medium">{r.employee.name}</div>
          <Text type="secondary" className="text-xs">
            {r.employee.employeeCode ?? r.employee.username ?? "-"}
            {r.employee.departmentName ? ` • ${r.employee.departmentName}` : ""}
          </Text>
        </div>
      ),
    },
    {
      title: bi("วันที่", "Work Date"),
      dataIndex: "workDate",
      width: 115,
      render: (val: string) => (
        <span className="font-medium">{dayjs(val).format("DD/MM/YYYY")}</span>
      ),
    },
    {
      title: bi("ประเภท", "Type"),
      dataIndex: "correctionType",
      width: 145,
      render: (val: AttendanceCorrectionType) => (
        <Tag color="blue">{getCorrectionTypeLabel(val, bi)}</Tag>
      ),
    },
    {
      title: bi("เวลาเดิม → เวลาที่ขอแก้", "Original → Requested"),
      key: "times",
      width: 220,
      render: (_, r) => {
        const origIn = r.originalCheckInAt
          ? dayjs(r.originalCheckInAt).format("HH:mm")
          : "-";
        const origOut = r.originalCheckOutAt
          ? dayjs(r.originalCheckOutAt).format("HH:mm")
          : "-";
        const reqIn = r.requestedCheckInAt
          ? dayjs(r.requestedCheckInAt).format("HH:mm")
          : origIn;
        const reqOut = r.requestedCheckOutAt
          ? dayjs(r.requestedCheckOutAt).format("HH:mm")
          : origOut;
        const siteLabel = r.requestedSite
          ? lang === "th"
            ? r.requestedSite.nameTh
            : r.requestedSite.nameEn
          : null;

        return (
          <div className="space-y-0.5 text-xs">
            <div>
              <Text type="secondary">{bi("เดิม:", "Old:")}</Text> {origIn} –{" "}
              {origOut}
            </div>
            <div className="font-semibold">
              <Text type="secondary">{bi("ใหม่:", "New:")}</Text> {reqIn} –{" "}
              {reqOut}
            </div>
            {siteLabel && (
              <Text type="secondary" className="block text-[11px]">
                {siteLabel}
              </Text>
            )}
          </div>
        );
      },
    },
    {
      title: bi("เหตุผล", "Reason"),
      dataIndex: "reason",
      width: 220,
      render: (val: string, r) => (
        <div className="text-xs">
          <div>{val}</div>
          {r.reviewComment && (
            <Text type="secondary" className="mt-0.5 block">
              HR: {r.reviewComment}
            </Text>
          )}
        </div>
      ),
    },
    {
      title: bi("สถานะ", "Status"),
      dataIndex: "status",
      width: 120,
      render: (val: AttendanceCorrectionStatus, r) => (
        <div>
          {getCorrectionStatusTag(val, bi)}
          {r.reviewedBy && (
            <Text type="secondary" className="mt-0.5 block text-[11px]">
              {r.reviewedBy.name}
            </Text>
          )}
        </div>
      ),
    },
    {
      title: bi("จัดการ", "Actions"),
      key: "actions",
      width: 175,
      fixed: "right",
      render: (_, r) =>
        r.status === "PENDING" ? (
          <Space size="small">
            <Button
              type="primary"
              size="small"
              icon={<CheckOutlined />}
              onClick={() => {
                setReviewComment("");
                setReviewTarget({ item: r, action: "approve" });
              }}
            >
              {bi("อนุมัติ", "Approve")}
            </Button>
            <Button
              danger
              size="small"
              icon={<CloseOutlined />}
              onClick={() => {
                setReviewComment("");
                setReviewTarget({ item: r, action: "reject" });
              }}
            >
              {bi("ปฏิเสธ", "Reject")}
            </Button>
          </Space>
        ) : (
          <Text type="secondary" className="text-xs">
            {r.reviewedAt ? dayjs(r.reviewedAt).format("DD/MM HH:mm") : "-"}
          </Text>
        ),
    },
  ];

  return (
    <>
      <DataTableCard<AttendanceCorrectionRequestItem>
        rowKey="id"
        columns={columns}
        dataSource={data?.data ?? []}
        loading={isLoading}
        scroll={{ x: 1120 }}
        pagination={{
          current: page,
          pageSize,
          total: data?.meta.total ?? 0,
          showSizeChanger: true,
          onChange: (p, ps) => {
            setPage(p);
            setPageSize(ps);
          },
        }}
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              allowClear
              className="w-44"
              placeholder={bi("ทุกสถานะ", "All statuses")}
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
              options={[
                { value: "PENDING", label: bi("รออนุมัติ", "Pending") },
                { value: "APPROVED", label: bi("อนุมัติแล้ว", "Approved") },
                { value: "REJECTED", label: bi("ไม่อนุมัติ", "Rejected") },
                { value: "CANCELLED", label: bi("ยกเลิกแล้ว", "Cancelled") },
              ]}
            />
          </div>
        }
      />

      <Modal
        open={Boolean(reviewTarget)}
        onCancel={() => setReviewTarget(null)}
        onOk={() => void handleConfirmReview()}
        confirmLoading={approveMutation.isPending || rejectMutation.isPending}
        okButtonProps={{
          danger: reviewTarget?.action === "reject",
        }}
        okText={
          reviewTarget?.action === "approve"
            ? bi("ยืนยันอนุมัติและอัปเดตเวลา", "Confirm Approval")
            : bi("ยืนยันไม่อนุมัติ", "Confirm Rejection")
        }
        cancelText={bi("ยกเลิก", "Cancel")}
        title={
          reviewTarget?.action === "approve"
            ? bi("ยืนยันการอนุมัติคำขอแก้ไขเวลา", "Approve Attendance Correction")
            : bi("ปฏิเสธคำขอแก้ไขเวลา", "Reject Attendance Correction")
        }
      >
        {reviewTarget && (
          <div className="space-y-3 pt-2">
            <div className="text-sm">
              <strong>{reviewTarget.item.employee.name}</strong> —{" "}
              {dayjs(reviewTarget.item.workDate).format("DD/MM/YYYY")} (
              {getCorrectionTypeLabel(reviewTarget.item.correctionType, bi)})
            </div>
            <div className="text-xs">
              <Text type="secondary">{bi("เหตุผลของพนักงาน:", "Reason:")}</Text>{" "}
              {reviewTarget.item.reason}
            </div>
            <div>
              <Text className="mb-1 block text-xs font-medium">
                {reviewTarget.action === "approve"
                  ? bi("หมายเหตุจาก HR (ไม่บังคับ)", "HR Note (Optional)")
                  : bi("เหตุผลในการไม่อนุมัติ (บังคับ)", "Rejection Reason (Required)")}
              </Text>
              <Input.TextArea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder={
                  reviewTarget.action === "approve"
                    ? bi("ระบุหมายเหตุเพิ่มเติมถ้ามี...", "Optional note...")
                    : bi("ระบุเหตุผลในการไม่อนุมัติ...", "Enter rejection reason...")
                }
              />
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
