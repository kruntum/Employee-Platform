import {
  BarChartOutlined,
  CalendarOutlined,
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  MobileOutlined,
  PaperClipOutlined,
  PlusOutlined,
  SettingOutlined,
  StopOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { ApiClientError } from "@employee-platform/api-client";
import {
  PERMISSIONS,
  type CompanyHolidayItem,
  type LeaveBalanceItem,
  type LeaveBlackoutPeriodItem,
  type LeaveRequestItem,
  type LeaveRequestStatus,
  type LeaveTypeItem,
} from "@employee-platform/shared";
import {
  App,
  Button,
  DatePicker,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Tabs,
  Tag,
  Typography,
  theme,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { useState } from "react";
import { useNavigate } from "react-router";
import { CodeTag } from "../components/CodeTag";
import { DataTableCard } from "../components/DataTableCard";
import { LeaveReportsTab } from "../components/LeaveReportsTab";
import { PageHeader } from "../components/PageHeader";
import { useHasPermission } from "../features/auth/useAuth";
import {
  useAdjustLeaveBalanceMutation,
  useAllocateLeaveBalancesMutation,
  useApproveLeaveMutation,
  useCancelLeaveMutation,
  useCompanyHolidaysQuery,
  useCreateBlackoutMutation,
  useCreateHolidayMutation,
  useDeleteBlackoutMutation,
  useDeleteHolidayMutation,
  useLeaveBalanceAdjustmentsQuery,
  useLeaveBalancesQuery,
  useLeaveBlackoutsQuery,
  useLeaveRequestsQuery,
  useLeaveTypesQuery,
  useRejectLeaveMutation,
  useUpdateLeaveTypeMutation,
} from "../features/leave/useLeave";
import { useMembersQuery } from "../features/organization/useOrganization";
import { useT } from "../i18n";
import { apiClient } from "../services/api";

const { Text } = Typography;
const { RangePicker } = DatePicker;

const STATUS_COLORS: Record<LeaveRequestStatus, string> = {
  PENDING: "processing",
  APPROVED: "success",
  REJECTED: "error",
  CANCELLED: "default",
};

export function LeaveManagementPage() {
  const { token } = theme.useToken();
  const { message } = App.useApp();
  const { t, bi, lang } = useT();
  const navigate = useNavigate();

  const canApprove = useHasPermission(PERMISSIONS.LEAVE_APPROVE);
  const canManageBalance = useHasPermission(PERMISSIONS.LEAVE_BALANCE_MANAGE);
  const canManagePolicy = useHasPermission(PERMISSIONS.LEAVE_POLICY_MANAGE);

  const [activeTab, setActiveTab] = useState("approvals");
  const [statusFilter, setStatusFilter] = useState<
    LeaveRequestStatus | undefined
  >("PENDING");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [year, setYear] = useState(dayjs().year());

  const { data: requestsRes, isLoading: reqLoading } = useLeaveRequestsQuery({
    page,
    pageSize,
    status: activeTab === "team" ? "APPROVED" : statusFilter,
    scope: "all",
  });
  const { data: leaveTypes, isLoading: typesLoading } =
    useLeaveTypesQuery(true);
  const { data: balances, isLoading: balLoading } = useLeaveBalancesQuery(
    { year },
    activeTab === "balances"
  );
  const { data: holidays, isLoading: holLoading } =
    useCompanyHolidaysQuery(year);
  const { data: blackouts, isLoading: blkLoading } = useLeaveBlackoutsQuery();
  const { data: membersRes } = useMembersQuery({
    page: 1,
    pageSize: 200,
    isActive: true,
  });

  const approveMutation = useApproveLeaveMutation();
  const rejectMutation = useRejectLeaveMutation();
  const cancelMutation = useCancelLeaveMutation();
  const allocateMutation = useAllocateLeaveBalancesMutation();
  const adjustMutation = useAdjustLeaveBalanceMutation();
  const createHolidayMutation = useCreateHolidayMutation();
  const deleteHolidayMutation = useDeleteHolidayMutation();
  const createBlackoutMutation = useCreateBlackoutMutation();
  const deleteBlackoutMutation = useDeleteBlackoutMutation();
  const updateTypeMutation = useUpdateLeaveTypeMutation();

  // Decision Modal (Approve / Reject)
  const [decisionModal, setDecisionModal] = useState<{
    mode: "APPROVE" | "REJECT";
    request: LeaveRequestItem;
  } | null>(null);
  const [decisionComment, setDecisionComment] = useState("");

  // Bulk Allocate Modal
  const [allocModalOpen, setAllocModalOpen] = useState(false);
  const [allocForm] = Form.useForm();

  // Adjust Balance Drawer + Ledger
  const [adjustTarget, setAdjustTarget] = useState<LeaveBalanceItem | null>(
    null
  );
  const [adjustForm] = Form.useForm();
  const { data: adjustments } = useLeaveBalanceAdjustmentsQuery(
    adjustTarget?.id ?? null,
    Boolean(adjustTarget)
  );

  // Holiday, Blackout & Leave Type Policy Modals
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [holidayForm] = Form.useForm();
  const [blackoutModalOpen, setBlackoutModalOpen] = useState(false);
  const [blackoutForm] = Form.useForm();
  const [editingLeaveType, setEditingLeaveType] =
    useState<LeaveTypeItem | null>(null);
  const [typePolicyForm] = Form.useForm();
  const watchAllowAdvance = Form.useWatch("allowAdvanceLeave", typePolicyForm);
  const watchAllowRetro = Form.useWatch("allowRetroactive", typePolicyForm);

  const handleDecisionSubmit = async () => {
    if (!decisionModal) return;
    try {
      if (decisionModal.mode === "APPROVE") {
        await approveMutation.mutateAsync({
          id: decisionModal.request.id,
          comment: decisionComment.trim() || undefined,
        });
        message.success(bi("อนุมัติใบลาเรียบร้อยแล้ว", "Leave approved"));
      } else {
        if (decisionComment.trim().length < 2) {
          message.warning(
            bi("กรุณาระบุเหตุผลที่ไม่อนุมัติ", "Rejection comment is required")
          );
          return;
        }
        await rejectMutation.mutateAsync({
          id: decisionModal.request.id,
          comment: decisionComment.trim(),
        });
        message.success(bi("ปฏิเสธใบลาเรียบร้อยแล้ว", "Leave rejected"));
      }
      setDecisionModal(null);
      setDecisionComment("");
    } catch (err) {
      message.error(
        err instanceof ApiClientError ? err.message : "Action failed"
      );
    }
  };

  const requestColumns: ColumnsType<LeaveRequestItem> = [
    {
      title: bi("พนักงาน", "Employee"),
      key: "emp",
      width: 210,
      render: (_, r) => (
        <Space size={6}>
          {r.employee.employeeCode && <CodeTag>{r.employee.employeeCode}</CodeTag>}
          <span>{r.employee.name}</span>
        </Space>
      ),
    },
    {
      title: bi("ประเภท", "Type"),
      key: "type",
      width: 140,
      render: (_, r) => (
        <Tag color={r.leaveType.colorTag}>
          {lang === "th" ? r.leaveType.nameTh : r.leaveType.nameEn}
        </Tag>
      ),
    },
    {
      title: bi("วันที่ลา", "Dates"),
      key: "dates",
      width: 195,
      render: (_, r) => (
        <span>
          {r.startDate === r.endDate
            ? r.startDate
            : `${r.startDate} – ${r.endDate}`}{" "}
          <Tag>{r.totalDays} {bi("วัน", "d")}</Tag>
        </span>
      ),
    },
    {
      title: bi("เหตุผล / ผู้รับงานแทน", "Reason / Handover"),
      key: "reason",
      width: 240,
      ellipsis: { showTitle: true },
      render: (_, r) => (
        <span>
          {r.reason}
          {r.handoverEmployee && (
            <Text type="secondary" className="ml-2 text-xs">
              ({bi("แทนโดย", "Backup")}: {r.handoverEmployee.name})
            </Text>
          )}
        </span>
      ),
    },
    {
      title: bi("ไฟล์แนบ", "Files"),
      key: "files",
      width: 110,
      render: (_, r) =>
        r.attachments.length === 0 ? (
          "-"
        ) : (
          <Space size={4}>
            {r.attachments.map((att) => (
              <a
                key={att.id}
                href={apiClient.leave.getAttachmentUrl(att.id)}
                target="_blank"
                rel="noreferrer"
              >
                <Tag icon={<PaperClipOutlined />} color="blue">
                  {att.mimeType === "application/pdf" ? "PDF" : "IMG"}
                </Tag>
              </a>
            ))}
          </Space>
        ),
    },
    {
      title: t("common.status"),
      dataIndex: "status",
      width: 115,
      render: (st: LeaveRequestStatus) => (
        <Tag color={STATUS_COLORS[st]}>
          {t(`leave.status.${st}` as Parameters<typeof t>[0])}
        </Tag>
      ),
    },
    {
      title: t("common.actions"),
      key: "actions",
      fixed: "right",
      width: 190,
      render: (_, r) => (
        <Space size={4}>
          {canApprove && r.status === "PENDING" && (
            <>
              <Button
                size="small"
                type="primary"
                icon={<CheckOutlined />}
                onClick={() => {
                  setDecisionComment("");
                  setDecisionModal({ mode: "APPROVE", request: r });
                }}
              >
                {bi("อนุมัติ", "Approve")}
              </Button>
              <Button
                size="small"
                danger
                icon={<CloseOutlined />}
                onClick={() => {
                  setDecisionComment("");
                  setDecisionModal({ mode: "REJECT", request: r });
                }}
              >
                {bi("ปฏิเสธ", "Reject")}
              </Button>
            </>
          )}
          {canApprove && r.status === "APPROVED" && (
            <Popconfirm
              title={bi("ยกเลิกใบลาที่อนุมัติแล้วและคืนโควตา?", "Cancel approved leave and refund quota?")}
              onConfirm={async () => {
                await cancelMutation.mutateAsync({
                  id: r.id,
                  comment: "Cancelled by HR/Manager",
                });
                message.success(bi("ยกเลิกและคืนโควตาแล้ว", "Cancelled & refunded"));
              }}
            >
              <Button size="small" danger icon={<StopOutlined />}>
                {bi("ยกเลิก", "Cancel")}
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const balanceColumns: ColumnsType<LeaveBalanceItem> = [
    {
      title: bi("พนักงาน", "Employee"),
      key: "emp",
      width: 220,
      render: (_, b) => (
        <Space size={6}>
          {b.employee.employeeCode && <CodeTag>{b.employee.employeeCode}</CodeTag>}
          <span>{b.employee.name}</span>
        </Space>
      ),
    },
    {
      title: bi("แผนก", "Department"),
      key: "dept",
      width: 150,
      render: (_, b) => b.employee.departmentName ?? "-",
    },
    {
      title: bi("ประเภทการลา", "Leave Type"),
      key: "type",
      width: 140,
      render: (_, b) => (
        <Tag color={b.leaveType.colorTag}>
          {lang === "th" ? b.leaveType.nameTh : b.leaveType.nameEn}
        </Tag>
      ),
    },
    { title: bi("สิทธิ์ (วัน)", "Entitled"), dataIndex: "entitledDays", width: 100 },
    { title: bi("รออนุมัติ", "Pending"), dataIndex: "pendingDays", width: 100 },
    { title: bi("ใช้ไป", "Used"), dataIndex: "usedDays", width: 90 },
    {
      title: bi("คงเหลือ", "Remaining"),
      dataIndex: "remainingDays",
      width: 105,
      render: (v: number) => <strong className="text-blue-600">{v}</strong>,
    },
    {
      title: t("common.actions"),
      key: "actions",
      fixed: "right",
      width: 120,
      render: (_, b) =>
        canManageBalance ? (
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => {
              setAdjustTarget(b);
              adjustForm.resetFields();
            }}
          >
            {bi("ปรับยอด", "Adjust")}
          </Button>
        ) : null,
    },
  ];

  const typeColumns: ColumnsType<LeaveTypeItem> = [
    { title: t("common.code"), dataIndex: "code", width: 110, render: (v) => <CodeTag>{v}</CodeTag> },
    {
      title: t("common.name"),
      key: "name",
      width: 180,
      render: (_, lt) => (
        <Tag color={lt.colorTag}>{lang === "th" ? lt.nameTh : lt.nameEn}</Tag>
      ),
    },
    {
      title: bi("หักโควตา", "Deducts Quota"),
      dataIndex: "deductsBalance",
      width: 110,
      render: (v: boolean) => (v ? t("common.yes") : t("common.no")),
    },
    {
      title: bi("ลาล่วงหน้า", "Advance Leave"),
      key: "advance",
      width: 155,
      render: (_, lt) =>
        lt.allowAdvanceLeave ? (
          <Tag color="success">
            {lt.maxAdvanceDays !== null
              ? bi(`เปิด (≤ ${lt.maxAdvanceDays} วัน)`, `On (≤ ${lt.maxAdvanceDays}d)`)
              : bi("เปิด (ไม่จำกัด)", "On (Unlimited)")}
          </Tag>
        ) : (
          <Tag color="error">{bi("ปิด (ห้ามล่วงหน้า)", "Disabled")}</Tag>
        ),
    },
    {
      title: bi("แจ้งล่วงหน้า (วัน)", "Min Notice"),
      dataIndex: "minNoticeDays",
      width: 125,
    },
    {
      title: bi("บังคับผู้รับงานแทน", "Handover Req"),
      dataIndex: "requiresHandoverPerson",
      width: 130,
      render: (v: boolean, lt) => (
        <Switch
          size="small"
          checked={v}
          disabled={!canManagePolicy}
          onChange={(checked) =>
            void updateTypeMutation.mutateAsync({
              id: lt.id,
              body: { requiresHandoverPerson: checked },
            })
          }
        />
      ),
    },
    {
      title: t("common.active"),
      dataIndex: "isActive",
      width: 90,
      render: (v: boolean, lt) => (
        <Switch
          size="small"
          checked={v}
          disabled={!canManagePolicy}
          onChange={(checked) =>
            void updateTypeMutation.mutateAsync({
              id: lt.id,
              body: { isActive: checked },
            })
          }
        />
      ),
    },
    {
      title: t("common.actions"),
      key: "editPolicy",
      fixed: "right",
      width: 120,
      render: (_, lt) =>
        canManagePolicy ? (
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => {
              setEditingLeaveType(lt);
              typePolicyForm.setFieldsValue({
                nameTh: lt.nameTh,
                nameEn: lt.nameEn,
                isPaid: lt.isPaid,
                deductsBalance: lt.deductsBalance,
                allowFullDay: lt.allowFullDay,
                allowHalfDay: lt.allowHalfDay,
                allowHourly: lt.allowHourly,
                allowAdvanceLeave: lt.allowAdvanceLeave,
                maxAdvanceDays: lt.maxAdvanceDays,
                minNoticeDays: lt.minNoticeDays,
                allowRetroactive: lt.allowRetroactive,
                maxRetroactiveDays: lt.maxRetroactiveDays,
                requiresAttachment: lt.requiresAttachment,
                attachmentRequiredAfterDays: lt.attachmentRequiredAfterDays,
                requiresHandoverPerson: lt.requiresHandoverPerson,
              });
            }}
          >
            {bi("แก้ไขกติกา", "Edit Policy")}
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <PageHeader
        title={t("leave.title")}
        subtitle={t("leave.subtitle")}
        extra={
          <Button
            icon={<MobileOutlined />}
            onClick={() => navigate("/m/leave")}
          >
            {bi("ยื่นใบลาของฉัน (มือถือ)", "My Leave (Mobile)")}
          </Button>
        }
      />

      <Tabs
        activeKey={activeTab}
        onChange={(k) => {
          setActiveTab(k);
          setPage(1);
        }}
        className="!mb-0"
        items={[
          {
            key: "approvals",
            label: bi("คิวอนุมัติและใบลาทั้งหมด", "Approval Center"),
          },
          {
            key: "team",
            label: (
              <span>
                <TeamOutlined className="mr-1.5" />
                {bi("ตารางทีมลา (อนุมัติแล้ว)", "Team Leave Schedule")}
              </span>
            ),
          },
          {
            key: "balances",
            label: bi("โควตาวันลาประจำปี", "Leave Balances"),
          },
          {
            key: "reports",
            label: (
              <span>
                <BarChartOutlined className="mr-1.5" />
                {bi("รายงานวันลา & Payroll", "Leave Reports & Payroll")}
              </span>
            ),
          },
          {
            key: "policies",
            label: (
              <span>
                <SettingOutlined className="mr-1.5" />
                {bi("ประเภทลา / วันหยุด / Blackout", "Policies & Holidays")}
              </span>
            ),
          },
        ]}
      />

      {(activeTab === "approvals" || activeTab === "team") && (
        <DataTableCard<LeaveRequestItem>
          rowKey="id"
          loading={reqLoading}
          columns={requestColumns}
          dataSource={requestsRes?.data ?? []}
          pagination={{
            current: page,
            pageSize,
            total: requestsRes?.meta.total ?? 0,
            onChange: (p, ps) => {
              setPage(p);
              setPageSize(ps);
            },
          }}
          toolbar={
            activeTab === "approvals" ? (
              <Select
                allowClear
                placeholder={bi("ทุกสถานะ", "All statuses")}
                style={{ width: 170 }}
                value={statusFilter}
                onChange={(v) => {
                  setStatusFilter(v);
                  setPage(1);
                }}
                options={[
                  { value: "PENDING", label: t("leave.status.PENDING") },
                  { value: "APPROVED", label: t("leave.status.APPROVED") },
                  { value: "REJECTED", label: t("leave.status.REJECTED") },
                  { value: "CANCELLED", label: t("leave.status.CANCELLED") },
                ]}
              />
            ) : null
          }
        />
      )}

      {activeTab === "balances" && (
        <DataTableCard<LeaveBalanceItem>
          rowKey="id"
          loading={balLoading}
          columns={balanceColumns}
          dataSource={balances ?? []}
          pagination={false}
          toolbar={
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <Space>
                <InputNumber
                  min={2020}
                  max={2100}
                  value={year}
                  onChange={(v) => v && setYear(v)}
                  addonBefore={bi("ปี", "Year")}
                />
              </Space>
              {canManageBalance && (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    allocForm.setFieldsValue({
                      year,
                      leaveTypeId: leaveTypes?.[0]?.id,
                      entitledDays: 6,
                      reason: `Annual quota allocation ${year}`,
                    });
                    setAllocModalOpen(true);
                  }}
                >
                  {bi("จัดสรรโควตา (รายคน / ทุกคน)", "Allocate Quota (Individual / All)")}
                </Button>
              )}
            </div>
          }
        />
      )}

      {activeTab === "reports" && (
        <LeaveReportsTab
          onJumpToPending={() => {
            setStatusFilter("PENDING");
            setActiveTab("approvals");
          }}
        />
      )}

      {activeTab === "policies" && (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
          <div className="h-64 shrink-0 flex flex-col">
            <DataTableCard<LeaveTypeItem>
              rowKey="id"
              loading={typesLoading}
              columns={typeColumns}
              dataSource={leaveTypes ?? []}
              pagination={false}
              toolbar={
                <span className="font-semibold text-xs">
                  {bi("ประเภทการลา (Leave Types)", "Leave Types")}
                </span>
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div className="h-64 flex flex-col">
              <DataTableCard<CompanyHolidayItem>
                rowKey="id"
                loading={holLoading}
                dataSource={holidays ?? []}
                pagination={false}
                columns={[
                  { title: bi("วันที่", "Date"), dataIndex: "holidayDate", width: 110 },
                  {
                    title: bi("ชื่อวันหยุด", "Holiday"),
                    key: "name",
                    render: (_, h) => (lang === "th" ? h.nameTh : h.nameEn),
                  },
                  {
                    title: "",
                    key: "del",
                    width: 60,
                    render: (_, h) =>
                      canManagePolicy ? (
                        <Button
                          size="small"
                          danger
                          icon={<DeleteOutlined />}
                          onClick={() => void deleteHolidayMutation.mutateAsync(h.id)}
                        />
                      ) : null,
                  },
                ]}
                toolbar={
                  <div className="flex w-full items-center justify-between">
                    <span className="text-xs font-semibold">
                      <CalendarOutlined className="mr-1.5" />
                      {bi(`วันหยุดบริษัท (${year})`, `Company Holidays (${year})`)}
                    </span>
                    {canManagePolicy && (
                      <Button
                        size="small"
                        type="primary"
                        icon={<PlusOutlined />}
                        onClick={() => {
                          holidayForm.resetFields();
                          setHolidayModalOpen(true);
                        }}
                      >
                        {bi("เพิ่มวันหยุด", "Add Holiday")}
                      </Button>
                    )}
                  </div>
                }
              />
            </div>

            <div className="h-64 flex flex-col">
              <DataTableCard<LeaveBlackoutPeriodItem>
                rowKey="id"
                loading={blkLoading}
                dataSource={blackouts ?? []}
                pagination={false}
                columns={[
                  { title: bi("ชื่อช่วงห้ามลา", "Blackout Name"), dataIndex: "name" },
                  {
                    title: bi("ช่วงวันที่", "Range"),
                    key: "range",
                    width: 175,
                    render: (_, b) => `${b.startDate} – ${b.endDate}`,
                  },
                  {
                    title: bi("โหมด", "Mode"),
                    dataIndex: "enforcementMode",
                    width: 85,
                    render: (m: string) => (
                      <Tag color={m === "BLOCK" ? "error" : "warning"}>{m}</Tag>
                    ),
                  },
                  {
                    title: "",
                    key: "del",
                    width: 60,
                    render: (_, b) =>
                      canManagePolicy ? (
                        <Button
                          size="small"
                          danger
                          icon={<DeleteOutlined />}
                          onClick={() => void deleteBlackoutMutation.mutateAsync(b.id)}
                        />
                      ) : null,
                  },
                ]}
                toolbar={
                  <div className="flex w-full items-center justify-between">
                    <span className="text-xs font-semibold">
                      {bi("ช่วงจำกัด/ห้ามลา (Blackout Periods)", "Blackout Periods")}
                    </span>
                    {canManagePolicy && (
                      <Button
                        size="small"
                        type="primary"
                        icon={<PlusOutlined />}
                        onClick={() => {
                          blackoutForm.resetFields();
                          blackoutForm.setFieldsValue({ enforcementMode: "WARN" });
                          setBlackoutModalOpen(true);
                        }}
                      >
                        {bi("เพิ่มช่วง Blackout", "Add Blackout")}
                      </Button>
                    )}
                  </div>
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* Approve / Reject Modal */}
      <Modal
        open={Boolean(decisionModal)}
        onCancel={() => setDecisionModal(null)}
        onOk={() => void handleDecisionSubmit()}
        confirmLoading={approveMutation.isPending || rejectMutation.isPending}
        title={
          decisionModal?.mode === "APPROVE"
            ? bi("ยืนยันอนุมัติใบลา", "Approve Leave Request")
            : bi("ปฏิเสธใบลา (ต้องระบุเหตุผล)", "Reject Leave Request")
        }
      >
        <div className="space-y-3 pt-2">
          <div className="text-xs">
            <strong>{decisionModal?.request.employee.name}</strong> —{" "}
            {decisionModal?.request.leaveType.nameTh} (
            {decisionModal?.request.totalDays} {bi("วัน", "days")})
          </div>
          <Input.TextArea
            rows={3}
            value={decisionComment}
            onChange={(e) => setDecisionComment(e.target.value)}
            placeholder={
              decisionModal?.mode === "REJECT"
                ? bi("ระบุเหตุผลที่ไม่อนุมัติ...", "Enter rejection reason...")
                : bi("หมายเหตุเพิ่มเติม (ไม่บังคับ)...", "Optional comment...")
            }
          />
        </div>
      </Modal>

      {/* Allocate Quota Modal (Individual or Bulk) */}
      <Modal
        open={allocModalOpen}
        onCancel={() => setAllocModalOpen(false)}
        confirmLoading={allocateMutation.isPending}
        title={bi("จัดสรรโควตาวันลาประจำปี (รายคน หรือ ทุกคน)", "Allocate Annual Leave Quota (Individual / All)")}
        onOk={async () => {
          const v = await allocForm.validateFields();
          const res = await allocateMutation.mutateAsync({
            year: v.year,
            leaveTypeId: v.leaveTypeId,
            entitledDays: v.entitledDays,
            reason: v.reason,
            ...(Array.isArray(v.userIds) && v.userIds.length > 0
              ? { userIds: v.userIds }
              : {}),
          });
          message.success(
            bi(
              `จัดสรรโควตาสำเร็จ (${res.affectedCount} คน)`,
              `Allocated quota for ${res.affectedCount} employee(s)`
            )
          );
          setAllocModalOpen(false);
        }}
      >
        <Form form={allocForm} layout="vertical" className="pt-2">
          <Form.Item
            name="userIds"
            label={bi(
              "เลือกพนักงาน (เลือก 1 คนขึ้นไป หรือเว้นว่างเพื่อจัดสรรให้ทุกคน)",
              "Target Employees (Select individual(s) or leave empty for all active)"
            )}
          >
            <Select
              mode="multiple"
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder={bi(
                "เว้นว่าง = จัดสรรให้พนักงานที่ใช้งานทุกคน",
                "Leave empty = allocate to all active employees"
              )}
              options={(membersRes?.data ?? []).map((m) => ({
                value: m.userId,
                label: `${m.employeeCode} — ${m.firstName} ${m.lastName}${m.nickname ? ` (${m.nickname})` : ""}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="year" label={bi("ปี", "Year")} rules={[{ required: true }]}>
            <InputNumber min={2020} max={2100} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item
            name="leaveTypeId"
            label={bi("ประเภทการลา", "Leave Type")}
            rules={[{ required: true }]}
          >
            <Select
              options={(leaveTypes ?? [])
                .filter((lt) => lt.deductsBalance)
                .map((lt) => ({
                  value: lt.id,
                  label: lang === "th" ? lt.nameTh : lt.nameEn,
                }))}
            />
          </Form.Item>
          <Form.Item
            name="entitledDays"
            label={bi("จำนวนวันลาที่จัดสรร (วัน)", "Entitled Days")}
            rules={[{ required: true }]}
          >
            <InputNumber min={0} max={365} step={0.5} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item
            name="reason"
            label={bi("หมายเหตุ / เหตุผล", "Reason")}
            rules={[{ required: true, min: 2 }]}
          >
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      {/* Adjust Balance Drawer + Audit Ledger */}
      <Drawer
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={
          adjustTarget
            ? `${bi("ปรับโควตาวันลา", "Adjust Balance")} — ${adjustTarget.employee.name}`
            : ""
        }
      >
        {adjustTarget && (
          <div className="space-y-4">
            <div
              className="rounded-lg border p-3 text-xs"
              style={{
                borderColor: token.colorBorderSecondary,
                backgroundColor: token.colorFillAlter,
              }}
            >
              <div>
                <strong>{adjustTarget.leaveType.nameTh}</strong> ({adjustTarget.year})
              </div>
              <div className="mt-1">
                {bi("สิทธิ์:", "Entitled:")} {adjustTarget.entitledDays} |{" "}
                {bi("ใช้ไป:", "Used:")} {adjustTarget.usedDays} |{" "}
                {bi("คงเหลือ:", "Remaining:")}{" "}
                <strong>{adjustTarget.remainingDays}</strong>
              </div>
            </div>

            <Form
              form={adjustForm}
              layout="vertical"
              onFinish={async (v) => {
                try {
                  await adjustMutation.mutateAsync({
                    balanceId: adjustTarget.id,
                    deltaDays: v.deltaDays,
                    reason: v.reason,
                  });
                  message.success(t("common.savedSuccess"));
                  setAdjustTarget(null);
                } catch (err) {
                  message.error(
                    err instanceof ApiClientError ? err.message : "Failed"
                  );
                }
              }}
            >
              <Form.Item
                name="deltaDays"
                label={bi("ปรับเพิ่ม/ลด (วัน เช่น +2 หรือ -1)", "Delta Days (e.g. +2 or -1)")}
                rules={[{ required: true }]}
              >
                <InputNumber step={0.5} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item
                name="reason"
                label={bi("เหตุผลการปรับยอด (จำเป็น)", "Reason (Required)")}
                rules={[{ required: true, min: 2 }]}
              >
                <Input.TextArea rows={2} />
              </Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                block
                loading={adjustMutation.isPending}
              >
                {t("common.save")}
              </Button>
            </Form>

            <div className="border-t pt-3">
              <div className="mb-2 text-xs font-semibold">
                {bi("ประวัติการปรับยอด (Ledger)", "Adjustment Ledger")}
              </div>
              <div className="space-y-2 text-xs">
                {(adjustments ?? []).map((a) => (
                  <div
                    key={a.id}
                    className="rounded-lg border p-2"
                    style={{
                      borderColor: token.colorBorderSecondary,
                      backgroundColor: token.colorBgContainer,
                    }}
                  >
                    <div className="flex justify-between font-semibold">
                      <span className={a.deltaDays >= 0 ? "text-emerald-600" : "text-red-500"}>
                        {a.deltaDays >= 0 ? `+${a.deltaDays}` : a.deltaDays} {bi("วัน", "d")}
                      </span>
                      <span style={{ color: token.colorTextSecondary }}>
                        {dayjs(a.createdAt).format("YYYY-MM-DD HH:mm")}
                      </span>
                    </div>
                    <div className="mt-0.5" style={{ color: token.colorTextSecondary }}>
                      {a.reason} {a.actorName ? `(${a.actorName})` : ""}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Add Holiday Modal */}
      <Modal
        open={holidayModalOpen}
        onCancel={() => setHolidayModalOpen(false)}
        confirmLoading={createHolidayMutation.isPending}
        title={bi("เพิ่มวันหยุดบริษัท", "Add Company Holiday")}
        onOk={async () => {
          const v = await holidayForm.validateFields();
          await createHolidayMutation.mutateAsync({
            holidayDate: v.date.format("YYYY-MM-DD"),
            nameTh: v.nameTh,
            nameEn: v.nameEn,
          });
          message.success(t("common.savedSuccess"));
          setHolidayModalOpen(false);
        }}
      >
        <Form form={holidayForm} layout="vertical" className="pt-2">
          <Form.Item name="date" label={bi("วันที่", "Date")} rules={[{ required: true }]}>
            <DatePicker style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="nameTh" label={bi("ชื่อวันหยุด (ไทย)", "Name (TH)")} rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="nameEn" label={bi("ชื่อวันหยุด (EN)", "Name (EN)")} rules={[{ required: true }]}>
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      {/* Add Blackout Modal */}
      <Modal
        open={blackoutModalOpen}
        onCancel={() => setBlackoutModalOpen(false)}
        confirmLoading={createBlackoutMutation.isPending}
        title={bi("เพิ่มช่วงจำกัด/ห้ามลา (Blackout Period)", "Add Blackout Period")}
        onOk={async () => {
          const v = await blackoutForm.validateFields();
          await createBlackoutMutation.mutateAsync({
            name: v.name,
            startDate: v.range[0].format("YYYY-MM-DD"),
            endDate: v.range[1].format("YYYY-MM-DD"),
            restrictedLeaveTypeIds: v.restrictedLeaveTypeIds ?? [],
            enforcementMode: v.enforcementMode,
          });
          message.success(t("common.savedSuccess"));
          setBlackoutModalOpen(false);
        }}
      >
        <Form form={blackoutForm} layout="vertical" className="pt-2">
          <Form.Item name="name" label={bi("ชื่อช่วงเวลา", "Period Name")} rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="range" label={bi("ช่วงวันที่", "Date Range")} rules={[{ required: true }]}>
            <RangePicker style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item
            name="restrictedLeaveTypeIds"
            label={bi("ประเภทลาที่จำกัด (เว้นว่าง = ทุกประเภท)", "Restricted Leave Types (empty = all)")}
          >
            <Select
              mode="multiple"
              options={(leaveTypes ?? []).map((lt) => ({
                value: lt.id,
                label: lang === "th" ? lt.nameTh : lt.nameEn,
              }))}
            />
          </Form.Item>
          <Form.Item name="enforcementMode" label={bi("โหมดการบังคับใช้", "Enforcement Mode")} rules={[{ required: true }]}>
            <Select
              options={[
                { value: "WARN", label: "WARN (แจ้งเตือนให้รับทราบ)" },
                { value: "BLOCK", label: "BLOCK (ห้ามส่งใบลา)" },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Edit Leave Type Policy Modal */}
      <Modal
        open={Boolean(editingLeaveType)}
        onCancel={() => setEditingLeaveType(null)}
        confirmLoading={updateTypeMutation.isPending}
        width={600}
        title={
          editingLeaveType
            ? `${bi("แก้ไขกติกาประเภทการลา", "Edit Leave Type Policy")} — ${editingLeaveType.nameTh}`
            : ""
        }
        onOk={async () => {
          if (!editingLeaveType) return;
          const v = await typePolicyForm.validateFields();
          await updateTypeMutation.mutateAsync({
            id: editingLeaveType.id,
            body: {
              nameTh: v.nameTh,
              nameEn: v.nameEn,
              isPaid: v.isPaid,
              deductsBalance: v.deductsBalance,
              allowFullDay: v.allowFullDay,
              allowHalfDay: v.allowHalfDay,
              allowHourly: v.allowHourly,
              allowAdvanceLeave: v.allowAdvanceLeave,
              maxAdvanceDays: v.allowAdvanceLeave ? (v.maxAdvanceDays ?? null) : null,
              minNoticeDays: v.allowAdvanceLeave ? (v.minNoticeDays ?? 0) : 0,
              allowRetroactive: v.allowRetroactive,
              maxRetroactiveDays: v.allowRetroactive ? (v.maxRetroactiveDays ?? null) : null,
              requiresAttachment: v.requiresAttachment,
              attachmentRequiredAfterDays: v.attachmentRequiredAfterDays ?? null,
              requiresHandoverPerson: v.requiresHandoverPerson,
            },
          });
          message.success(t("common.savedSuccess"));
          setEditingLeaveType(null);
        }}
      >
        <Form form={typePolicyForm} layout="vertical" className="pt-2">
          <div className="grid grid-cols-2 gap-3">
            <Form.Item name="nameTh" label={bi("ชื่อประเภท (ไทย)", "Name (TH)")} rules={[{ required: true }]}>
              <Input />
            </Form.Item>
            <Form.Item name="nameEn" label={bi("ชื่อประเภท (EN)", "Name (EN)")} rules={[{ required: true }]}>
              <Input />
            </Form.Item>
          </div>

          <div
            className="mb-3 rounded-lg border p-3"
            style={{
              borderColor: token.colorBorderSecondary,
              backgroundColor: token.colorFillAlter,
            }}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Form.Item
                name="allowAdvanceLeave"
                label={bi("อนุญาตให้ลาล่วงหน้า", "Allow Advance Leave")}
                valuePropName="checked"
                className="!mb-0"
              >
                <Switch />
              </Form.Item>
              <Form.Item
                name="maxAdvanceDays"
                label={bi("ล่วงหน้าได้สูงสุด (วัน)", "Max Advance Days")}
                className="!mb-0"
              >
                <InputNumber
                  min={1}
                  max={365}
                  disabled={!watchAllowAdvance}
                  placeholder={bi("เว้นว่าง = ไม่จำกัด", "Blank = unlimited")}
                  style={{ width: "100%" }}
                />
              </Form.Item>
              <Form.Item
                name="minNoticeDays"
                label={bi("แจ้งล่วงหน้าขั้นต่ำ (วัน)", "Min Notice Days")}
                className="!mb-0"
              >
                <InputNumber
                  min={0}
                  max={365}
                  disabled={!watchAllowAdvance}
                  style={{ width: "100%" }}
                />
              </Form.Item>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="allowRetroactive"
              label={bi("อนุญาตให้ลาย้อนหลัง", "Allow Retroactive")}
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
            <Form.Item
              name="maxRetroactiveDays"
              label={bi("ย้อนหลังได้สูงสุด (วัน)", "Max Retroactive Days")}
            >
              <InputNumber
                min={1}
                max={365}
                disabled={!watchAllowRetro}
                placeholder={bi("เว้นว่าง = ไม่จำกัด", "Blank = unlimited")}
                style={{ width: "100%" }}
              />
            </Form.Item>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="requiresAttachment"
              label={bi("บังคับแนบเอกสารทุกครั้ง", "Always Require Attachment")}
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
            <Form.Item
              name="attachmentRequiredAfterDays"
              label={bi("บังคับแนบเอกสารเมื่อลา ≥ (วัน)", "Require Attachment After (Days)")}
            >
              <InputNumber min={0.5} max={365} step={0.5} style={{ width: "100%" }} />
            </Form.Item>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Form.Item name="allowFullDay" label={bi("เต็มวัน", "Full Day")} valuePropName="checked" className="!mb-1">
              <Switch />
            </Form.Item>
            <Form.Item name="allowHalfDay" label={bi("ครึ่งวัน", "Half Day")} valuePropName="checked" className="!mb-1">
              <Switch />
            </Form.Item>
            <Form.Item name="allowHourly" label={bi("รายชั่วโมง", "Hourly")} valuePropName="checked" className="!mb-1">
              <Switch />
            </Form.Item>
            <Form.Item name="isPaid" label={bi("จ่ายค่าจ้าง (Paid)", "Paid Leave")} valuePropName="checked" className="!mb-0">
              <Switch />
            </Form.Item>
            <Form.Item name="deductsBalance" label={bi("หักโควตาวันลา", "Deducts Quota")} valuePropName="checked" className="!mb-0">
              <Switch />
            </Form.Item>
            <Form.Item name="requiresHandoverPerson" label={bi("บังคับผู้รับงานแทน", "Handover Req")} valuePropName="checked" className="!mb-0">
              <Switch />
            </Form.Item>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
