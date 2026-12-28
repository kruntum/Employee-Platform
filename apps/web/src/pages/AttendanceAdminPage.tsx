import {
  ClockCircleOutlined,
  DownloadOutlined,
  EditOutlined,
  EnvironmentOutlined,
  EyeOutlined,
  MobileOutlined,
  PrinterOutlined,
  ReloadOutlined,
  UserOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import {
  calculateAttendanceMetrics,
  enumerateDatesInRange,
  getCurrentPayrollMonth,
  getPayrollCycleRange,
  getWorkDateDayType,
  minutesToHoursDecimal,
  PERMISSIONS,
  type ApprovedLeaveDayOverlay,
  type AttendanceRecordItem,
} from "@employee-platform/shared";
import { useQuery } from "@tanstack/react-query";
import {
  App,
  Badge,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Input,
  Modal,
  Select,
  Space,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  theme,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { CodeTag } from "../components/CodeTag";
import { DataTableCard } from "../components/DataTableCard";
import { PageHeader } from "../components/PageHeader";
import { AttendanceCorrectionsTab } from "../features/attendance/AttendanceCorrectionsTab";
import { AttendanceOtReviewTab } from "../features/attendance/AttendanceOtReviewTab";
import {
  exportAttendanceToExcel,
  exportIndividualAttendanceToExcel,
} from "../features/attendance/excel-export";
import {
  useAdminAttendanceRecordsQuery,
  useAllCorrectionsQuery,
  useCompanySitesQuery,
} from "../features/attendance/useAttendance";
import { useHasPermission } from "../features/auth/useAuth";
import { useApprovedLeaveOverlayQuery } from "../features/leave/useLeave";
import { useT } from "../i18n";
import { apiClient as api } from "../services/api";

const { RangePicker } = DatePicker;
const { Text } = Typography;

interface IndividualDayRow {
  workDate: string;
  dayType: "WEEKDAY" | "SATURDAY" | "SUNDAY";
  record: AttendanceRecordItem | null;
  approvedLeave: ApprovedLeaveDayOverlay | null;
  lateMinutes: number;
  earlyLeaveMinutes: number;
  regularMinutes: number;
  otMinutes: number;
}

const DOW_TH = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
const DOW_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function getDowLabel(workDate: string, lang: "th" | "en"): string {
  const [y, m, d] = workDate.split("-").map(Number);
  if (!y || !m || !d) return "";
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return (lang === "th" ? DOW_TH : DOW_EN)[dow] ?? "";
}

export function AttendanceAdminPage() {
  const { token } = theme.useToken();
  const { message } = App.useApp();
  const { t, bi, lang } = useT();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const canManageAttendance = useHasPermission(PERMISSIONS.ATTENDANCE_MANAGE);
  const canApproveCorrections = useHasPermission(
    PERMISSIONS.ATTENDANCE_CORRECTION_APPROVE
  );

  const initialTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<
    "all" | "individual" | "corrections" | "ot-review"
  >(
    !canManageAttendance && canApproveCorrections
      ? "corrections"
      : initialTab === "corrections" && canApproveCorrections
        ? "corrections"
        : initialTab === "ot-review" && canManageAttendance
          ? "ot-review"
          : initialTab === "individual" && canManageAttendance
            ? "individual"
            : "all"
  );

  const { data: pendingCorrectionsData } = useAllCorrectionsQuery(
    { status: "PENDING", page: 1, pageSize: 1 },
    canApproveCorrections
  );
  const pendingCorrectionsCount = pendingCorrectionsData?.meta.total ?? 0;

  // Tab 1: All records filters
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [siteId, setSiteId] = useState<string | undefined>(undefined);
  const [dateRange, setDateRange] = useState<[string, string] | null>(() => {
    const cycle = getPayrollCycleRange(getCurrentPayrollMonth());
    return [cycle.from, cycle.to];
  });
  const [selectedRecord, setSelectedRecord] =
    useState<AttendanceRecordItem | null>(null);
  const [exporting, setExporting] = useState(false);

  // Tab 2: Individual report filters (HR 26 -> 25 payroll cycle)
  const [payrollMonth, setPayrollMonth] = useState<string>(() =>
    getCurrentPayrollMonth()
  );
  const [selectedUserId, setSelectedUserId] = useState<string | undefined>(
    undefined
  );

  const payrollCycle = useMemo(
    () => getPayrollCycleRange(payrollMonth),
    [payrollMonth]
  );

  const { data: sites } = useCompanySitesQuery(canManageAttendance);
  const { data: accountsRes } = useQuery({
    queryKey: ["attendance", "employee-accounts"],
    queryFn: () => api.adminAccounts.list({ page: 1, pageSize: 100 }),
    staleTime: 60_000,
    enabled: canManageAttendance,
  });

  const employeeOptions = useMemo(
    () =>
      (accountsRes?.data ?? []).map((acc) => ({
        value: acc.id,
        label: acc.username ? `${acc.name} (@${acc.username})` : acc.name,
        account: acc,
      })),
    [accountsRes?.data]
  );

  const effectiveUserId = selectedUserId ?? employeeOptions[0]?.value;
  const selectedAccount = employeeOptions.find(
    (o) => o.value === effectiveUserId
  )?.account;

  const { data, isLoading, refetch } = useAdminAttendanceRecordsQuery(
    {
      page,
      pageSize,
      search: search.trim() || undefined,
      siteId,
      from: dateRange?.[0],
      to: dateRange?.[1],
    },
    canManageAttendance
  );

  const { data: individualRes, isLoading: individualLoading } =
    useAdminAttendanceRecordsQuery(
      {
        page: 1,
        pageSize: 60,
        userId: effectiveUserId,
        from: payrollCycle.from,
        to: payrollCycle.to,
      },
      canManageAttendance && activeTab === "individual" && Boolean(effectiveUserId)
    );

  const { data: approvedLeaveOverlay } = useApprovedLeaveOverlayQuery(
    {
      userId: effectiveUserId,
      from: payrollCycle.from,
      to: payrollCycle.to,
    },
    canManageAttendance && activeTab === "individual" && Boolean(effectiveUserId)
  );

  const individualRows = useMemo<IndividualDayRow[]>(() => {
    const byDate = new Map(
      (individualRes?.data ?? []).map((r) => [r.workDate, r])
    );
    const leaveByDate = new Map(
      (approvedLeaveOverlay ?? []).map((lv) => [lv.date, lv])
    );
    return enumerateDatesInRange(payrollCycle.from, payrollCycle.to).map(
      (workDate) => {
        const rec = byDate.get(workDate) ?? null;
        const approvedLeave = leaveByDate.get(workDate) ?? null;
        const dayType = getWorkDateDayType(workDate);
        if (!rec) {
          return {
            workDate,
            dayType,
            record: null,
            approvedLeave,
            lateMinutes: 0,
            earlyLeaveMinutes: 0,
            regularMinutes: 0,
            otMinutes: 0,
          };
        }
        const m = calculateAttendanceMetrics({
          workDate: rec.workDate,
          checkInAt: rec.checkInAt,
          checkOutAt: rec.checkOutAt,
        });
        return {
          workDate,
          dayType: m.dayType,
          record: rec,
          approvedLeave,
          lateMinutes: m.lateMinutes,
          earlyLeaveMinutes: m.earlyLeaveMinutes,
          regularMinutes: m.regularMinutes,
          otMinutes: m.otMinutes,
        };
      }
    );
  }, [
    individualRes?.data,
    approvedLeaveOverlay,
    payrollCycle.from,
    payrollCycle.to,
  ]);

  const individualTotals = useMemo(() => {
    let workDays = 0;
    let completedDays = 0;
    let lateCount = 0;
    let lateMinutes = 0;
    let regularMinutes = 0;
    let otMinutes = 0;
    let missingWorkdays = 0;

    for (const row of individualRows) {
      if (row.record) {
        workDays += 1;
        if (row.record.status === "COMPLETED") completedDays += 1;
        if (row.lateMinutes > 0) {
          lateCount += 1;
          lateMinutes += row.lateMinutes;
        }
        regularMinutes += row.regularMinutes;
        otMinutes += row.otMinutes;
      } else if (
        !row.approvedLeave &&
        row.dayType !== "SUNDAY" &&
        row.workDate <= dayjs().format("YYYY-MM-DD")
      ) {
        missingWorkdays += 1;
      }
    }

    return {
      workDays,
      completedDays,
      lateCount,
      lateMinutes,
      regularHours: minutesToHoursDecimal(regularMinutes),
      otHours: minutesToHoursDecimal(otMinutes),
      missingWorkdays,
    };
  }, [individualRows]);

  const handleExportAllExcel = async () => {
    setExporting(true);
    try {
      const allRecords: AttendanceRecordItem[] = [];
      let currentPage = 1;
      let totalPages = 1;

      do {
        const res = await api.attendance.listAll({
          page: currentPage,
          pageSize: 100,
          search: search.trim() || undefined,
          siteId,
          from: dateRange?.[0],
          to: dateRange?.[1],
        });
        allRecords.push(...res.data);
        totalPages = res.meta.totalPages;
        currentPage += 1;
      } while (currentPage <= totalPages && currentPage <= 50);

      if (allRecords.length === 0) {
        message.warning(
          bi("ไม่พบข้อมูลการลงเวลาในช่วงที่เลือก", "No attendance records to export")
        );
        return;
      }

      const label = dateRange
        ? `${dateRange[0]}_to_${dateRange[1]}`
        : dayjs().format("YYYY-MM");
      exportAttendanceToExcel({ records: allRecords, label });
      message.success(
        bi(
          `ส่งออกไฟล์ Excel เรียบร้อยแล้ว (${allRecords.length} รายการ)`,
          `Exported ${allRecords.length} records to Excel`
        )
      );
    } catch {
      message.error(
        bi("ไม่สามารถส่งออกไฟล์ Excel ได้", "Failed to export Excel")
      );
    } finally {
      setExporting(false);
    }
  };

  const handleExportIndividualExcel = () => {
    if (!selectedAccount) return;
    const firstEmpCode = individualRes?.data?.[0]?.employee.employeeCode ?? null;
    exportIndividualAttendanceToExcel({
      employeeName: selectedAccount.name,
      employeeCode: firstEmpCode,
      username: selectedAccount.username,
      from: payrollCycle.from,
      to: payrollCycle.to,
      records: individualRes?.data ?? [],
    });
    message.success(
      bi(
        `ส่งออกรายงานรายบุคคลของ ${selectedAccount.name} เรียบร้อยแล้ว`,
        `Exported individual report for ${selectedAccount.name}`
      )
    );
  };

  const allColumns: ColumnsType<AttendanceRecordItem> = [
    {
      title: bi("วันที่", "Work Date"),
      dataIndex: "workDate",
      width: 110,
      render: (val: string) => dayjs(val).format("YYYY-MM-DD"),
    },
    {
      title: bi("พนักงาน", "Employee"),
      key: "employee",
      width: 220,
      render: (_, r) => (
        <Space size={6}>
          {r.employee.employeeCode && <CodeTag>{r.employee.employeeCode}</CodeTag>}
          <Button
            type="link"
            size="small"
            className="!px-0"
            onClick={() => {
              setSelectedUserId(r.userId);
              setActiveTab("individual");
            }}
          >
            {r.employee.name}
          </Button>
        </Space>
      ),
    },
    {
      title: bi("เข้างาน", "Check-in"),
      key: "checkIn",
      width: 225,
      render: (_, r) =>
        r.checkInAt ? (
          <Space size={6}>
            {r.checkInEvidence && (
              <Tooltip title={bi("คลิกดูรูปหลักฐาน", "Click to view photo")}>
                <img
                  src={api.attendance.getEvidenceContentUrl(
                    r.checkInEvidence.storageObjectId
                  )}
                  alt="Check-in"
                  onClick={() => setSelectedRecord(r)}
                  className="h-7 w-7 cursor-pointer rounded border border-slate-200 object-cover dark:border-slate-700"
                />
              </Tooltip>
            )}
            <span>{dayjs(r.checkInAt).format("HH:mm")}</span>
            {r.checkInSite && (
              <Tag color="blue" icon={<EnvironmentOutlined />}>
                {lang === "th" ? r.checkInSite.nameTh : r.checkInSite.nameEn}
              </Tag>
            )}
          </Space>
        ) : (
          "-"
        ),
    },
    {
      title: bi("ออกงาน", "Check-out"),
      key: "checkOut",
      width: 225,
      render: (_, r) =>
        r.checkOutAt ? (
          <Space size={6}>
            {r.checkOutEvidence && (
              <Tooltip title={bi("คลิกดูรูปหลักฐาน", "Click to view photo")}>
                <img
                  src={api.attendance.getEvidenceContentUrl(
                    r.checkOutEvidence.storageObjectId
                  )}
                  alt="Check-out"
                  onClick={() => setSelectedRecord(r)}
                  className="h-7 w-7 cursor-pointer rounded border border-slate-200 object-cover dark:border-slate-700"
                />
              </Tooltip>
            )}
            <span>{dayjs(r.checkOutAt).format("HH:mm")}</span>
            {r.checkOutSite && (
              <Tag color="cyan" icon={<EnvironmentOutlined />}>
                {lang === "th" ? r.checkOutSite.nameTh : r.checkOutSite.nameEn}
              </Tag>
            )}
          </Space>
        ) : (
          "-"
        ),
    },
    {
      title: bi("มาสาย", "Late"),
      key: "late",
      width: 100,
      render: (_, r) => {
        const m = calculateAttendanceMetrics({
          workDate: r.workDate,
          checkInAt: r.checkInAt,
          checkOutAt: r.checkOutAt,
        });
        return m.lateMinutes > 0 ? (
          <Tag color="error">
            {m.lateMinutes} {bi("นาที", "m")}
          </Tag>
        ) : (
          <Tag color="default">0</Tag>
        );
      },
    },
    {
      title: bi("โอที (OT)", "OT"),
      key: "ot",
      width: 110,
      render: (_, r) => {
        const m = calculateAttendanceMetrics({
          workDate: r.workDate,
          checkInAt: r.checkInAt,
          checkOutAt: r.checkOutAt,
        });
        return m.otMinutes > 0 ? (
          <Tag color="purple">
            {minutesToHoursDecimal(m.otMinutes)} {bi("ชม.", "h")}
          </Tag>
        ) : (
          <span className="text-slate-400">-</span>
        );
      },
    },
    {
      title: t("common.status"),
      dataIndex: "status",
      width: 135,
      render: (status: string, r) => (
        <Space size={4}>
          <Tag color={status === "COMPLETED" ? "success" : "processing"}>
            {status === "COMPLETED"
              ? bi("ครบถ้วน", "Completed")
              : bi("เข้างานแล้ว", "Checked in")}
          </Tag>
          {(r.checkInEvidence?.isSuspicious ||
            r.checkOutEvidence?.isSuspicious) && (
            <Tag color="warning" icon={<WarningOutlined />}>
              GPS
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: t("common.actions"),
      key: "actions",
      fixed: "right",
      width: 115,
      render: (_, r) => (
        <Button
          size="small"
          icon={<EyeOutlined />}
          onClick={() => setSelectedRecord(r)}
        >
          {bi("ดูหลักฐาน", "Evidence")}
        </Button>
      ),
    },
  ];

  const individualColumns: ColumnsType<IndividualDayRow> = [
    {
      title: bi("วันที่", "Date"),
      dataIndex: "workDate",
      width: 135,
      render: (val: string, row) => (
        <Space size={6}>
          <span className="font-mono">{val}</span>
          <Tag
            color={
              row.dayType === "SUNDAY"
                ? "default"
                : row.dayType === "SATURDAY"
                  ? "gold"
                  : "blue"
            }
          >
            {getDowLabel(val, lang)}
          </Tag>
        </Space>
      ),
    },
    {
      title: bi("เข้างาน", "Check-in"),
      key: "in",
      width: 215,
      render: (_, row) =>
        row.record?.checkInAt ? (
          <Space size={6}>
            {row.record.checkInEvidence && (
              <img
                src={api.attendance.getEvidenceContentUrl(
                  row.record.checkInEvidence.storageObjectId
                )}
                alt="In"
                onClick={() => setSelectedRecord(row.record)}
                className="h-7 w-7 cursor-pointer rounded border border-slate-200 object-cover dark:border-slate-700"
              />
            )}
            <span>{dayjs(row.record.checkInAt).format("HH:mm")}</span>
            {row.record.checkInSite && (
              <Tag color="blue">
                {lang === "th"
                  ? row.record.checkInSite.nameTh
                  : row.record.checkInSite.nameEn}
              </Tag>
            )}
          </Space>
        ) : (
          <span className="text-slate-400">-</span>
        ),
    },
    {
      title: bi("ออกงาน", "Check-out"),
      key: "out",
      width: 215,
      render: (_, row) =>
        row.record?.checkOutAt ? (
          <Space size={6}>
            {row.record.checkOutEvidence && (
              <img
                src={api.attendance.getEvidenceContentUrl(
                  row.record.checkOutEvidence.storageObjectId
                )}
                alt="Out"
                onClick={() => setSelectedRecord(row.record)}
                className="h-7 w-7 cursor-pointer rounded border border-slate-200 object-cover dark:border-slate-700"
              />
            )}
            <span>{dayjs(row.record.checkOutAt).format("HH:mm")}</span>
            {row.record.checkOutSite && (
              <Tag color="cyan">
                {lang === "th"
                  ? row.record.checkOutSite.nameTh
                  : row.record.checkOutSite.nameEn}
              </Tag>
            )}
          </Space>
        ) : (
          <span className="text-slate-400">-</span>
        ),
    },
    {
      title: bi("สาย (นาที)", "Late (m)"),
      dataIndex: "lateMinutes",
      width: 100,
      render: (val: number) =>
        val > 0 ? <Tag color="error">{val}</Tag> : <span className="text-slate-400">0</span>,
    },
    {
      title: bi("ปกติ (ชม.)", "Reg (h)"),
      dataIndex: "regularMinutes",
      width: 100,
      render: (val: number) =>
        val > 0 ? minutesToHoursDecimal(val) : <span className="text-slate-400">-</span>,
    },
    {
      title: bi("OT (ชม.)", "OT (h)"),
      dataIndex: "otMinutes",
      width: 100,
      render: (val: number) =>
        val > 0 ? (
          <Tag color="purple">{minutesToHoursDecimal(val)}</Tag>
        ) : (
          <span className="text-slate-400">-</span>
        ),
    },
    {
      title: t("common.status"),
      key: "status",
      width: 185,
      render: (_, row) => {
        const leaveTag = row.approvedLeave ? (
          <Tag color={row.approvedLeave.colorTag}>
            {lang === "th"
              ? row.approvedLeave.leaveTypeNameTh
              : row.approvedLeave.leaveTypeNameEn}
            {row.approvedLeave.durationType === "HALF_DAY"
              ? bi(" (ครึ่งวัน)", " (Half)")
              : row.approvedLeave.durationType === "HOURLY"
                ? bi(" (ชม.)", " (Hr)")
                : ""}
          </Tag>
        ) : null;

        if (row.record) {
          return (
            <Space size={4}>
              <Tag color={row.record.status === "COMPLETED" ? "success" : "processing"}>
                {row.record.status === "COMPLETED"
                  ? bi("ครบถ้วน", "Completed")
                  : bi("ยังไม่ออกงาน", "Checked in")}
              </Tag>
              {leaveTag}
            </Space>
          );
        }
        if (leaveTag) return leaveTag;
        if (row.dayType === "SUNDAY") {
          return <Tag>{bi("วันหยุดอาทิตย์", "Sunday Off")}</Tag>;
        }
        if (row.workDate > dayjs().format("YYYY-MM-DD")) {
          return <span className="text-xs text-slate-400">-</span>;
        }
        return <Tag color="default">{bi("ไม่มีบันทึก", "No record")}</Tag>;
      },
    },
    {
      title: t("common.actions"),
      key: "actions",
      fixed: "right",
      width: 105,
      render: (_, row) =>
        row.record ? (
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => setSelectedRecord(row.record)}
          >
            {bi("หลักฐาน", "Photo")}
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <PageHeader
        title={t("att.admin.title")}
        subtitle={bi(
          "รอบตัด HR ทุกวันที่ 25 (26 เดือนก่อน – 25 เดือนที่เลือก) • จ.-ศ. 08:30-17:30 (OT 18:00) | เสาร์ 08:30-12:00 (พัก 12:00-13:30, OT 13:30)",
          "HR payroll cutoff on 25th (26th prev – 25th) • Mon-Fri 08:30-17:30 (OT 18:00) | Sat 08:30-12:00 (Lunch 12:00-13:30, OT 13:30)"
        )}
        extra={
          <Space wrap>
            {activeTab === "all" ? (
              <Button
                type="primary"
                icon={<DownloadOutlined />}
                loading={exporting}
                onClick={() => void handleExportAllExcel()}
              >
                {bi("Export Excel (HR 2 ชีต)", "Export Excel (HR)")}
              </Button>
            ) : activeTab === "individual" ? (
              <>
                <Button
                  type="primary"
                  icon={<DownloadOutlined />}
                  disabled={!selectedAccount}
                  onClick={handleExportIndividualExcel}
                >
                  {bi("Export Excel รายบุคคล", "Export Individual")}
                </Button>
                <Button
                  icon={<PrinterOutlined />}
                  onClick={() => window.print()}
                >
                  {bi("พิมพ์ / PDF", "Print / PDF")}
                </Button>
              </>
            ) : null}
            <Button
              icon={<MobileOutlined />}
              onClick={() => navigate("/m/attendance")}
            >
              {t("nav.attendanceMobile")}
            </Button>
            <Button icon={<ReloadOutlined />} onClick={() => void refetch()}>
              {t("common.refresh")}
            </Button>
          </Space>
        }
      />

      <Tabs
        activeKey={activeTab}
        onChange={(k) => {
          const next = k as "all" | "individual" | "corrections" | "ot-review";
          setActiveTab(next);
          if (next === "all") {
            setSearchParams({});
          } else {
            setSearchParams({ tab: next });
          }
        }}
        className="!mb-0"
        items={[
          ...(canManageAttendance
            ? [
                {
                  key: "all",
                  label: bi("รายการลงเวลาทั้งหมด", "All Records"),
                },
                {
                  key: "individual",
                  label: (
                    <span>
                      <UserOutlined className="mr-1.5" />
                      {bi("รายงานรายบุคคล (รอบ 26–25)", "Individual Report (26–25)")}
                    </span>
                  ),
                },
                {
                  key: "ot-review",
                  label: (
                    <span>
                      <ClockCircleOutlined className="mr-1.5" />
                      {bi("ตรวจสอบ OT (1.5x / 3.0x)", "OT Review")}
                    </span>
                  ),
                },
              ]
            : []),
          ...(canApproveCorrections
            ? [
                {
                  key: "corrections",
                  label: (
                    <span className="inline-flex items-center gap-1.5">
                      <EditOutlined />
                      {bi("คำขอแก้ไขเวลา", "Correction Requests")}
                      {pendingCorrectionsCount > 0 && (
                        <Badge count={pendingCorrectionsCount} size="small" />
                      )}
                    </span>
                  ),
                },
              ]
            : []),
        ]}
      />

      {activeTab === "ot-review" ? (
        <AttendanceOtReviewTab />
      ) : activeTab === "corrections" && canApproveCorrections ? (
        <AttendanceCorrectionsTab />
      ) : activeTab === "all" ? (
        <DataTableCard<AttendanceRecordItem>
          rowKey="id"
          loading={isLoading}
          columns={allColumns}
          dataSource={data?.data ?? []}
          pagination={{
            current: page,
            pageSize,
            total: data?.meta.total ?? 0,
            onChange: (p, ps) => {
              setPage(p);
              setPageSize(ps);
            },
          }}
          toolbar={
            <div className="flex flex-wrap items-center gap-2">
              <Input.Search
                allowClear
                placeholder={bi("ค้นหาชื่อหรือ username...", "Search employee...")}
                style={{ width: 200 }}
                onSearch={(val) => {
                  setSearch(val);
                  setPage(1);
                }}
                onChange={(e) => {
                  if (!e.target.value) {
                    setSearch("");
                    setPage(1);
                  }
                }}
              />
              <Select
                allowClear
                placeholder={bi("ทุกสาขา", "All sites")}
                style={{ width: 165 }}
                value={siteId}
                onChange={(val) => {
                  setSiteId(val);
                  setPage(1);
                }}
                options={(sites ?? []).map((s) => ({
                  value: s.id,
                  label: lang === "th" ? s.nameTh : s.nameEn,
                }))}
              />
              <DatePicker
                picker="month"
                placeholder={bi("รอบเดือน HR (ตัด 25)", "HR Payroll Month")}
                onChange={(m) => {
                  if (m) {
                    const c = getPayrollCycleRange(m.format("YYYY-MM"));
                    setDateRange([c.from, c.to]);
                  } else {
                    setDateRange(null);
                  }
                  setPage(1);
                }}
              />
              <RangePicker
                value={
                  dateRange
                    ? [dayjs(dateRange[0]), dayjs(dateRange[1])]
                    : null
                }
                onChange={(dates) => {
                  if (dates && dates[0] && dates[1]) {
                    setDateRange([
                      dates[0].format("YYYY-MM-DD"),
                      dates[1].format("YYYY-MM-DD"),
                    ]);
                  } else {
                    setDateRange(null);
                  }
                  setPage(1);
                }}
              />
            </div>
          }
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          {/* Summary Strip for Selected Employee (26 -> 25 Cycle) */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <Card size="small">
              <Text type="secondary" className="text-xs">
                {bi("วันมาทำงาน", "Worked Days")}
              </Text>
              <div className="text-lg font-bold">
                {individualTotals.workDays} {bi("วัน", "d")}
              </div>
            </Card>
            <Card size="small">
              <Text type="secondary" className="text-xs">
                {bi("มาสายรวม", "Total Late")}
              </Text>
              <div className="text-lg font-bold text-red-500">
                {individualTotals.lateMinutes} {bi("นาที", "m")}{" "}
                <span className="text-xs font-normal text-slate-500">
                  ({individualTotals.lateCount} {bi("ครั้ง", "x")})
                </span>
              </div>
            </Card>
            <Card size="small">
              <Text type="secondary" className="text-xs">
                {bi("ชั่วโมงปกติรวม", "Regular Hours")}
              </Text>
              <div className="text-lg font-bold">
                {individualTotals.regularHours} {bi("ชม.", "h")}
              </div>
            </Card>
            <Card size="small">
              <Text type="secondary" className="text-xs">
                {bi("โอทีรวม (OT)", "Total OT")}
              </Text>
              <div className="text-lg font-bold text-purple-600">
                {individualTotals.otHours} {bi("ชม.", "h")}
              </div>
            </Card>
            <Card size="small">
              <Text type="secondary" className="text-xs">
                {bi("ไม่มีบันทึก (จ.-ส.)", "Missing (Mon-Sat)")}
              </Text>
              <div className="text-lg font-bold">
                {individualTotals.missingWorkdays} {bi("วัน", "d")}
              </div>
            </Card>
          </div>

          <DataTableCard<IndividualDayRow>
            rowKey="workDate"
            loading={individualLoading}
            columns={individualColumns}
            dataSource={individualRows}
            pagination={false}
            toolbar={
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  showSearch
                  optionFilterProp="label"
                  placeholder={bi("เลือกพนักงาน...", "Select employee...")}
                  style={{ width: 260 }}
                  value={effectiveUserId}
                  onChange={(val) => setSelectedUserId(val)}
                  options={employeeOptions}
                />
                <DatePicker
                  picker="month"
                  allowClear={false}
                  value={dayjs(`${payrollMonth}-01`)}
                  onChange={(m) => {
                    if (m) setPayrollMonth(m.format("YYYY-MM"));
                  }}
                />
                <Tag color="blue">
                  {bi("รอบวันที่", "Cycle")}: {payrollCycle.from} –{" "}
                  {payrollCycle.to} ({individualRows.length} {bi("วัน", "days")})
                </Tag>
              </div>
            }
          />
        </div>
      )}

      <Modal
        open={Boolean(selectedRecord)}
        onCancel={() => setSelectedRecord(null)}
        footer={null}
        width={760}
        title={
          selectedRecord
            ? `${selectedRecord.employee.name} — ${selectedRecord.workDate}`
            : ""
        }
      >
        {selectedRecord && (
          <div className="grid grid-cols-1 gap-4 pt-2 md:grid-cols-2">
            {(
              [
                {
                  label: bi("หลักฐานเข้างาน (Check-in)", "Check-in Evidence"),
                  ev: selectedRecord.checkInEvidence,
                },
                {
                  label: bi("หลักฐานออกงาน (Check-out)", "Check-out Evidence"),
                  ev: selectedRecord.checkOutEvidence,
                },
              ] as const
            ).map(({ label, ev }) => (
              <div
                key={label}
                className="space-y-2 rounded-xl border p-3"
                style={{
                  borderColor: token.colorBorderSecondary,
                  backgroundColor: token.colorBgContainer,
                }}
              >
                <div className="font-semibold">{label}</div>
                {!ev ? (
                  <Text type="secondary" className="text-xs">
                    {bi("ยังไม่มีข้อมูล", "Not recorded yet")}
                  </Text>
                ) : (
                  <>
                    <div
                      className="overflow-hidden rounded-lg"
                      style={{ backgroundColor: token.colorFillAlter }}
                    >
                      <img
                        src={api.attendance.getEvidenceContentUrl(
                          ev.storageObjectId
                        )}
                        alt={label}
                        className="h-56 w-full object-contain"
                      />
                    </div>
                    <Descriptions size="small" column={1} bordered>
                      <Descriptions.Item label={bi("เวลาเซิร์ฟเวอร์", "Server Time")}>
                        {dayjs(ev.serverTimestamp).format("YYYY-MM-DD HH:mm:ss")}
                      </Descriptions.Item>
                      <Descriptions.Item label={bi("สาขา", "Detected Site")}>
                        {lang === "th"
                          ? ev.detectedSite.nameTh
                          : ev.detectedSite.nameEn}
                      </Descriptions.Item>
                      <Descriptions.Item label="GPS">
                        {ev.latitude.toFixed(6)}, {ev.longitude.toFixed(6)} (±
                        {Math.round(ev.accuracyMeters)}m)
                      </Descriptions.Item>
                      <Descriptions.Item label={bi("ระยะจากจุดศูนย์กลาง", "Distance")}>
                        {ev.distanceMeters}m ({ev.matchedGeofenceName})
                      </Descriptions.Item>
                      <Descriptions.Item label={bi("ไฟล์ WebP", "WebP Info")}>
                        {ev.width}×{ev.height} • {(ev.byteSize / 1024).toFixed(1)} KB
                      </Descriptions.Item>
                    </Descriptions>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
