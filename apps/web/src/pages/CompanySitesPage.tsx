import {
  AimOutlined,
  EditOutlined,
  EnvironmentOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import type {
  CompanySiteWithGeofences,
  SiteGeofenceItem,
} from "@employee-platform/shared";
import {
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Space,
  Switch,
  Tag,
  theme,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useState } from "react";
import { CodeTag } from "../components/CodeTag";
import { DataTableCard } from "../components/DataTableCard";
import { PageHeader } from "../components/PageHeader";
import { getCurrentGpsPosition } from "../features/attendance/media-utils";
import {
  useCompanySitesQuery,
  useCreateGeofenceMutation,
  useCreateSiteMutation,
  useUpdateGeofenceMutation,
  useUpdateSiteMutation,
} from "../features/attendance/useAttendance";
import { useT } from "../i18n";

interface GeofenceRow extends SiteGeofenceItem {
  siteCode: string;
  siteNameTh: string;
  siteNameEn: string;
  siteActive: boolean;
}

export function CompanySitesPage() {
  const { token } = theme.useToken();
  const { message } = App.useApp();
  const { t, bi, lang } = useT();
  const { data: sites, isLoading } = useCompanySitesQuery();
  const createSiteMutation = useCreateSiteMutation();
  const updateSiteMutation = useUpdateSiteMutation();
  const createGeoMutation = useCreateGeofenceMutation();
  const updateGeoMutation = useUpdateGeofenceMutation();

  const [siteModalOpen, setSiteModalOpen] = useState(false);
  const [siteForm] = Form.useForm();
  const [editingGeo, setEditingGeo] = useState<GeofenceRow | null>(null);
  const [creatingForSite, setCreatingForSite] =
    useState<CompanySiteWithGeofences | null>(null);
  const [geoForm] = Form.useForm();
  const [locating, setLocating] = useState(false);

  const rows: GeofenceRow[] = (sites ?? []).flatMap((s) =>
    s.geofences.map((g) => ({
      ...g,
      siteCode: s.code,
      siteNameTh: s.nameTh,
      siteNameEn: s.nameEn,
      siteActive: s.isActive,
    }))
  );

  const openEditGeo = (row: GeofenceRow) => {
    setEditingGeo(row);
    setCreatingForSite(null);
    geoForm.setFieldsValue({
      name: row.name,
      latitude: row.latitude,
      longitude: row.longitude,
      radiusMeters: row.radiusMeters,
      priority: row.priority,
      isActive: row.isActive,
    });
  };

  const openCreateGeo = (site: CompanySiteWithGeofences) => {
    setCreatingForSite(site);
    setEditingGeo(null);
    geoForm.setFieldsValue({
      name: `${site.nameEn} Zone`,
      latitude: site.geofences[0]?.latitude ?? 13.0827,
      longitude: site.geofences[0]?.longitude ?? 100.8831,
      radiusMeters: 150,
      priority: 10,
      isActive: true,
    });
  };

  const fillCurrentGps = async (targetForm = geoForm) => {
    setLocating(true);
    try {
      const gps = await getCurrentGpsPosition(12000);
      targetForm.setFieldsValue({
        latitude: Number(gps.latitude.toFixed(6)),
        longitude: Number(gps.longitude.toFixed(6)),
      });
      message.success(
        bi(
          `ดึงพิกัดปัจจุบันสำเร็จ (±${Math.round(gps.accuracyMeters)} ม.)`,
          `Current GPS loaded (±${Math.round(gps.accuracyMeters)}m)`
        )
      );
    } catch (err) {
      message.error(err instanceof Error ? err.message : "GPS unavailable");
    } finally {
      setLocating(false);
    }
  };

  const handleCreateSite = async () => {
    const v = await siteForm.validateFields();
    const created = await createSiteMutation.mutateAsync({
      code: String(v.code).trim().toUpperCase(),
      nameTh: v.nameTh,
      nameEn: v.nameEn,
      address: v.address || null,
      isActive: true,
    });
    if (
      typeof v.latitude === "number" &&
      typeof v.longitude === "number"
    ) {
      await createGeoMutation.mutateAsync({
        siteId: created.id,
        name: `${v.nameEn} Main Area`,
        latitude: v.latitude,
        longitude: v.longitude,
        radiusMeters: v.radiusMeters ?? 150,
        priority: 10,
        isActive: true,
      });
    }
    message.success(
      bi(`เพิ่มสาขา "${v.nameTh}" เรียบร้อยแล้ว`, `Created site "${v.nameEn}"`)
    );
    setSiteModalOpen(false);
    siteForm.resetFields();
  };

  const handleSaveGeo = async () => {
    const values = await geoForm.validateFields();
    if (editingGeo) {
      await updateGeoMutation.mutateAsync({
        id: editingGeo.id,
        body: values,
      });
      message.success(t("common.savedSuccess"));
      setEditingGeo(null);
    } else if (creatingForSite) {
      await createGeoMutation.mutateAsync({
        siteId: creatingForSite.id,
        ...values,
      });
      message.success(t("common.savedSuccess"));
      setCreatingForSite(null);
    }
  };

  const columns: ColumnsType<GeofenceRow> = [
    {
      title: bi("สาขา", "Site"),
      key: "site",
      width: 220,
      render: (_, r) => (
        <Space size={6}>
          <CodeTag>{r.siteCode}</CodeTag>
          <span className="font-medium">
            {lang === "th" ? r.siteNameTh : r.siteNameEn}
          </span>
        </Space>
      ),
    },
    {
      title: bi("ชื่อพื้นที่ (Geofence)", "Geofence Name"),
      dataIndex: "name",
      width: 190,
    },
    {
      title: bi("พิกัด (Lat, Lng)", "Coordinates"),
      key: "coords",
      width: 210,
      render: (_, r) => (
        <span className="font-mono text-xs">
          {r.latitude.toFixed(6)}, {r.longitude.toFixed(6)}
        </span>
      ),
    },
    {
      title: bi("รัศมี (เมตร)", "Radius (m)"),
      dataIndex: "radiusMeters",
      width: 110,
      render: (val: number) => <Tag color="blue">{val} m</Tag>,
    },
    {
      title: bi("ลำดับความสำคัญ", "Priority"),
      dataIndex: "priority",
      width: 110,
    },
    {
      title: t("common.status"),
      dataIndex: "isActive",
      width: 110,
      render: (active: boolean) => (
        <Tag color={active ? "success" : "default"}>
          {active ? t("common.active") : t("common.inactive")}
        </Tag>
      ),
    },
    {
      title: t("common.actions"),
      key: "actions",
      fixed: "right",
      width: 120,
      render: (_, r) => (
        <Button
          size="small"
          icon={<EditOutlined />}
          onClick={() => openEditGeo(r)}
        >
          {t("common.edit")}
        </Button>
      ),
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <PageHeader
        title={t("att.sites.title")}
        subtitle={t("att.sites.subtitle")}
        extra={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              siteForm.resetFields();
              siteForm.setFieldsValue({ radiusMeters: 150 });
              setSiteModalOpen(true);
            }}
          >
            {bi("เพิ่มสาขาใหม่", "Add Company Site")}
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {(sites ?? []).map((site) => (
          <div
            key={site.id}
            className="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs"
            style={{
              backgroundColor: token.colorBgContainer,
              borderColor: token.colorBorderSecondary,
              color: token.colorText,
            }}
          >
            <EnvironmentOutlined style={{ color: token.colorPrimary }} />
            <span className="font-semibold">
              {lang === "th" ? site.nameTh : site.nameEn}
            </span>
            <Switch
              size="small"
              checked={site.isActive}
              loading={updateSiteMutation.isPending}
              onChange={(checked) =>
                void updateSiteMutation.mutateAsync({
                  id: site.id,
                  body: { isActive: checked },
                })
              }
            />
            <Button
              size="small"
              type="link"
              icon={<PlusOutlined />}
              onClick={() => openCreateGeo(site)}
            >
              {bi("เพิ่มพื้นที่", "Add Zone")}
            </Button>
          </div>
        ))}
      </div>

      <DataTableCard<GeofenceRow>
        rowKey="id"
        loading={isLoading}
        columns={columns}
        dataSource={rows}
        pagination={false}
      />

      <Modal
        open={Boolean(editingGeo || creatingForSite)}
        onCancel={() => {
          setEditingGeo(null);
          setCreatingForSite(null);
        }}
        onOk={() => void handleSaveGeo()}
        confirmLoading={
          updateGeoMutation.isPending || createGeoMutation.isPending
        }
        title={
          editingGeo
            ? `${bi("แก้ไขพิกัด", "Edit Geofence")} — ${editingGeo.siteNameTh}`
            : `${bi("เพิ่มพื้นที่ลงเวลา", "Add Geofence")} — ${creatingForSite?.nameTh ?? ""}`
        }
      >
        <Form form={geoForm} layout="vertical" className="pt-2">
          <Form.Item
            name="name"
            label={bi("ชื่อพื้นที่", "Zone Name")}
            rules={[{ required: true }]}
          >
            <Input />
          </Form.Item>

          <div className="mb-3">
            <Button
              icon={<AimOutlined />}
              loading={locating}
              onClick={() => void fillCurrentGps()}
            >
              {bi(
                "ใช้พิกัด GPS ปัจจุบันของอุปกรณ์นี้",
                "Use Current Device GPS"
              )}
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="latitude"
              label="Latitude"
              rules={[{ required: true }]}
            >
              <InputNumber style={{ width: "100%" }} step={0.0001} />
            </Form.Item>
            <Form.Item
              name="longitude"
              label="Longitude"
              rules={[{ required: true }]}
            >
              <InputNumber style={{ width: "100%" }} step={0.0001} />
            </Form.Item>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="radiusMeters"
              label={bi("รัศมี (เมตร)", "Radius (meters)")}
              rules={[{ required: true }]}
            >
              <InputNumber min={15} max={5000} style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item
              name="priority"
              label={bi("ลำดับความสำคัญ (น้อย = ชนะ)", "Priority (lower wins)")}
              rules={[{ required: true }]}
            >
              <InputNumber min={1} max={1000} style={{ width: "100%" }} />
            </Form.Item>
          </div>

          <Form.Item
            name="isActive"
            label={t("common.active")}
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={siteModalOpen}
        onCancel={() => setSiteModalOpen(false)}
        onOk={() => void handleCreateSite()}
        confirmLoading={
          createSiteMutation.isPending || createGeoMutation.isPending
        }
        title={bi("เพิ่มสาขาบริษัทใหม่", "Add New Company Site")}
      >
        <Form form={siteForm} layout="vertical" className="pt-2">
          <Form.Item
            name="code"
            label={bi("รหัสสาขา (อังกฤษตัวใหญ่ เช่น BANGKOK)", "Site Code (e.g. BANGKOK)")}
            rules={[
              { required: true },
              {
                pattern: /^[A-Za-z0-9_]+$/,
                message: bi("ใช้เฉพาะ A-Z, 0-9 และ _", "Use A-Z, 0-9, _ only"),
              },
            ]}
          >
            <Input placeholder="BANGKOK" />
          </Form.Item>
          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="nameTh"
              label={bi("ชื่อสาขา (ไทย)", "Site Name (TH)")}
              rules={[{ required: true }]}
            >
              <Input placeholder="สาขากรุงเทพฯ" />
            </Form.Item>
            <Form.Item
              name="nameEn"
              label={bi("ชื่อสาขา (EN)", "Site Name (EN)")}
              rules={[{ required: true }]}
            >
              <Input placeholder="Bangkok" />
            </Form.Item>
          </div>
          <Form.Item name="address" label={bi("ที่อยู่ (ไม่บังคับ)", "Address (optional)")}>
            <Input />
          </Form.Item>

          <div className="mb-3">
            <Button
              icon={<AimOutlined />}
              loading={locating}
              onClick={() => void fillCurrentGps(siteForm)}
            >
              {bi(
                "ดึงพิกัด GPS ปัจจุบันของอุปกรณ์นี้",
                "Use Current Device GPS"
              )}
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Form.Item
              name="latitude"
              label="Latitude"
              rules={[{ required: true }]}
            >
              <InputNumber style={{ width: "100%" }} step={0.0001} placeholder="13.7563" />
            </Form.Item>
            <Form.Item
              name="longitude"
              label="Longitude"
              rules={[{ required: true }]}
            >
              <InputNumber style={{ width: "100%" }} step={0.0001} placeholder="100.5018" />
            </Form.Item>
            <Form.Item
              name="radiusMeters"
              label={bi("รัศมี (ม.)", "Radius (m)")}
              rules={[{ required: true }]}
            >
              <InputNumber min={15} max={5000} style={{ width: "100%" }} />
            </Form.Item>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
