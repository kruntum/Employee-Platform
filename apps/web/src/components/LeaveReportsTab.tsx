import {
  DownloadOutlined,
  FileExcelOutlined,
  PrinterOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import {
  getCurrentPayrollMonth,
  getPayrollCycleRange,
  minutesToHoursDecimal,
  type LeaveReportEmployeeRow,
} from "@employee-platform/shared";
import {
  Alert,
  App,
  Button,
  Card,
  DatePicker,
  Segmented,
  Select,
  Space,
  Tag,
  Typography,
  theme,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { useMemo, useState } from "react";
import { CodeTag } from "./CodeTag";
import { DataTableCard } from "./DataTableCard";
import {
  exportLeaveReportToExcel,
  exportPayrollMasterToExcel,
} from "../features/leave/leave-excel-export";
import { useLeaveReportSummaryQuery } from "../features/leave/useLeave";
import { useDepartmentsQuery } from "../features/organization/useOrganization";
import { useT } from "../i18n";
import { apiClient } from "../services/api";

const { RangePicker } = DatePicker;
const { Text } = Typography;

type PeriodMode = "payroll" | "year" | "custom";

interface LeaveReportsTabProps {
  onJumpToPending: () => void;
}

export function LeaveReportsTab({ onJumpToPending }: LeaveReportsTabProps) {
  const { token } = theme.useToken();
  const { message } = App.useApp();
  const { bi } = useT();

  const [mode, setMode] = useState<PeriodMode>("payroll");
  const [payrollMonth, setPayrollMonth] = useState<string>(() =>
    getCurrentPayrollMonth()
  );
  const [selectedYear, setSelectedYear] = useState<number>(() => dayjs().year());
  const [customRange, setCustomRange] = useState<[string, string]>(() => {
    const c = getPayrollCycleRange(getCurrentPayrollMonth());
    return [c.from, c.to];
  });
  const [departmentId, setDepartmentId] = useState<string | undefined>(
    undefined
  );
  const [exportingMaster, setExportingMaster] = useState(false);

  const period = useMemo(() => {
    if (mode === "payroll") {
      const c = getPayrollCycleRange(payrollMonth);
      return { from: c.from, to: c.to, year: Number(payrollMonth.slice(0, 4)) };
    }
    if (mode === "year") {
      return {
        from: `${selectedYear}-01-01`,
        to: `${selectedYear}-12-31`,
        year: selectedYear,
      };
    }
    return {
      from: customRange[0],
      to: customRange[1],
      year: Number(customRange[1].slice(0, 4)),
    };
  }, [mode, payrollMonth, selectedYear, customRange]);

  const { data: deptsRes } = useDepartmentsQuery({ page: 1, pageSize: 100 });
  const { data: summary, isLoading } = useLeaveReportSummaryQuery({
    from: period.from,
    to: period.to,
    year: period.year,
    departmentId,
  });

  const handleExportLeaveExcel = () => {
    if (!summary) return;
    exportLeaveReportToExcel(summary);
    message.success(
      bi(
        "ส่งออกรายงานวันลา Excel (3 ชีต) เรียบร้อยแล้ว",
        "Exported 3-sheet Leave Report Excel"
      )
    );
  };

  const handleExportPayrollMaster = async () => {
    setExportingMaster(true);
    try {
      const rows = (
        await apiClient.leave.getPayrollMaster({
          from: period.from,
          to: period.to,
          departmentId,
        })
      ).data;
      exportPayrollMasterToExcel({ rows, from: period.from, to: period.to });
      message.success(
        bi(
          "ส่งออก Payroll Master (เวลาทำงาน + วันลา) เรียบร้อยแล้ว",
          "Exported Combined Payroll Master Excel"
        )
      );
    } catch {
      message.error(
        bi("ไม่สามารถส่งออก Payroll Master ได้", "Failed to export Payroll Master")
      );
    } finally {
      setExportingMaster(false);
    }
  };

  const columns: ColumnsType<LeaveReportEmployeeRow> = [
    {
      title: bi("พนักงาน", "Employee"),
      key: "emp",
      width: 220,
      render: (_, r) => (
        <Space size={6}>
          {r.employeeCode && <CodeTag>{r.employeeCode}</CodeTag>}
          <span>{r.name}</span>
        </Space>
      ),
    },
    {
      title: bi("แผนก", "Department"),
      dataIndex: "departmentName",
      width: 150,
      render: (v: string | null) => v ?? "-",
    },
    { title: bi("ลาป่วย", "Sick"), dataIndex: "sickDays", width: 85 },
    { title: bi("ลากิจ", "Personal"), dataIndex: "personalDays", width: 85 },
    { title: bi("พักร้อน", "Annual"), dataIndex: "annualDays", width: 85 },
    {
      title: bi("รวม Paid (วัน)", "Paid (d)"),
      dataIndex: "paidLeaveDays",
      width: 115,
      render: (v: number) => (
        <Tag color={v > 0 ? "blue" : "default"}>{v}</Tag>
      ),
    },
    {
      title: bi("Unpaid / หักเงิน", "Unpaid (Deduct)"),
      key: "unpaid",
      width: 145,
      render: (_, r) =>
        r.unpaidLeaveDays > 0 ? (
          <Tag color="error">
            {r.unpaidLeaveDays} {bi("วัน", "d")} (
            {minutesToHoursDecimal(r.unpaidLeaveMinutes)} {bi("ชม.", "h")})
          </Tag>
        ) : (
          <span style={{ color: token.colorTextQuaternary }}>0</span>
        ),
    },
    {
      title: bi("รออนุมัติค้าง", "Pending"),
      key: "pending",
      width: 130,
      render: (_, r) =>
        r.pendingCount > 0 ? (
          <Tag color="warning" icon={<WarningOutlined />}>
            {r.pendingCount} {bi("ใบ", "req")} ({r.pendingDays} {bi("วัน", "d")})
          </Tag>
        ) : (
          <span style={{ color: token.colorTextQuaternary }}>-</span>
        ),
    },
  ];

  const kpis = summary?.kpis;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {/* Pending Pre-Close Payroll Warning Banner */}
      {kpis && kpis.pendingRequestsCount > 0 && (
        <Alert
          type="warning"
          showIcon
          title={bi(
            `มีใบลารออนุมัติค้างอยู่ ${kpis.pendingRequestsCount} ใบ (${kpis.pendingDaysCount} วัน) ในช่วง ${period.from} – ${period.to} — ยอดหลักด้านล่างนับเฉพาะใบลาที่อนุมัติแล้ว`,
            `${kpis.pendingRequestsCount} pending leave request(s) (${kpis.pendingDaysCount}d) in this period — official totals count APPROVED leaves only`
          )}
          action={
            <Button size="small" type="primary" onClick={onJumpToPending}>
              {bi("ไปอนุมัติใบลา", "Review Pending")}
            </Button>
          }
        />
      )}

      {/* 5 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Card size="small">
          <Text type="secondary" className="text-xs">
            {bi("วันลาอนุมัติรวม", "Approved Total")}
          </Text>
          <div className="text-lg font-bold">
            {kpis?.totalApprovedDays ?? 0} {bi("วัน", "d")}
          </div>
        </Card>
        <Card size="small">
          <Text type="secondary" className="text-xs">
            {bi("ลาได้ค่าจ้าง (Paid)", "Paid Leave")}
          </Text>
          <div className="text-lg font-bold" style={{ color: token.colorPrimary }}>
            {kpis?.paidLeaveDays ?? 0} {bi("วัน", "d")}
          </div>
        </Card>
        <Card size="small">
          <Text type="secondary" className="text-xs">
            {bi("ไม่รับค่าจ้าง (Unpaid)", "Unpaid (Deduct)")}
          </Text>
          <div className="text-lg font-bold" style={{ color: token.colorError }}>
            {kpis?.unpaidLeaveDays ?? 0} {bi("วัน", "d")}
          </div>
        </Card>
        <Card size="small">
          <Text type="secondary" className="text-xs">
            {bi("ใบลารออนุมัติค้าง", "Pending Requests")}
          </Text>
          <div className="text-lg font-bold" style={{ color: token.colorWarning }}>
            {kpis?.pendingRequestsCount ?? 0} {bi("ใบ", "req")}
          </div>
        </Card>
        <Card size="small">
          <Text type="secondary" className="text-xs">
            {bi("พนักงานที่มีการลา", "Employees w/ Leave")}
          </Text>
          <div className="text-lg font-bold">
            {kpis?.employeesWithLeave ?? 0} {bi("คน", "emp")}
          </div>
        </Card>
      </div>

      {/* Main Employee Leave Report Table */}
      <DataTableCard<LeaveReportEmployeeRow>
        rowKey="userId"
        loading={isLoading}
        columns={columns}
        dataSource={summary?.employees ?? []}
        pagination={false}
        toolbar={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Segmented
                value={mode}
                onChange={(v) => setMode(v as PeriodMode)}
                options={[
                  { value: "payroll", label: bi("รอบ HR 26–25", "HR 26–25") },
                  { value: "year", label: bi("ทั้งปี", "Full Year") },
                  { value: "custom", label: bi("กำหนดเอง", "Custom") },
                ]}
              />

              {mode === "payroll" && (
                <DatePicker
                  picker="month"
                  allowClear={false}
                  value={dayjs(`${payrollMonth}-01`)}
                  onChange={(m) => {
                    if (m) setPayrollMonth(m.format("YYYY-MM"));
                  }}
                />
              )}

              {mode === "year" && (
                <DatePicker
                  picker="year"
                  allowClear={false}
                  value={dayjs(`${selectedYear}-01-01`)}
                  onChange={(y) => {
                    if (y) setSelectedYear(y.year());
                  }}
                />
              )}

              {mode === "custom" && (
                <RangePicker
                  allowClear={false}
                  value={[dayjs(customRange[0]), dayjs(customRange[1])]}
                  onChange={(dates) => {
                    if (dates?.[0] && dates?.[1]) {
                      setCustomRange([
                        dates[0].format("YYYY-MM-DD"),
                        dates[1].format("YYYY-MM-DD"),
                      ]);
                    }
                  }}
                />
              )}

              <Select
                allowClear
                placeholder={bi("ทุกแผนก", "All departments")}
                style={{ width: 165 }}
                value={departmentId}
                onChange={(v) => setDepartmentId(v)}
                options={(deptsRes?.data ?? []).map((d) => ({
                  value: d.id,
                  label: d.name,
                }))}
              />

              <Tag color="blue">
                {period.from} – {period.to}
              </Tag>
            </div>

            <Space wrap>
              <Button
                icon={<DownloadOutlined />}
                disabled={!summary}
                onClick={handleExportLeaveExcel}
              >
                {bi("Export วันลา (3 ชีต)", "Export Leave (3 Sheets)")}
              </Button>
              <Button
                type="primary"
                icon={<FileExcelOutlined />}
                loading={exportingMaster}
                onClick={() => void handleExportPayrollMaster()}
              >
                {bi(
                  "Export Payroll Master (เวลา+ลา)",
                  "Export Payroll Master"
                )}
              </Button>
              <Button
                icon={<PrinterOutlined />}
                onClick={() => window.print()}
              >
                {bi("พิมพ์ / PDF", "Print")}
              </Button>
            </Space>
          </div>
        }
      />
    </div>
  );
}
