import {
  ExclamationCircleOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import type {
  ErrorAnalyticsBreakdownRow,
  ResponsiblePartyType,
} from "@employee-platform/shared";
import {
  Alert,
  Card,
  DatePicker,
  Empty,
  Select,
  Spin,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useState } from "react";
import { CodeTag } from "../components/CodeTag";
import { PageHeader } from "../components/PageHeader";
import {
  RESPONSIBLE_PARTY_META,
  formatMoney,
  getResponsiblePartyOptions,
} from "../features/error-reporting/constants";
import {
  useErrorAnalyticsQuery,
  useErrorDocumentTypesQuery,
} from "../features/error-reporting/useErrorReporting";
import {
  useDepartmentsQuery,
  useMembersQuery,
  usePositionsQuery,
} from "../features/organization/useOrganization";
import { useT } from "../i18n";
import { useUiStore } from "../stores/ui.store";

const { RangePicker } = DatePicker;

export function ErrorAnalyticsPage() {
  const tableDensity = useUiStore((s) => s.tableDensity);
  const { lang, t, bi } = useT();
  const responsiblePartyOptions = getResponsiblePartyOptions(lang);
  const [year, setYear] = useState<number | undefined>();
  const [dateRange, setDateRange] = useState<[string, string] | null>(null);
  const [departmentId, setDepartmentId] = useState<string | undefined>();
  const [employeeId, setEmployeeId] = useState<string | undefined>();
  const [positionId, setPositionId] = useState<string | undefined>();
  const [documentTypeId, setDocumentTypeId] = useState<string | undefined>();
  const [responsiblePartyType, setResponsiblePartyType] = useState<
    ResponsiblePartyType | undefined
  >();

  const { data: docTypes = [] } = useErrorDocumentTypesQuery();
  const { data: deptRes } = useDepartmentsQuery({ page: 1, pageSize: 100 });
  const { data: posRes } = usePositionsQuery({ page: 1, pageSize: 100 });
  const { data: memberRes } = useMembersQuery({ page: 1, pageSize: 100 });

  const analyticsQuery = useErrorAnalyticsQuery({
    year,
    from: dateRange?.[0],
    to: dateRange?.[1],
    departmentId,
    employeeId,
    positionId,
    documentTypeId,
    responsiblePartyType,
  });

  const data = analyticsQuery.data;
  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 6 }, (_, i) => ({
    value: currentYear - i,
    label: String(currentYear - i),
  }));

  const breakdownColumns = (
    entityLabel: string,
    isPartyTab = false
  ): ColumnsType<ErrorAnalyticsBreakdownRow> => [
    {
      title: entityLabel,
      dataIndex: "label",
      render: (val: string, row) => {
        if (isPartyTab && row.key in RESPONSIBLE_PARTY_META) {
          const meta =
            RESPONSIBLE_PARTY_META[row.key as ResponsiblePartyType];
          return <Tag color={meta.color}>{bi(meta.labelTh, meta.labelEn)}</Tag>;
        }
        return (
          <div className="flex items-center gap-2">
            {row.code && <CodeTag>{row.code}</CodeTag>}
            <span>{val}</span>
          </div>
        );
      },
    },
    {
      title: t("err.analytics.totalReports"),
      dataIndex: "errorReportCount",
      align: "right",
      width: 150,
    },
    {
      title: t("err.analytics.affectedJobs"),
      dataIndex: "affectedJobCount",
      align: "right",
      width: 185,
    },
    {
      title: bi("ค่าใช้จ่ายรวมแยกสกุลเงิน", "Total Cost by Currency"),
      key: "costs",
      render: (_, row) => {
        if (row.costsByCurrency.length === 0) {
          return <Typography.Text type="secondary">—</Typography.Text>;
        }
        return (
          <div className="flex flex-wrap gap-1.5">
            {row.costsByCurrency.map((c) => (
              <Tag key={c.currency} className="font-mono">
                {formatMoney(c.totalAmount, c.currency)}
                {c.unknownCostCount > 0 ? ` (+${c.unknownCostCount} TBD)` : ""}
              </Tag>
            ))}
          </div>
        );
      },
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <PageHeader
        title={t("err.analytics.title")}
        subtitle={t("err.analytics.subtitle")}
      />

      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            allowClear
            className="w-24"
            placeholder={bi("ปี", "Year")}
            value={year}
            options={yearOptions}
            onChange={setYear}
          />
          <RangePicker
            format="YYYY-MM-DD"
            onChange={(dates) => {
              if (dates?.[0] && dates?.[1]) {
                setDateRange([
                  dates[0].format("YYYY-MM-DD"),
                  dates[1].format("YYYY-MM-DD"),
                ]);
              } else {
                setDateRange(null);
              }
            }}
          />
          <Select
            allowClear
            className="w-40"
            placeholder={bi("ทีม / แผนก", "Team / Dept")}
            value={departmentId}
            options={(deptRes?.data ?? []).map((d) => ({
              value: d.id,
              label: `${d.code} · ${d.name}`,
            }))}
            onChange={setDepartmentId}
          />
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            className="w-44"
            placeholder={bi("พนักงาน", "Employee")}
            value={employeeId}
            options={(memberRes?.data ?? []).map((m) => ({
              value: m.id,
              label: `${m.employeeCode} · ${m.firstName}`,
            }))}
            onChange={setEmployeeId}
          />
          <Select
            allowClear
            className="w-40"
            placeholder={bi("ตำแหน่ง", "Position")}
            value={positionId}
            options={(posRes?.data ?? []).map((p) => ({
              value: p.id,
              label: `${p.code} · ${p.name}`,
            }))}
            onChange={setPositionId}
          />
          <Select
            allowClear
            className="w-36"
            placeholder={t("err.reports.docType")}
            value={documentTypeId}
            options={docTypes.map((d) => ({
              value: d.id,
              label: `${d.code} · ${d.name}`,
            }))}
            onChange={setDocumentTypeId}
          />
          <Select
            allowClear
            className="w-48"
            placeholder={t("err.reports.responsibleParty")}
            value={responsiblePartyType}
            options={responsiblePartyOptions}
            onChange={setResponsiblePartyType}
          />
        </div>
      </Card>

      {analyticsQuery.isLoading ? (
        <div className="flex justify-center py-12">
          <Spin size="large" />
        </div>
      ) : !data ? (
        <Empty description={t("common.noData")} />
      ) : (
        <>
          {data.denominatorStatus !== "COMPLETE" && (
            <Alert
              type="warning"
              showIcon
              icon={<ExclamationCircleOutlined />}
              message={
                data.denominatorStatus === "MISSING_EXPORT_JOBS"
                  ? t("err.analytics.missingDenomTitle")
                  : t("err.analytics.partialDenomTitle")
              }
              description={
                data.denominatorStatus === "MISSING_EXPORT_JOBS"
                  ? bi(
                      `ไม่พบข้อมูลงานส่งออกที่สมบูรณ์ในช่วงที่เลือก (พบเฉพาะงานชั่วคราวจากไฟล์ Error ${data.placeholderJobCount} รายการ) กรุณานำเข้าหรือบันทึกงานส่งออกทั้งหมดเพื่อให้คำนวณ % ได้อย่างถูกต้อง`,
                      `No complete Export Job records exist for the selected filters (${data.placeholderJobCount} error-only placeholder job(s) found). Import or record complete Export Jobs to calculate an accurate Error Rate (%).`
                    )
                  : bi(
                      `พบงานชั่วคราวจากไฟล์ Error ${data.placeholderJobCount} รายการ ปะปนกับงานส่งออกที่สมบูรณ์ ${data.totalExportJobCount} รายการ ระบบจึงงดแสดง % เพื่อป้องกันตัวเลขที่คลาดเคลื่อน`,
                      `${data.placeholderJobCount} error-only placeholder job(s) exist alongside ${data.totalExportJobCount} complete Export Job(s). Error Rate (%) is withheld to avoid misleading percentages.`
                    )
              }
            />
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <Statistic
                title={t("err.analytics.totalReports")}
                value={data.errorReportCount}
              />
            </Card>
            <Card>
              <Statistic
                title={t("err.analytics.affectedJobs")}
                value={data.affectedJobCount}
              />
            </Card>
            <Card>
              <Statistic
                title={t("err.analytics.totalJobs")}
                value={data.totalExportJobCount}
              />
            </Card>
            <Card>
              <Statistic
                title={t("err.analytics.errorRate")}
                value={
                  data.errorRatePercent !== null
                    ? `${data.errorRatePercent.toFixed(2)}%`
                    : "N/A"
                }
                valueStyle={{
                  color:
                    data.errorRatePercent === null
                      ? "#8c8c8c"
                      : data.errorRatePercent > 5
                        ? "#cf1322"
                        : "#1677ff",
                }}
              />
              <Typography.Text type="secondary" className="text-xs">
                {t("err.analytics.errorRateFormula")}
              </Typography.Text>
            </Card>
          </div>

          <Card title={t("err.analytics.costByCurrency")}>
            {data.costsByCurrency.length === 0 ? (
              <Typography.Text type="secondary">
                {t("err.analytics.noCosts")}
              </Typography.Text>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {data.costsByCurrency.map((c) => (
                  <Card key={c.currency} type="inner" title={c.currency}>
                    <div className="flex flex-col gap-1">
                      <Statistic
                        title={t("err.analytics.totalCost")}
                        value={formatMoney(c.totalAmount, c.currency)}
                      />
                      <Typography.Text type="secondary" className="text-xs">
                        {t("err.analytics.avgPerJob")}:{" "}
                        <Typography.Text strong className="text-xs">
                          {c.avgPerAffectedJob !== null
                            ? formatMoney(c.avgPerAffectedJob, c.currency)
                            : "—"}
                        </Typography.Text>
                      </Typography.Text>
                      <Typography.Text type="secondary" className="text-xs">
                        {t("err.analytics.knownItems")}: {c.knownCostCount}
                        {c.unknownCostCount > 0 && (
                          <Tag color="gold" className="ml-2">
                            {t("err.analytics.unknownBadge", {
                              count: c.unknownCostCount,
                            })}
                          </Tag>
                        )}
                      </Typography.Text>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <Tabs
              items={[
                {
                  key: "party",
                  label: t("err.analytics.tabParty"),
                  children: (
                    <div className="flex flex-col gap-2">
                      <Alert
                        type="info"
                        showIcon
                        icon={<InfoCircleOutlined />}
                        message={t("err.analytics.partyNote")}
                      />
                      <Table<ErrorAnalyticsBreakdownRow>
                        rowKey="key"
                        size={tableDensity}
                        pagination={false}
                        dataSource={data.byResponsibleParty}
                        columns={breakdownColumns(t("err.reports.responsibleParty"), true)}
                      />
                    </div>
                  ),
                },
                {
                  key: "department",
                  label: t("err.analytics.tabDept"),
                  children: (
                    <Table<ErrorAnalyticsBreakdownRow>
                      rowKey="key"
                      size={tableDensity}
                      pagination={false}
                      dataSource={data.byDepartment}
                      columns={breakdownColumns(bi("ทีม / แผนก", "Department"))}
                    />
                  ),
                },
                {
                  key: "employee",
                  label: t("err.analytics.tabEmp"),
                  children: (
                    <Table<ErrorAnalyticsBreakdownRow>
                      rowKey="key"
                      size={tableDensity}
                      pagination={false}
                      dataSource={data.byEmployee}
                      columns={breakdownColumns(bi("พนักงาน", "Employee"))}
                    />
                  ),
                },
                {
                  key: "position",
                  label: t("err.analytics.tabPos"),
                  children: (
                    <Table<ErrorAnalyticsBreakdownRow>
                      rowKey="key"
                      size={tableDensity}
                      pagination={false}
                      dataSource={data.byPosition}
                      columns={breakdownColumns(bi("ตำแหน่ง", "Position"))}
                    />
                  ),
                },
                {
                  key: "documentType",
                  label: t("err.analytics.tabDoc"),
                  children: (
                    <Table<ErrorAnalyticsBreakdownRow>
                      rowKey="key"
                      size={tableDensity}
                      pagination={false}
                      dataSource={data.byDocumentType}
                      columns={breakdownColumns(t("err.reports.docType"))}
                    />
                  ),
                },
              ]}
            />
          </Card>
        </>
      )}
    </div>
  );
}
