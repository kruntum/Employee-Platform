import {
  ClockCircleOutlined,
  DownloadOutlined,
  EnvironmentOutlined,
  PlusOutlined,
  ReloadOutlined,
  SettingOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { ApiClientError } from "@employee-platform/api-client";
import {
  PERMISSIONS,
  type FieldJobDto,
  type FieldJobTypeDto,
  type FieldRoutePreference,
} from "@employee-platform/shared";
import {
  App,
  Button,
  Card,
  Col,
  DatePicker,
  Drawer,
  Empty,
  Form,
  Image,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Segmented,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tag,
  Typography,
  theme,
} from "antd";
import dayjs from "dayjs";
import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { PageHeader } from "../components/PageHeader";
import { useHasPermission } from "../features/auth/useAuth";
import { FieldRouteMap } from "../features/field-tracker/FieldRouteMap";
import {
  useCreateFieldJobTypeMutation,
  useDeleteFieldJobTypeMutation,
  useFieldJobsQuery,
  useFieldJobTypesQuery,
  useUpdateFieldJobTypeMutation,
} from "../features/field-tracker/useFieldTracker";
import { useT } from "../i18n";
import { apiClient } from "../services/api";

const { Text } = Typography;

function formatDurationMinutes(startedAt: string, endedAt: string | null): string {
  const end = endedAt ? new Date(endedAt).getTime() : Date.now();
  const ms = Math.max(0, end - new Date(startedAt).getTime());
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `${h} ชม. ${m} นาที` : `${m} นาที`;
}

function buildReportRows(jobs: FieldJobDto[]) {
  return jobs.map((job) => {
    const checkpoints = job.checkIns.filter((c) => c.type === "CHECKPOINT");
    const detailText = checkpoints
      .map(
        (c, i) =>
          `${i + 1}. ${c.jobType?.name ?? "จุดแวะ"} (${dayjs(c.checkedAt).format("HH:mm")})${c.note ? ` - ${c.note}` : ""}`
      )
      .join(" | ");

    return {
      วันที่: job.workDate,
      รหัสพนักงาน: job.employee.employeeCode ?? "-",
      ชื่อพนักงาน: job.employee.name,
      แผนก: job.employee.departmentName ?? "-",
      สถานะ: job.status === "COMPLETED" ? (job.isForceEnded ? "ปิดย้อนหลัง" : "เสร็จสิ้น") : "กำลังปฏิบัติงาน",
      เวลาออก: dayjs(job.startedAt).format("HH:mm"),
      เวลากลับ: job.endedAt ? dayjs(job.endedAt).format("HH:mm") : "-",
      รวมเวลา: formatDurationMinutes(job.startedAt, job.endedAt),
      จำนวนจุดแวะ: checkpoints.length,
      รายละเอียดจุดแวะ: detailText || "-",
    };
  });
}

export function FieldTrackerAdminPage() {
  const { token } = theme.useToken();
  const { bi } = useT();
  const { message } = App.useApp();

  const canManage = useHasPermission(PERMISSIONS.FIELD_TRACKER_MANAGE);

  const [selectedDate, setSelectedDate] = useState(() => dayjs());
  const [selectedUserId, setSelectedUserId] = useState<string>("ALL");
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [routePref, setRoutePref] = useState<FieldRoutePreference>("fastest");

  // Photo preview modal
  const [previewPhoto, setPreviewPhoto] = useState<{ url: string; title: string } | null>(null);

  // Export modal
  const [exportOpen, setExportOpen] = useState(false);
  const [exportRange, setExportRange] = useState<[dayjs.Dayjs, dayjs.Dayjs]>([
    dayjs().startOf("month"),
    dayjs(),
  ]);
  const [exporting, setExporting] = useState(false);

  // Job Types management drawer
  const [typesDrawerOpen, setTypesDrawerOpen] = useState(false);
  const [editingType, setEditingType] = useState<FieldJobTypeDto | null>(null);
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [typeForm] = Form.useForm();

  const dateStr = selectedDate.format("YYYY-MM-DD");
  const {
    data: jobs = [],
    isLoading,
    refetch,
  } = useFieldJobsQuery({ date: dateStr });

  const { data: allJobTypes = [], isLoading: loadingTypes } =
    useFieldJobTypesQuery(true, typesDrawerOpen);

  const createTypeMutation = useCreateFieldJobTypeMutation();
  const updateTypeMutation = useUpdateFieldJobTypeMutation();
  const deleteTypeMutation = useDeleteFieldJobTypeMutation();

  // Derive selectable employees from loaded day's jobs
  const employeeOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const j of jobs) {
      map.set(
        j.employee.userId,
        j.employee.employeeCode
          ? `${j.employee.employeeCode} — ${j.employee.name}`
          : j.employee.name
      );
    }
    return [
      { value: "ALL", label: bi("พนักงานทุกคน (ALL)", "All Employees") },
      ...Array.from(map.entries()).map(([value, label]) => ({ value, label })),
    ];
  }, [bi, jobs]);

  const filteredJobs = useMemo(() => {
    if (selectedUserId === "ALL") return jobs;
    return jobs.filter((j) => j.userId === selectedUserId);
  }, [jobs, selectedUserId]);

  const jobsToShowOnMap = useMemo(() => {
    if (!selectedJobId) return filteredJobs;
    const found = filteredJobs.find((j) => j.id === selectedJobId);
    return found ? [found] : filteredJobs;
  }, [filteredJobs, selectedJobId]);

  const handleExport = async (formatType: "xlsx" | "csv") => {
    setExporting(true);
    try {
      const from = exportRange[0].format("YYYY-MM-DD");
      const to = exportRange[1].format("YYYY-MM-DD");
      const res = await apiClient.fieldTracker.listJobs({ from, to });
      const rows = buildReportRows(res.data);

      if (rows.length === 0) {
        message.info(bi("ไม่พบข้อมูลในช่วงวันที่ที่เลือก", "No records found in selected range"));
        return;
      }

      if (formatType === "xlsx") {
        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "FieldTracker");
        XLSX.writeFile(wb, `field-tracker_${from}_to_${to}.xlsx`);
      } else {
        const ws = XLSX.utils.json_to_sheet(rows);
        const csv = "\uFEFF" + XLSX.utils.sheet_to_csv(ws);
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `field-tracker_${from}_to_${to}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      }

      message.success(bi("ดาวน์โหลดรายงานสำเร็จ", "Report downloaded"));
      setExportOpen(false);
    } catch (err) {
      message.error(
        err instanceof ApiClientError ? err.message : bi("Export ไม่สำเร็จ", "Export failed")
      );
    } finally {
      setExporting(false);
    }
  };

  const openCreateType = () => {
    setEditingType(null);
    typeForm.resetFields();
    typeForm.setFieldsValue({ color: "#3B82F6", sortOrder: allJobTypes.length + 1 });
    setTypeModalOpen(true);
  };

  const openEditType = (jt: FieldJobTypeDto) => {
    setEditingType(jt);
    typeForm.setFieldsValue({
      name: jt.name,
      color: jt.color,
      sortOrder: jt.sortOrder,
      isActive: jt.isActive,
    });
    setTypeModalOpen(true);
  };

  const handleSaveJobType = async () => {
    try {
      const values = await typeForm.validateFields();
      if (editingType) {
        await updateTypeMutation.mutateAsync({
          id: editingType.id,
          body: values,
        });
        message.success(bi("แก้ไขประเภทงานเรียบร้อย", "Job type updated"));
      } else {
        await createTypeMutation.mutateAsync(values);
        message.success(bi("เพิ่มประเภทงานเรียบร้อย", "Job type created"));
      }
      setTypeModalOpen(false);
    } catch (err) {
      if (err instanceof ApiClientError) {
        message.error(err.message);
      }
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={bi("ติดตามงานออกนอกพื้นที่ (Field Tracker)", "Field Tracker & Route Map")}
        subtitle={bi(
          "ตรวจสอบเส้นทางการออกปฏิบัติงานนอกสถานที่ รูปภาพหลักฐาน และส่งออกรายงาน",
          "Review off-site field routes, photo evidence, and export reports"
        )}
        extra={
          <Space wrap>
            <Button icon={<ReloadOutlined />} onClick={() => void refetch()}>
              {bi("รีเฟรช", "Refresh")}
            </Button>
            <Button
              icon={<DownloadOutlined />}
              onClick={() => setExportOpen(true)}
            >
              {bi("ส่งออกรายงาน", "Export Report")}
            </Button>
            {canManage && (
              <Button
                type="primary"
                icon={<SettingOutlined />}
                onClick={() => setTypesDrawerOpen(true)}
              >
                {bi("จัดการประเภทงาน", "Manage Job Types")}
              </Button>
            )}
          </Space>
        }
      />

      {/* Filter Bar */}
      <Card size="small">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Space wrap>
            <DatePicker
              value={selectedDate}
              onChange={(d) => {
                if (d) {
                  setSelectedDate(d);
                  setSelectedJobId(null);
                  setSelectedUserId("ALL");
                }
              }}
              format="DD/MM/YYYY"
              allowClear={false}
            />
            <Select
              style={{ minWidth: 240 }}
              value={selectedUserId}
              onChange={(val) => {
                setSelectedUserId(val);
                setSelectedJobId(null);
              }}
              options={employeeOptions}
            />
            {selectedJobId && (
              <Button size="small" onClick={() => setSelectedJobId(null)}>
                {bi("แสดงทุกรอบบนแผนที่", "Show All on Map")}
              </Button>
            )}
          </Space>

          <Segmented
            value={routePref}
            onChange={(val) => setRoutePref(val as FieldRoutePreference)}
            options={[
              { value: "fastest", label: bi("เส้นทางเร็วสุด", "Fastest") },
              { value: "shortest", label: bi("เส้นทางสั้นสุด", "Shortest") },
            ]}
          />
        </div>
      </Card>

      {/* Main Content: Map + Job List */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={15} xl={16}>
          <Card
            size="small"
            title={
              <Space>
                <EnvironmentOutlined style={{ color: token.colorPrimary }} />
                <span>
                  {bi("แผนที่เส้นทาง", "Route Map")} ({jobsToShowOnMap.length}{" "}
                  {bi("รอบ", "jobs")})
                </span>
              </Space>
            }
          >
            {isLoading ? (
              <div className="flex h-[520px] items-center justify-center">
                <Spin size="large" />
              </div>
            ) : (
              <FieldRouteMap
                jobs={jobsToShowOnMap}
                preference={routePref}
                onImageClick={(url, title) => setPreviewPhoto({ url, title })}
                height={520}
              />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={9} xl={8}>
          <Card
            size="small"
            title={
              <span>
                {bi("รายการรอบงานประจำวัน", "Daily Field Jobs")} ({filteredJobs.length})
              </span>
            }
            styles={{ body: { maxHeight: 560, overflowY: "auto" } }}
          >
            {filteredJobs.length === 0 ? (
              <Empty
                description={bi(
                  "ไม่มีบันทึกการออกนอกพื้นที่ในวันนี้",
                  "No field work records for this date"
                )}
              />
            ) : (
              <div className="space-y-3">
                {filteredJobs.map((job) => {
                  const isSelected = selectedJobId === job.id;
                  const lowAccCount = job.checkIns.filter((c) => c.isLowAccuracy).length;
                  return (
                    <div
                      key={job.id}
                      onClick={() =>
                        setSelectedJobId(isSelected ? null : job.id)
                      }
                      className="cursor-pointer rounded-xl border p-3 transition-all"
                      style={{
                        borderColor: isSelected
                          ? token.colorPrimary
                          : token.colorBorderSecondary,
                        backgroundColor: isSelected
                          ? token.colorPrimaryBg
                          : token.colorBgContainer,
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold">
                            {job.employee.name}
                          </div>
                          <div
                            className="text-xs"
                            style={{ color: token.colorTextSecondary }}
                          >
                            {job.employee.employeeCode ?? "-"} •{" "}
                            {job.employee.departmentName ?? "-"}
                          </div>
                        </div>
                        <Tag
                          color={
                            job.status === "ONGOING"
                              ? "processing"
                              : job.isForceEnded
                                ? "orange"
                                : "success"
                          }
                        >
                          {job.status === "ONGOING"
                            ? bi("กำลังปฏิบัติงาน", "Ongoing")
                            : job.isForceEnded
                              ? bi("ปิดย้อนหลัง", "Force-ended")
                              : bi("เสร็จสิ้น", "Completed")}
                        </Tag>
                      </div>

                      <div
                        className="mt-2 flex flex-wrap items-center gap-2 text-xs"
                        style={{ color: token.colorTextSecondary }}
                      >
                        <span>
                          <ClockCircleOutlined className="mr-1" />
                          {dayjs(job.startedAt).format("HH:mm")} –{" "}
                          {job.endedAt ? dayjs(job.endedAt).format("HH:mm") : "..."}
                        </span>
                        <span>({formatDurationMinutes(job.startedAt, job.endedAt)})</span>
                        <span>• {job.checkIns.length} {bi("จุด", "pts")}</span>
                        {lowAccCount > 0 && (
                          <Tag color="warning" icon={<WarningOutlined />} className="!m-0">
                            GPS {bi("อ่อน", "low")} ({lowAccCount})
                          </Tag>
                        )}
                      </div>

                      {/* Checkpoint chips */}
                      <div className="mt-2 flex flex-wrap gap-1">
                        {job.checkIns.map((ci, idx) => {
                          const color =
                            ci.type === "START"
                              ? "#10B981"
                              : ci.type === "END"
                                ? "#EF4444"
                                : ci.jobType?.color ?? "#3B82F6";
                          const label =
                            ci.type === "START"
                              ? "START"
                              : ci.type === "END"
                                ? "END"
                                : ci.jobType?.name ?? "จุดแวะ";
                          return (
                            <Tag
                              key={ci.id}
                              color={color}
                              className="!m-0 !text-[11px]"
                            >
                              {idx + 1}. {label} ({dayjs(ci.checkedAt).format("HH:mm")})
                            </Tag>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </Col>
      </Row>

      {/* Photo Preview Modal */}
      <Modal
        open={Boolean(previewPhoto)}
        title={previewPhoto?.title}
        footer={null}
        onCancel={() => setPreviewPhoto(null)}
        width={640}
      >
        {previewPhoto && (
          <div className="flex justify-center">
            <Image
              src={previewPhoto.url}
              alt={previewPhoto.title}
              style={{ maxHeight: "70vh", objectFit: "contain", borderRadius: 8 }}
            />
          </div>
        )}
      </Modal>

      {/* Export Report Modal */}
      <Modal
        open={exportOpen}
        title={bi("ส่งออกรายงานการออกนอกพื้นที่", "Export Field Tracker Report")}
        onCancel={() => setExportOpen(false)}
        footer={
          <Space>
            <Button onClick={() => setExportOpen(false)}>
              {bi("ยกเลิก", "Cancel")}
            </Button>
            <Button
              loading={exporting}
              icon={<DownloadOutlined />}
              onClick={() => void handleExport("csv")}
            >
              CSV
            </Button>
            <Button
              type="primary"
              loading={exporting}
              icon={<DownloadOutlined />}
              onClick={() => void handleExport("xlsx")}
            >
              Excel (.xlsx)
            </Button>
          </Space>
        }
      >
        <div className="space-y-3 py-2">
          <Text type="secondary" className="text-xs">
            {bi(
              "เลือกช่วงวันที่ที่ต้องการส่งออกข้อมูลรอบงานและรายละเอียดจุดแวะทั้งหมด",
              "Select a date range to export all field jobs and checkpoint details."
            )}
          </Text>
          <DatePicker.RangePicker
            className="w-full"
            format="DD/MM/YYYY"
            value={exportRange}
            onChange={(vals) => {
              if (vals && vals[0] && vals[1]) {
                setExportRange([vals[0], vals[1]]);
              }
            }}
          />
        </div>
      </Modal>

      {/* Manage Job Types Drawer */}
      <Drawer
        open={typesDrawerOpen}
        title={bi("จัดการประเภทงานภาคสนาม", "Manage Field Job Types")}
        onClose={() => setTypesDrawerOpen(false)}
        width={560}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreateType}>
            {bi("เพิ่มประเภทงาน", "Add Type")}
          </Button>
        }
      >
        <Table
          rowKey="id"
          size="small"
          loading={loadingTypes}
          dataSource={allJobTypes}
          pagination={false}
          columns={[
            {
              title: bi("สี", "Color"),
              dataIndex: "color",
              width: 56,
              render: (color: string) => (
                <span
                  className="inline-block h-5 w-5 rounded-full border"
                  style={{ backgroundColor: color }}
                />
              ),
            },
            {
              title: bi("ชื่อประเภทงาน", "Name"),
              dataIndex: "name",
            },
            {
              title: bi("สถานะ", "Status"),
              dataIndex: "isActive",
              width: 96,
              render: (active: boolean) => (
                <Tag color={active ? "success" : "default"}>
                  {active ? bi("เปิดใช้งาน", "Active") : bi("ปิดใช้งาน", "Inactive")}
                </Tag>
              ),
            },
            {
              title: bi("จัดการ", "Actions"),
              width: 140,
              render: (_: unknown, record: FieldJobTypeDto) => (
                <Space size="small">
                  <Button size="small" onClick={() => openEditType(record)}>
                    {bi("แก้ไข", "Edit")}
                  </Button>
                  {record.isActive && (
                    <Popconfirm
                      title={bi("ปิดใช้งานประเภทงานนี้?", "Deactivate this job type?")}
                      onConfirm={() => void deleteTypeMutation.mutateAsync(record.id)}
                    >
                      <Button size="small" danger>
                        {bi("ปิด", "Disable")}
                      </Button>
                    </Popconfirm>
                  )}
                </Space>
              ),
            },
          ]}
        />
      </Drawer>

      {/* Create / Edit Job Type Modal */}
      <Modal
        open={typeModalOpen}
        title={
          editingType
            ? bi("แก้ไขประเภทงาน", "Edit Job Type")
            : bi("เพิ่มประเภทงานใหม่", "Create Job Type")
        }
        onCancel={() => setTypeModalOpen(false)}
        onOk={() => void handleSaveJobType()}
        confirmLoading={createTypeMutation.isPending || updateTypeMutation.isPending}
      >
        <Form form={typeForm} layout="vertical" className="pt-2">
          <Form.Item
            name="name"
            label={bi("ชื่อประเภทงาน", "Job Type Name")}
            rules={[{ required: true, message: bi("กรุณากรอกชื่อประเภทงาน", "Name is required") }]}
          >
            <Input maxLength={80} />
          </Form.Item>
          <Form.Item
            name="color"
            label={bi("สีป้าย (Hex)", "Badge Color (Hex)")}
            rules={[
              {
                required: true,
                pattern: /^#[0-9a-fA-F]{6}$/,
                message: bi("ระบุรหัสสีเช่น #3B82F6", "Enter hex color e.g. #3B82F6"),
              },
            ]}
          >
            <Input type="color" style={{ width: 80, height: 36, padding: 2 }} />
          </Form.Item>
          <Form.Item name="sortOrder" label={bi("ลำดับการแสดงผล", "Sort Order")}>
            <InputNumber min={0} max={9999} className="w-full" />
          </Form.Item>
          {editingType && (
            <Form.Item
              name="isActive"
              label={bi("เปิดใช้งาน", "Active")}
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </div>
  );
}
