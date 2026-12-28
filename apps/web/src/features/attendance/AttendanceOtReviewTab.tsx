import { CheckOutlined, EditOutlined, SettingOutlined } from "@ant-design/icons";
import {
  calculateAttendanceMetrics,
  DEFAULT_OT_POLICY,
  getCurrentPayrollMonth,
  getPayrollCycleRange,
  minutesToHoursDecimal,
  PERMISSIONS,
  type AttendanceRecordItem,
} from "@employee-platform/shared";
import {
  App,
  Button,
  DatePicker,
  Input,
  InputNumber,
  Modal,
  Space,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { useMemo, useState } from "react";
import { DataTableCard } from "../../components/DataTableCard";
import { useCurrentUserQuery, useHasPermission } from "../auth/useAuth";
import { useT } from "../../i18n";
import {
  useAdjustOtReviewMutation,
  useAdminAttendanceRecordsQuery,
  useOtPolicyQuery,
  useUpdateOtPolicyMutation,
  useVerifyOtReviewMutation,
} from "./useAttendance";

const { Text } = Typography;

export function AttendanceOtReviewTab() {
  const { message } = App.useApp();
  const { bi } = useT();
  const { data: me } = useCurrentUserQuery();
  const canManageLeavePolicy = useHasPermission(PERMISSIONS.LEAVE_POLICY_MANAGE);
  const canManageSystem = useHasPermission(PERMISSIONS.SYSTEM_SETTINGS);
  const canEditOtPolicy =
    canManageLeavePolicy ||
    canManageSystem ||
    Boolean(
      me?.user.roles.some(
        (r) => r.code === "SUPER_ADMIN" || r.code === "ADMIN" || r.code === "HR"
      )
    );

  const [payrollMonth, setPayrollMonth] = useState<string>(() =>
    getCurrentPayrollMonth()
  );
  const cycle = useMemo(() => getPayrollCycleRange(payrollMonth), [payrollMonth]);

  const { data: otPolicy } = useOtPolicyQuery();
  const { data, isLoading } = useAdminAttendanceRecordsQuery({
    from: cycle.from,
    to: cycle.to,
    page: 1,
    pageSize: 500,
  });

  const verifyMutation = useVerifyOtReviewMutation();
  const adjustMutation = useAdjustOtReviewMutation();
  const updatePolicyMutation = useUpdateOtPolicyMutation();

  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [pWeekdayHours, setPWeekdayHours] = useState<number>(8);
  const [pSatHours, setPSatHours] = useState<number>(4);
  const [pHolHours, setPHolHours] = useState<number>(8);
  const [pRateWeekday, setPRateWeekday] = useState<number>(1.5);
  const [pRateHolBase, setPRateHolBase] = useState<number>(1.0);
  const [pRateHolOt, setPRateHolOt] = useState<number>(3.0);

  const openPolicyModal = () => {
    const p = otPolicy ?? DEFAULT_OT_POLICY;
    setPWeekdayHours(Math.round((p.flexWeekdayRegularMinutes / 60) * 100) / 100);
    setPSatHours(Math.round((p.flexSaturdayRegularMinutes / 60) * 100) / 100);
    setPHolHours(Math.round((p.flexHolidayBaseMinutes / 60) * 100) / 100);
    setPRateWeekday(p.otRateWeekday);
    setPRateHolBase(p.otRateHolidayBase);
    setPRateHolOt(p.otRateHolidayOvertime);
    setPolicyModalOpen(true);
  };

  const handleSavePolicy = async () => {
    try {
      await updatePolicyMutation.mutateAsync({
        flexWeekdayRegularMinutes: Math.round(pWeekdayHours * 60),
        flexSaturdayRegularMinutes: Math.round(pSatHours * 60),
        flexHolidayBaseMinutes: Math.round(pHolHours * 60),
        otRateWeekday: pRateWeekday,
        otRateHolidayBase: pRateHolBase,
        otRateHolidayOvertime: pRateHolOt,
      });
      void message.success(
        bi("บันทึกเกณฑ์ชั่วโมงและตัวคูณ OT เรียบร้อยแล้ว", "OT policy saved")
      );
      setPolicyModalOpen(false);
    } catch (err) {
      void message.error(
        err instanceof Error
          ? err.message
          : bi("บันทึกการตั้งค่าไม่สำเร็จ", "Failed to save OT policy")
      );
    }
  };

  const [adjustTarget, setAdjustTarget] = useState<AttendanceRecordItem | null>(
    null
  );
  const [ot15Min, setOt15Min] = useState<number>(0);
  const [holBaseMin, setHolBaseMin] = useState<number>(0);
  const [holOt3Min, setHolOt3Min] = useState<number>(0);
  const [adjustNote, setAdjustNote] = useState<string>("");

  const rows = useMemo(() => {
    const all = data?.data ?? [];
    return all.filter((rec) => {
      const m = calculateAttendanceMetrics({
        workDate: rec.workDate,
        checkInAt: rec.checkInAt,
        checkOutAt: rec.checkOutAt,
        workScheduleMode: rec.employee.workScheduleMode,
        sessions: rec.sessions,
        otPolicy,
      });
      return (
        m.otMinutes > 0 ||
        rec.employee.workScheduleMode === "FLEXIBLE" ||
        (rec.sessions?.length ?? 0) > 1 ||
        Boolean(rec.otReview)
      );
    });
  }, [data?.data, otPolicy]);

  const handleQuickVerify = async (rec: AttendanceRecordItem) => {
    try {
      await verifyMutation.mutateAsync({ attendanceRecordId: rec.id });
      void message.success(bi("ยืนยันยอด OT เรียบร้อยแล้ว", "OT verified"));
    } catch (err) {
      void message.error(
        err instanceof Error
          ? err.message
          : bi("ยืนยันยอดไม่สำเร็จ", "Failed to verify OT")
      );
    }
  };

  const openAdjustModal = (rec: AttendanceRecordItem) => {
    const m = calculateAttendanceMetrics({
      workDate: rec.workDate,
      checkInAt: rec.checkInAt,
      checkOutAt: rec.checkOutAt,
      workScheduleMode: rec.employee.workScheduleMode,
      sessions: rec.sessions,
      otPolicy,
    });
    setAdjustTarget(rec);
    setOt15Min(rec.otReview?.approvedOt15Minutes ?? m.ot15Minutes);
    setHolBaseMin(
      rec.otReview?.approvedHolidayBaseMinutes ?? m.holidayBaseOtMinutes
    );
    setHolOt3Min(rec.otReview?.approvedHolidayOt3Minutes ?? m.holidayOt3Minutes);
    setAdjustNote(rec.otReview?.reviewNote ?? "");
  };

  const handleConfirmAdjust = async () => {
    if (!adjustTarget) return;
    if (adjustNote.trim().length < 3) {
      void message.warning(
        bi(
          "กรุณาระบุเหตุผลการปรับแก้ยอด OT อย่างน้อย 3 ตัวอักษร",
          "Please enter a reason (at least 3 characters)"
        )
      );
      return;
    }
    try {
      await adjustMutation.mutateAsync({
        attendanceRecordId: adjustTarget.id,
        approvedOt15Minutes: ot15Min,
        approvedHolidayBaseMinutes: holBaseMin,
        approvedHolidayOt3Minutes: holOt3Min,
        note: adjustNote.trim(),
      });
      void message.success(bi("บันทึกการปรับแก้ยอด OT แล้ว", "OT adjusted"));
      setAdjustTarget(null);
    } catch (err) {
      void message.error(
        err instanceof Error
          ? err.message
          : bi("ปรับแก้ยอดไม่สำเร็จ", "Failed to adjust OT")
      );
    }
  };

  const rateWeekday = otPolicy?.otRateWeekday ?? 1.5;
  const rateBase = otPolicy?.otRateHolidayBase ?? 1.0;
  const rateHolOt = otPolicy?.otRateHolidayOvertime ?? 3.0;

  const columns: ColumnsType<AttendanceRecordItem> = [
    {
      title: bi("พนักงาน / โหมด", "Employee / Mode"),
      key: "emp",
      width: 205,
      render: (_, r) => (
        <div>
          <div className="font-medium">{r.employee.name}</div>
          <div className="mt-0.5 flex items-center gap-1.5">
            <Text type="secondary" className="text-xs">
              {r.employee.employeeCode ?? r.employee.username ?? "-"}
            </Text>
            <Tag
              color={r.employee.workScheduleMode === "FLEXIBLE" ? "cyan" : "default"}
              className="!m-0 !text-[10px]"
            >
              {r.employee.workScheduleMode === "FLEXIBLE"
                ? bi("ยืดหยุ่น/หลายรอบ", "Flexible")
                : bi("ปกติ", "Standard")}
            </Tag>
          </div>
        </div>
      ),
    },
    {
      title: bi("วันที่", "Date"),
      dataIndex: "workDate",
      width: 110,
      render: (val: string) => (
        <span className="font-medium">{dayjs(val).format("DD/MM/YYYY")}</span>
      ),
    },
    {
      title: bi("รอบการทำงานจริง", "Work Sessions"),
      key: "sessions",
      width: 230,
      render: (_, r) => {
        if (r.sessions && r.sessions.length > 0) {
          return (
            <div className="space-y-0.5 text-xs">
              {r.sessions.map((s) => (
                <div key={s.id}>
                  <Tag className="!mr-1 !text-[10px]">
                    {bi(`รอบ ${s.sessionNumber}`, `R${s.sessionNumber}`)}
                  </Tag>
                  {dayjs(s.clockInAt).format("HH:mm")} –{" "}
                  {s.clockOutAt ? dayjs(s.clockOutAt).format("HH:mm") : "..."}
                  {typeof s.durationMinutes === "number" && (
                    <Text type="secondary" className="ml-1">
                      ({minutesToHoursDecimal(s.durationMinutes)} {bi("ชม.", "h")})
                    </Text>
                  )}
                </div>
              ))}
            </div>
          );
        }
        return (
          <span className="text-xs">
            {r.checkInAt ? dayjs(r.checkInAt).format("HH:mm") : "-"} –{" "}
            {r.checkOutAt ? dayjs(r.checkOutAt).format("HH:mm") : "-"}
          </span>
        );
      },
    },
    {
      title: bi("ปกติ (ชม.)", "Reg (h)"),
      key: "reg",
      width: 90,
      render: (_, r) => {
        const m = calculateAttendanceMetrics({
          workDate: r.workDate,
          checkInAt: r.checkInAt,
          checkOutAt: r.checkOutAt,
          workScheduleMode: r.employee.workScheduleMode,
          sessions: r.sessions,
          otPolicy,
        });
        return minutesToHoursDecimal(m.regularMinutes);
      },
    },
    {
      title: bi(`OT ${rateWeekday}x (ชม.)`, `OT ${rateWeekday}x (h)`),
      key: "ot15",
      width: 105,
      render: (_, r) => {
        const m = calculateAttendanceMetrics({
          workDate: r.workDate,
          checkInAt: r.checkInAt,
          checkOutAt: r.checkOutAt,
          workScheduleMode: r.employee.workScheduleMode,
          sessions: r.sessions,
          otPolicy,
        });
        const val = r.otReview ? r.otReview.approvedOt15Minutes : m.ot15Minutes;
        return val > 0 ? (
          <Tag color="purple">{minutesToHoursDecimal(val)}</Tag>
        ) : (
          <Text type="secondary">0</Text>
        );
      },
    },
    {
      title: bi(`วันหยุด ${rateBase}x`, `Hol ${rateBase}x`),
      key: "holBase",
      width: 105,
      render: (_, r) => {
        const m = calculateAttendanceMetrics({
          workDate: r.workDate,
          checkInAt: r.checkInAt,
          checkOutAt: r.checkOutAt,
          workScheduleMode: r.employee.workScheduleMode,
          sessions: r.sessions,
          otPolicy,
        });
        const val = r.otReview
          ? r.otReview.approvedHolidayBaseMinutes
          : m.holidayBaseOtMinutes;
        return val > 0 ? (
          <Tag color="orange">{minutesToHoursDecimal(val)}</Tag>
        ) : (
          <Text type="secondary">0</Text>
        );
      },
    },
    {
      title: bi(`วันหยุด ${rateHolOt}x`, `Hol ${rateHolOt}x`),
      key: "hol3",
      width: 100,
      render: (_, r) => {
        const m = calculateAttendanceMetrics({
          workDate: r.workDate,
          checkInAt: r.checkInAt,
          checkOutAt: r.checkOutAt,
          workScheduleMode: r.employee.workScheduleMode,
          sessions: r.sessions,
          otPolicy,
        });
        const val = r.otReview
          ? r.otReview.approvedHolidayOt3Minutes
          : m.holidayOt3Minutes;
        return val > 0 ? (
          <Tag color="magenta">{minutesToHoursDecimal(val)}</Tag>
        ) : (
          <Text type="secondary">0</Text>
        );
      },
    },
    {
      title: bi("สถานะตรวจ OT", "OT Status"),
      key: "status",
      width: 130,
      render: (_, r) => {
        if (!r.otReview) {
          return <Tag>{bi("คำนวณอัตโนมัติ", "Auto")}</Tag>;
        }
        return (
          <div>
            <Tag color={r.otReview.status === "VERIFIED" ? "success" : "warning"}>
              {r.otReview.status === "VERIFIED"
                ? bi("ยืนยันแล้ว", "Verified")
                : bi("ปรับแก้แล้ว", "Adjusted")}
            </Tag>
            {r.otReview.reviewNote && (
              <Text type="secondary" className="mt-0.5 block text-[11px]">
                {r.otReview.reviewNote}
              </Text>
            )}
          </div>
        );
      },
    },
    {
      title: bi("จัดการ", "Actions"),
      key: "actions",
      width: 170,
      fixed: "right",
      render: (_, r) => (
        <Space size="small">
          <Button
            type="primary"
            size="small"
            icon={<CheckOutlined />}
            loading={verifyMutation.isPending}
            onClick={() => void handleQuickVerify(r)}
          >
            {bi("ยืนยัน", "Verify")}
          </Button>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => openAdjustModal(r)}
          >
            {bi("ปรับแก้", "Adjust")}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <>
      <DataTableCard<AttendanceRecordItem>
        rowKey="id"
        columns={columns}
        dataSource={rows}
        loading={isLoading}
        scroll={{ x: 1250 }}
        pagination={{ pageSize: 25, showSizeChanger: true }}
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <DatePicker
              picker="month"
              allowClear={false}
              value={dayjs(`${payrollMonth}-01`)}
              onChange={(m) => {
                if (m) setPayrollMonth(m.format("YYYY-MM"));
              }}
            />
            <Tag color="blue">
              {bi("รอบ HR", "HR Cycle")}: {cycle.from} – {cycle.to}
            </Tag>
            {canEditOtPolicy && (
              <Button
                size="small"
                icon={<SettingOutlined />}
                onClick={openPolicyModal}
              >
                {bi(
                  `ตั้งค่าตัวคูณ OT (${rateWeekday}x / วันหยุด ${rateBase}x, ${rateHolOt}x)`,
                  `OT Rates (${rateWeekday}x / Hol ${rateBase}x, ${rateHolOt}x)`
                )}
              </Button>
            )}
            <Text type="secondary" className="text-xs">
              {bi(
                `แสดงรายการที่มี OT หรือโหมดยืดหยุ่น (${rows.length} รายการ)`,
                `Showing OT & Flexible records (${rows.length})`
              )}
            </Text>
          </div>
        }
      />

      <Modal
        open={Boolean(adjustTarget)}
        onCancel={() => setAdjustTarget(null)}
        onOk={() => void handleConfirmAdjust()}
        confirmLoading={adjustMutation.isPending}
        okText={bi("บันทึกการปรับแก้ยอด OT", "Save Adjusted OT")}
        cancelText={bi("ยกเลิก", "Cancel")}
        title={bi("ปรับแก้ยอด OT รายวัน (HR Override)", "Adjust Daily OT Minutes")}
      >
        {adjustTarget && (
          <div className="space-y-3 pt-2">
            <div className="text-sm">
              <strong>{adjustTarget.employee.name}</strong> —{" "}
              {dayjs(adjustTarget.workDate).format("DD/MM/YYYY")}
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Text className="mb-1 block text-xs">
                  {bi("OT 1.5x (นาที)", "OT 1.5x (min)")}
                </Text>
                <InputNumber
                  min={0}
                  max={1440}
                  className="w-full"
                  value={ot15Min}
                  onChange={(v) => setOt15Min(Number(v ?? 0))}
                />
                <Text type="secondary" className="text-[11px]">
                  = {minutesToHoursDecimal(ot15Min)} {bi("ชม.", "h")}
                </Text>
              </div>
              <div>
                <Text className="mb-1 block text-xs">
                  {bi(`วันหยุด ${rateBase}x (นาที)`, `Hol ${rateBase}x (min)`)}
                </Text>
                <InputNumber
                  min={0}
                  max={1440}
                  className="w-full"
                  value={holBaseMin}
                  onChange={(v) => setHolBaseMin(Number(v ?? 0))}
                />
                <Text type="secondary" className="text-[11px]">
                  = {minutesToHoursDecimal(holBaseMin)} {bi("ชม.", "h")}
                </Text>
              </div>
              <div>
                <Text className="mb-1 block text-xs">
                  {bi("วันหยุด 3.0x (นาที)", "Hol 3.0x (min)")}
                </Text>
                <InputNumber
                  min={0}
                  max={1440}
                  className="w-full"
                  value={holOt3Min}
                  onChange={(v) => setHolOt3Min(Number(v ?? 0))}
                />
                <Text type="secondary" className="text-[11px]">
                  = {minutesToHoursDecimal(holOt3Min)} {bi("ชม.", "h")}
                </Text>
              </div>
            </div>
            <div>
              <Text className="mb-1 block text-xs font-medium">
                {bi("เหตุผลการปรับแก้ (บังคับ)", "Adjustment Reason (Required)")}
              </Text>
              <Input.TextArea
                rows={3}
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                placeholder={bi(
                  "เช่น พนักงานทำงานต่อเนื่องไม่พักเที่ยง, หรือลืมกดหยุดพัก 3 ชม...",
                  "e.g., Worked continuously without lunch break, or forgot to pause..."
                )}
              />
            </div>
          </div>
        )}
      </Modal>
      <Modal
        open={policyModalOpen}
        onCancel={() => setPolicyModalOpen(false)}
        onOk={() => void handleSavePolicy()}
        confirmLoading={updatePolicyMutation.isPending}
        okText={bi("บันทึกการตั้งค่า OT", "Save OT Policy")}
        cancelText={bi("ยกเลิก", "Cancel")}
        title={bi("ตั้งค่าเกณฑ์ชั่วโมงและตัวคูณ OT (HR)", "Configure OT Thresholds & Multipliers")}
      >
        <div className="space-y-4 pt-2">
          <div>
            <Text strong className="mb-2 block text-xs">
              {bi("1. ตัวคูณอัตรา OT (เท่า)", "1. OT Rate Multipliers (x)")}
            </Text>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Text className="mb-1 block text-xs">
                  {bi("OT วันธรรมดา/เสาร์", "Weekday/Sat OT")}
                </Text>
                <InputNumber
                  min={0.5}
                  max={10}
                  step={0.5}
                  addonAfter="x"
                  className="w-full"
                  value={pRateWeekday}
                  onChange={(v) => setPRateWeekday(Number(v ?? 1.5))}
                />
              </div>
              <div>
                <Text className="mb-1 block text-xs">
                  {bi("วันหยุด (8 ชม.แรก)", "Holiday Base")}
                </Text>
                <InputNumber
                  min={0.5}
                  max={10}
                  step={0.5}
                  addonAfter="x"
                  className="w-full"
                  value={pRateHolBase}
                  onChange={(v) => setPRateHolBase(Number(v ?? 1.0))}
                />
              </div>
              <div>
                <Text className="mb-1 block text-xs">
                  {bi("วันหยุด (เกินเกณฑ์)", "Holiday OT")}
                </Text>
                <InputNumber
                  min={0.5}
                  max={10}
                  step={0.5}
                  addonAfter="x"
                  className="w-full"
                  value={pRateHolOt}
                  onChange={(v) => setPRateHolOt(Number(v ?? 3.0))}
                />
              </div>
            </div>
          </div>

          <div>
            <Text strong className="mb-2 block text-xs">
              {bi(
                "2. เกณฑ์ชั่วโมงขั้นต่ำก่อนคิด OT (โหมดยืดหยุ่น / วันหยุด)",
                "2. Minimum Hours Before OT (Flexible / Holiday)"
              )}
            </Text>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Text className="mb-1 block text-xs">
                  {bi("จ.–ศ. (ปกติ)", "Mon–Fri Reg")}
                </Text>
                <InputNumber
                  min={1}
                  max={16}
                  step={0.5}
                  addonAfter={bi("ชม.", "h")}
                  className="w-full"
                  value={pWeekdayHours}
                  onChange={(v) => setPWeekdayHours(Number(v ?? 8))}
                />
              </div>
              <div>
                <Text className="mb-1 block text-xs">
                  {bi("วันเสาร์ (ปกติ)", "Saturday Reg")}
                </Text>
                <InputNumber
                  min={1}
                  max={16}
                  step={0.5}
                  addonAfter={bi("ชม.", "h")}
                  className="w-full"
                  value={pSatHours}
                  onChange={(v) => setPSatHours(Number(v ?? 4))}
                />
              </div>
              <div>
                <Text className="mb-1 block text-xs">
                  {bi("วันหยุด (ฐาน)", "Holiday Base")}
                </Text>
                <InputNumber
                  min={1}
                  max={16}
                  step={0.5}
                  addonAfter={bi("ชม.", "h")}
                  className="w-full"
                  value={pHolHours}
                  onChange={(v) => setPHolHours(Number(v ?? 8))}
                />
              </div>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
