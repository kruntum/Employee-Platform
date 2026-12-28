import {
  ArrowLeftOutlined,
  BookOutlined,
  CheckCircleOutlined,
  PrinterOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { Alert, Button, Segmented, Tag, Typography, theme } from "antd";
import { useState, type CSSProperties } from "react";
import { useNavigate } from "react-router";
import { useT } from "../i18n";

const { Text } = Typography;

export type ManualSection = "all" | "staff" | "hr";

interface UserManualPageProps {
  defaultSection?: ManualSection;
  isMobile?: boolean;
}

function CalloutPin({ n, small }: { n: number; small?: boolean }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-red-500 font-bold text-white shadow-sm"
      style={{
        width: small ? 18 : 22,
        height: small ? 18 : 22,
        fontSize: small ? 10 : 12,
      }}
    >
      {n}
    </span>
  );
}

export function UserManualPage({
  defaultSection = "all",
  isMobile = false,
}: UserManualPageProps) {
  const { token } = theme.useToken();
  const { bi } = useT();
  const navigate = useNavigate();
  const [section, setSection] = useState<ManualSection>(defaultSection);

  const cardStyle: CSSProperties = {
    backgroundColor: token.colorBgContainer,
    borderColor: token.colorBorderSecondary,
  };
  const subCardStyle: CSSProperties = {
    backgroundColor: token.colorBgLayout,
    borderColor: token.colorBorderSecondary,
  };

  const showStaff = section === "all" || section === "staff";
  const showHr = section === "all" || section === "hr";

  return (
    <div
      className={
        isMobile
          ? "min-h-0 flex-1 overflow-y-auto p-3.5"
          : "mx-auto w-full max-w-5xl pb-8"
      }
    >
      <div className="space-y-5">
        {/* Sticky Action Toolbar (Hidden in Print) */}
        <div
          className="ep-no-print sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 shadow-sm backdrop-blur"
          style={cardStyle}
        >
          <div className="flex flex-wrap items-center gap-2">
            {isMobile && (
              <Button
                size="small"
                icon={<ArrowLeftOutlined />}
                onClick={() => navigate("/m/account")}
              >
                {bi("กลับ", "Back")}
              </Button>
            )}
            <Segmented<ManualSection>
              size="small"
              value={section}
              onChange={(val) => setSection(val)}
              options={[
                { label: bi("ทั้งหมด", "All"), value: "all" },
                { label: bi("พนักงาน (STAFF)", "Staff"), value: "staff" },
                { label: bi("ฝ่ายบุคคล (HR)", "HR / Manager"), value: "hr" },
              ]}
            />
          </div>
          {!isMobile && (
            <Button
              type="primary"
              size="small"
              icon={<PrinterOutlined />}
              onClick={() => window.print()}
            >
              {bi("พิมพ์ / บันทึกเป็น PDF", "Print / Save PDF")}
            </Button>
          )}
        </div>

        {/* Cover Header */}
        <header
          className="space-y-4 rounded-2xl border p-5 sm:p-6"
          style={cardStyle}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Tag color="blue" icon={<BookOutlined />}>
              {bi(
                "คู่มือการใช้งานอย่างเป็นทางการ (Official User Handbook)",
                "Official User Handbook"
              )}
            </Tag>
            <Text type="secondary" className="text-xs">
              {bi(
                "เวอร์ชัน 2.0 • Asia Thai Shipping Service",
                "Version 2.0 • Asia Thai Shipping Service"
              )}
            </Text>
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight sm:text-2xl">
              {bi(
                "คู่มือการใช้งานระบบลงเวลาและการลางาน (Employee Platform PWA)",
                "Employee Platform PWA — Attendance & Leave User Manual"
              )}
            </h1>
            <p
              className="mt-2 text-xs leading-relaxed sm:text-sm"
              style={{ color: token.colorTextSecondary }}
            >
              เอกสารฉบับนี้จัดทำขึ้นสำหรับ{" "}
              <strong style={{ color: token.colorText }}>
                พนักงานทุกคน (Role: STAFF)
              </strong>{" "}
              เพื่อใช้ลงเวลาเข้า-ออกงานและยื่นใบลาบนโทรศัพท์มือถือ และสำหรับ{" "}
              <strong style={{ color: token.colorText }}>
                ฝ่ายบุคคล / HR (Role: MANAGER)
              </strong>{" "}
              เพื่อตรวจสอบเวลาทำงาน อนุมัติใบลา จัดสรรโควตา ตัดรอบวันที่ 25
              และส่งออกไฟล์ Excel สำหรับทำเงินเดือน
            </p>
          </div>
          <div
            className={`grid grid-cols-1 gap-2.5 pt-1 text-xs ${isMobile ? "" : "sm:grid-cols-3"}`}
          >
            <div className="rounded-xl border p-3" style={subCardStyle}>
              <Text type="secondary" className="block text-xs">
                {bi("URL เข้าใช้งานระบบ", "App URL")}
              </Text>
              <div
                className="mt-1 break-all font-mono font-semibold"
                style={{ color: token.colorPrimary }}
              >
                https://hr.asiathaishippingservice.com
              </div>
            </div>
            <div className="rounded-xl border p-3" style={subCardStyle}>
              <Text type="secondary" className="block text-xs">
                {bi("สาขาที่รองรับอัตโนมัติ (3 สาขา)", "Supported Branches")}
              </Text>
              <div className="mt-1 font-semibold">
                หนองคาย • นครพนม • แหลมฉบัง
              </div>
            </div>
            <div className="rounded-xl border p-3" style={subCardStyle}>
              <Text type="secondary" className="block text-xs">
                {bi("รอบตัดเงินเดือน HR", "HR Payroll Cycle")}
              </Text>
              <div className="mt-1 font-semibold">
                วันที่ 26 เดือนก่อน – วันที่ 25 ของเดือน
              </div>
            </div>
          </div>
        </header>

        {/* ================================================================= */}
        {/* PART 1: STAFF MANUAL                                              */}
        {/* ================================================================= */}
        {showStaff && (
          <section className="space-y-4">
            <div
              className="flex items-center gap-3 border-b pb-2.5"
              style={{ borderColor: token.colorBorderSecondary }}
            >
              <Tag color="blue" className="m-0 font-bold">
                {bi("ส่วนที่ 1", "Part 1")}
              </Tag>
              <div>
                <h2 className="text-base font-bold sm:text-lg">
                  {bi(
                    "คู่มือสำหรับพนักงาน (Role: STAFF)",
                    "Staff User Manual (Role: STAFF)"
                  )}
                </h2>
                <Text type="secondary" className="text-xs">
                  การใช้งานบนโทรศัพท์มือถือ Android และ iPhone —
                  ออกแบบให้กดปุ่มหลักเพียงปุ่มเดียว
                </Text>
              </div>
            </div>

            {/* 1.1 LINE Warning + PWA Installation */}
            <div
              className="space-y-4 rounded-2xl border p-4 sm:p-5"
              style={cardStyle}
            >
              <h3 className="text-sm font-bold sm:text-base">
                1.1 การเปิดใช้งานครั้งแรกและการติดตั้งแอปลงหน้าจอโฮม (PWA)
              </h3>

              <Alert
                type="warning"
                showIcon
                icon={<WarningOutlined />}
                message={
                  <span className="text-xs font-semibold">
                    ข้อสำคัญมาก — อย่าเปิดใช้งานค้างไว้ในแอป LINE
                  </span>
                }
                description={
                  <span className="text-xs">
                    หากได้รับลิงก์ทาง LINE ให้กดปุ่มเมนูมุมขวาล่างแล้วเลือก{" "}
                    <strong>&quot;เปิดด้วยเบราว์เซอร์ (Chrome / Safari)&quot;</strong>{" "}
                    ก่อนเสมอ เพราะหน้าต่างในแอป LINE อาจบล็อกกล้องและพิกัด GPS
                    และไม่สามารถติดตั้งแอปลงหน้าจอโฮมได้
                  </span>
                }
              />

              <div
                className={`grid grid-cols-1 gap-3 ${isMobile ? "" : "md:grid-cols-2"}`}
              >
                {/* Android */}
                <div
                  className="space-y-2.5 rounded-xl border p-3.5"
                  style={subCardStyle}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold sm:text-sm">
                      📱 สำหรับ Android (Google Chrome)
                    </span>
                    <Tag color="green" className="m-0">
                      ติดตั้งใน 2 แตะ
                    </Tag>
                  </div>
                  <div
                    className="space-y-2 rounded-xl border p-2.5 text-xs"
                    style={cardStyle}
                  >
                    <div
                      className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2"
                      style={{
                        backgroundColor: token.colorInfoBg,
                        borderColor: token.colorInfoBorder,
                      }}
                    >
                      <span>ติดตั้งแอปลงหน้าจอหลัก เพื่อเข้าลงเวลาได้ทันที</span>
                      <span
                        className="shrink-0 rounded-md px-2.5 py-1 font-semibold text-white"
                        style={{ backgroundColor: token.colorPrimary }}
                      >
                        ติดตั้ง
                      </span>
                    </div>
                    <Text type="secondary" className="block text-xs">
                      หรือแตะปุ่มจุด 3 จุด (⋮) มุมขวาบนของ Chrome → เลือก{" "}
                      <strong>&quot;ติดตั้งแอป (Install app)&quot;</strong>
                    </Text>
                  </div>
                  <ol
                    className="list-decimal space-y-1 pl-4 text-xs"
                    style={{ color: token.colorTextSecondary }}
                  >
                    <li>
                      เปิด Chrome แล้วเข้า{" "}
                      <span
                        className="break-all font-mono"
                        style={{ color: token.colorText }}
                      >
                        hr.asiathaishippingservice.com
                      </span>
                    </li>
                    <li>
                      แตะปุ่ม{" "}
                      <strong style={{ color: token.colorText }}>
                        &quot;ติดตั้ง&quot;
                      </strong>{" "}
                      บนแถบสีฟ้าด้านบน แล้วกดยืนยัน
                    </li>
                    <li>
                      ไอคอน{" "}
                      <strong style={{ color: token.colorText }}>
                        EP Asiathai
                      </strong>{" "}
                      จะปรากฏบนหน้าจอโฮมเหมือนแอปทั่วไป
                    </li>
                  </ol>
                </div>

                {/* iOS */}
                <div
                  className="space-y-2.5 rounded-xl border p-3.5"
                  style={subCardStyle}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold sm:text-sm">
                      🍎 สำหรับ iPhone (Safari เท่านั้น)
                    </span>
                    <Tag color="blue" className="m-0">
                      3 ขั้นตอน
                    </Tag>
                  </div>
                  <div
                    className="rounded-xl border p-2.5 text-xs"
                    style={cardStyle}
                  >
                    <div className="flex items-center justify-around py-1 text-center">
                      <div className="space-y-1">
                        <div
                          className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg font-bold"
                          style={{
                            backgroundColor: token.colorInfoBg,
                            color: token.colorPrimary,
                          }}
                        >
                          ⬆
                        </div>
                        <div>1. กดแชร์</div>
                      </div>
                      <Text type="secondary">→</Text>
                      <div className="space-y-1">
                        <div
                          className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg font-bold"
                          style={{
                            backgroundColor: token.colorInfoBg,
                            color: token.colorPrimary,
                          }}
                        >
                          ＋
                        </div>
                        <div>2. เพิ่มหน้าจอโฮม</div>
                      </div>
                      <Text type="secondary">→</Text>
                      <div className="space-y-1">
                        <div
                          className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg font-bold"
                          style={{
                            backgroundColor: token.colorSuccessBg,
                            color: token.colorSuccess,
                          }}
                        >
                          ✓
                        </div>
                        <div>3. กด &quot;เพิ่ม&quot;</div>
                      </div>
                    </div>
                  </div>
                  <ol
                    className="list-decimal space-y-1 pl-4 text-xs"
                    style={{ color: token.colorTextSecondary }}
                  >
                    <li>
                      เปิด Safari แล้วเข้า{" "}
                      <span
                        className="break-all font-mono"
                        style={{ color: token.colorText }}
                      >
                        hr.asiathaishippingservice.com
                      </span>
                    </li>
                    <li>
                      แตะไอคอน{" "}
                      <strong style={{ color: token.colorText }}>
                        แชร์ (สี่เหลี่ยมมีลูกศรชี้ขึ้น)
                      </strong>{" "}
                      ด้านล่างจอ
                    </li>
                    <li>
                      เลือก{" "}
                      <strong style={{ color: token.colorText }}>
                        &quot;เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)&quot;
                      </strong>{" "}
                      → แตะ{" "}
                      <strong style={{ color: token.colorText }}>
                        &quot;เพิ่ม&quot;
                      </strong>
                    </li>
                  </ol>
                </div>
              </div>
            </div>

            {/* 1.2 Login & 30-day Session */}
            <div
              className="space-y-3 rounded-2xl border p-4 sm:p-5"
              style={cardStyle}
            >
              <h3 className="text-sm font-bold sm:text-base">
                1.2 การเข้าสู่ระบบครั้งแรก (จดจำอุปกรณ์อัตโนมัติ 30 วัน)
              </h3>
              <div
                className={`grid grid-cols-1 gap-2.5 text-xs ${isMobile ? "" : "md:grid-cols-3"}`}
              >
                <div className="space-y-1 rounded-xl border p-3" style={subCardStyle}>
                  <div className="font-bold" style={{ color: token.colorPrimary }}>
                    ขั้นที่ 1: กรอก Username &amp; Password
                  </div>
                  <Text type="secondary" className="text-xs">
                    ใช้ชื่อผู้ใช้และรหัสผ่านที่ได้รับจากฝ่ายบุคคล/แอดมิน (ช่อง
                    &quot;จดจำการเข้าสู่ระบบ&quot; ถูกติ๊กไว้ให้แล้ว)
                  </Text>
                </div>
                <div className="space-y-1 rounded-xl border p-3" style={subCardStyle}>
                  <div className="font-bold" style={{ color: token.colorPrimary }}>
                    ขั้นที่ 2: เข้าหน้าลงเวลาอัตโนมัติ
                  </div>
                  <Text type="secondary" className="text-xs">
                    เมื่อเข้าสู่ระบบบนโทรศัพท์ ระบบจะพาไปหน้าลงเวลามือถือ (
                    <span className="font-mono">/m/attendance</span>) โดยอัตโนมัติ
                  </Text>
                </div>
                <div className="space-y-1 rounded-xl border p-3" style={subCardStyle}>
                  <div className="font-bold" style={{ color: token.colorSuccess }}>
                    ขั้นที่ 3: ไม่ต้องล็อกอินซ้ำ
                  </div>
                  <Text type="secondary" className="text-xs">
                    ครั้งถัดไปแค่กดไอคอนแอปบนหน้าจอโฮม ก็พร้อมลงเวลาได้ทันที
                    ระบบจำอุปกรณ์ได้นานสูงสุด 30 วัน
                  </Text>
                </div>
              </div>
            </div>

            {/* 1.3 Illustrated 3-Step Check-in / Check-out Flow */}
            <div
              className="space-y-4 rounded-2xl border p-4 sm:p-5"
              style={cardStyle}
            >
              <div>
                <h3 className="text-sm font-bold sm:text-base">
                  1.3 ขั้นตอนลงเวลาเข้างาน และ ออกงาน (ภาพประกอบหน้าจอจริง)
                </h3>
                <Text type="secondary" className="mt-1 block text-xs">
                  พนักงาน<strong>ไม่ต้องเลือกสาขา</strong>{" "}
                  <strong>ไม่ต้องกรอกเวลา</strong> และ
                  <strong>ไม่ต้องพิมพ์พิกัด</strong> ระบบตรวจสอบให้อัตโนมัติทั้ง
                  3 สาขา
                </Text>
              </div>

              <div className="flex flex-wrap justify-center gap-4 py-1">
                {/* Phone 1 */}
                <div className="flex flex-col items-center gap-2">
                  <div
                    className="w-[232px] overflow-hidden rounded-[26px] border-[6px] border-slate-800 shadow-lg"
                    style={{ backgroundColor: token.colorBgLayout }}
                  >
                    <div
                      className="flex items-center justify-between border-b px-3 py-2 text-xs"
                      style={cardStyle}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white"
                          style={{ backgroundColor: token.colorPrimary }}
                        >
                          AN
                        </span>
                        <span className="font-semibold">ภัทราพร</span>
                      </div>
                      <CalloutPin n={1} />
                    </div>
                    <div className="space-y-3 p-3">
                      <div
                        className="rounded-xl border p-2.5 text-center"
                        style={cardStyle}
                      >
                        <div
                          className="text-[11px]"
                          style={{ color: token.colorTextSecondary }}
                        >
                          พุธ 16 ธ.ค. 2569
                        </div>
                        <div className="text-2xl font-bold tabular-nums">
                          08:25
                        </div>
                        <span className="mt-1 inline-block rounded-full bg-slate-500/15 px-2 py-0.5 text-[10px]">
                          ยังไม่ลงเวลาเข้างาน
                        </span>
                      </div>
                      <div className="flex flex-col items-center gap-2 py-2">
                        <div className="relative">
                          <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-emerald-500 text-white shadow-md">
                            <span className="text-lg">📷</span>
                            <span className="mt-0.5 text-[11px] font-bold">
                              ลงเวลาเข้างาน
                            </span>
                          </div>
                          <span className="absolute -top-1 -right-1">
                            <CalloutPin n={2} />
                          </span>
                        </div>
                        <div
                          className="text-center text-[10px]"
                          style={{ color: token.colorTextSecondary }}
                        >
                          แตะครั้งเดียว • ตรวจพิกัดและเปิดกล้องอัตโนมัติ
                        </div>
                      </div>
                    </div>
                    <div
                      className="grid grid-cols-4 border-t py-1.5 text-center text-[10px]"
                      style={cardStyle}
                    >
                      <span
                        className="font-bold"
                        style={{ color: token.colorPrimary }}
                      >
                        ลงเวลา
                      </span>
                      <span style={{ color: token.colorTextSecondary }}>
                        ลางาน
                      </span>
                      <span style={{ color: token.colorTextSecondary }}>
                        ประวัติ
                      </span>
                      <span style={{ color: token.colorTextSecondary }}>
                        บัญชี
                      </span>
                    </div>
                  </div>
                  <div className="text-xs font-semibold">
                    ขั้นตอนที่ 1: แตะปุ่มลงเวลา
                  </div>
                </div>

                {/* Phone 2 */}
                <div className="flex flex-col items-center gap-2">
                  <div className="w-[232px] overflow-hidden rounded-[26px] border-[6px] border-slate-800 bg-slate-900 text-white shadow-lg">
                    <div className="space-y-3 p-3">
                      <div className="flex items-center justify-center gap-1.5 rounded-full border border-emerald-400/50 bg-black/60 px-2.5 py-1 text-[10px]">
                        <span className="h-2 w-2 rounded-full bg-emerald-400" />
                        <span>ตรวจพบพิกัดแล้ว (±18 ม.)</span>
                        <CalloutPin n={3} small />
                      </div>
                      <div className="mx-auto flex h-40 w-32 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-white/75 bg-slate-800">
                        <span className="text-4xl">🙂</span>
                        <span className="text-[10px] text-white/75">
                          จัดใบหน้าในกรอบ
                        </span>
                      </div>
                      <div className="relative">
                        <div className="w-full rounded-xl bg-emerald-500 py-2 text-center text-xs font-bold text-white shadow">
                          📷 ถ่ายรูปและบันทึกเวลา
                        </div>
                        <span className="absolute -top-2 -right-1">
                          <CalloutPin n={4} />
                        </span>
                      </div>
                      <div className="text-center text-[10px] text-white/60">
                        ยกเลิก
                      </div>
                    </div>
                  </div>
                  <div className="text-xs font-semibold">
                    ขั้นตอนที่ 2: ถ่ายรูปยืนยันตัวตน
                  </div>
                </div>

                {/* Phone 3 */}
                <div className="flex flex-col items-center gap-2">
                  <div
                    className="w-[232px] overflow-hidden rounded-[26px] border-[6px] border-slate-800 shadow-lg"
                    style={{ backgroundColor: token.colorBgLayout }}
                  >
                    <div
                      className="flex items-center justify-between border-b px-3 py-2 text-xs"
                      style={cardStyle}
                    >
                      <span className="font-semibold">ภัทราพร</span>
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600">
                        ✓ เข้างานแล้ว
                      </span>
                    </div>
                    <div className="space-y-3 p-3">
                      <div
                        className="relative space-y-1.5 rounded-xl border border-emerald-500/40 p-2.5 text-center"
                        style={{ backgroundColor: token.colorBgContainer }}
                      >
                        <span className="absolute -top-2 -right-1">
                          <CalloutPin n={5} />
                        </span>
                        <div className="text-xs font-bold text-emerald-600">
                          ✓ ลงเวลาเข้างานสำเร็จ
                        </div>
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-slate-200 text-2xl dark:bg-slate-800">
                          🙂
                        </div>
                        <div
                          className="text-xs font-semibold"
                          style={{ color: token.colorPrimary }}
                        >
                          📍 สาขานครพนม
                        </div>
                        <div
                          className="text-[10px]"
                          style={{ color: token.colorTextSecondary }}
                        >
                          08:26:12 • 16 ธ.ค. 2569
                        </div>
                      </div>
                      <div className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 py-2 text-center text-[11px] font-bold text-white">
                        ตอนเย็นกดปุ่มสีส้ม: ลงเวลาออกงาน
                      </div>
                    </div>
                    <div
                      className="grid grid-cols-4 border-t py-1.5 text-center text-[10px]"
                      style={cardStyle}
                    >
                      <span
                        className="font-bold"
                        style={{ color: token.colorPrimary }}
                      >
                        ลงเวลา
                      </span>
                      <span style={{ color: token.colorTextSecondary }}>
                        ลางาน
                      </span>
                      <span style={{ color: token.colorTextSecondary }}>
                        ประวัติ
                      </span>
                      <span style={{ color: token.colorTextSecondary }}>
                        บัญชี
                      </span>
                    </div>
                  </div>
                  <div className="text-xs font-semibold">
                    ขั้นตอนที่ 3: ยืนยันสำเร็จพร้อมรูป
                  </div>
                </div>
              </div>

              {/* Numbered Legend */}
              <div
                className={`grid grid-cols-1 gap-2 border-t pt-3 text-xs ${isMobile ? "" : "sm:grid-cols-2"}`}
                style={{ borderColor: token.colorBorderSecondary }}
              >
                <div className="flex items-start gap-2">
                  <CalloutPin n={1} />
                  <span>
                    <strong>แถบด้านบน:</strong> แสดงชื่อพนักงาน และปุ่มสลับภาษา
                    ไทย/อังกฤษ (TH/EN)
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <CalloutPin n={2} />
                  <span>
                    <strong>ปุ่มหลักปุ่มเดียว:</strong> เช้าจะเป็นปุ่มสีน้ำเงิน-เขียว{" "}
                    <em>&quot;ลงเวลาเข้างาน&quot;</em> / เย็นจะเปลี่ยนเป็นปุ่มสีส้ม{" "}
                    <em>&quot;ลงเวลาออกงาน&quot;</em> อัตโนมัติ
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <CalloutPin n={3} />
                  <span>
                    <strong>ตรวจสอบ GPS อัตโนมัติ:</strong> หากมีป๊อปอัปขอสิทธิ์ตำแหน่ง
                    (Location) และกล้อง (Camera) ให้กด{" "}
                    <strong>&quot;อนุญาต (Allow)&quot;</strong>
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <CalloutPin n={4} />
                  <span>
                    <strong>กดถ่ายรูปและบันทึกเวลา:</strong> ระบบจะย่อภาพ
                    ตรวจสอบพื้นที่สำนักงาน และบันทึกเวลาเซิร์ฟเวอร์ทันที
                  </span>
                </div>
                <div className={`flex items-start gap-2 ${isMobile ? "" : "sm:col-span-2"}`}>
                  <CalloutPin n={5} />
                  <span>
                    <strong>แสดงผลสำเร็จพร้อมรูปถ่ายและชื่อสาขา:</strong>{" "}
                    พนักงานจะเห็นรูปที่เพิ่งถ่ายพร้อมชื่อสาขาที่ระบบตรวจพบทันที
                    และสามารถย้อนดูได้ทุกเมื่อในแท็บ{" "}
                    <strong>&quot;ประวัติ&quot;</strong>
                  </span>
                </div>
              </div>
            </div>

            {/* 1.4 & 1.5 Schedule & FAQ */}
            <div
              className={`grid grid-cols-1 gap-4 ${isMobile ? "" : "md:grid-cols-2"}`}
            >
              <div
                className="space-y-3 rounded-2xl border p-4 sm:p-5"
                style={cardStyle}
              >
                <h3 className="text-sm font-bold">
                  1.4 ตารางเวลาทำงานและกติกาที่พนักงานควรทราบ
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr
                        className="border-b text-left"
                        style={{
                          borderColor: token.colorBorderSecondary,
                          color: token.colorTextSecondary,
                        }}
                      >
                        <th className="py-1.5 pr-2">วันทำงาน</th>
                        <th className="py-1.5 pr-2">เวลาปกติ</th>
                        <th className="py-1.5">เริ่มคิด OT</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr
                        className="border-b"
                        style={{ borderColor: token.colorBorderSecondary }}
                      >
                        <td className="py-2 pr-2 font-semibold">จันทร์ – ศุกร์</td>
                        <td className="py-2 pr-2">
                          08:30 – 17:30
                          <br />
                          <Text type="secondary" className="text-[11px]">
                            (พักเที่ยง 12:00–13:30)
                          </Text>
                        </td>
                        <td className="py-2 font-semibold text-purple-600 dark:text-purple-400">
                          18:00 เป็นต้นไป
                          <br />
                          <Text type="secondary" className="text-[11px] font-normal">
                            (พักก่อน OT 30 นาที)
                          </Text>
                        </td>
                      </tr>
                      <tr
                        className="border-b"
                        style={{ borderColor: token.colorBorderSecondary }}
                      >
                        <td className="py-2 pr-2 font-semibold">เสาร์ (ครึ่งวัน)</td>
                        <td className="py-2 pr-2">
                          08:30 – 12:00
                          <br />
                          <Text type="secondary" className="text-[11px]">
                            (พักเที่ยง 12:00–13:30)
                          </Text>
                        </td>
                        <td className="py-2 font-semibold text-purple-600 dark:text-purple-400">
                          13:30 เป็นต้นไป
                          <br />
                          <Text type="secondary" className="text-[11px] font-normal">
                            (หลังพักเที่ยง)
                          </Text>
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 pr-2 font-semibold">อาทิตย์</td>
                        <td
                          className="py-2 pr-2"
                          style={{ color: token.colorTextSecondary }}
                        >
                          วันหยุดประจำสัปดาห์
                        </td>
                        <td className="py-2">คิดเป็น OT วันหยุด</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <Text type="secondary" className="block text-xs">
                  * เวลามาสายคิดเป็น <strong>นาที</strong> หลัง 08:30 น.
                  ยึดตามเวลาของเครื่องเซิร์ฟเวอร์เป็นหลัก
                </Text>
              </div>

              <div
                className="space-y-2.5 rounded-2xl border p-4 text-xs sm:p-5"
                style={cardStyle}
              >
                <h3 className="text-sm font-bold">
                  1.5 การแก้ไขปัญหาที่พบบ่อย (FAQ)
                </h3>
                <div
                  className="rounded-lg border p-2.5"
                  style={{
                    backgroundColor: token.colorErrorBg,
                    borderColor: token.colorErrorBorder,
                  }}
                >
                  <div
                    className="font-bold"
                    style={{ color: token.colorError }}
                  >
                    ขึ้นข้อความ &quot;คุณอยู่นอกพื้นที่ลงเวลาของบริษัท&quot;
                  </div>
                  <Text type="secondary" className="mt-0.5 block text-xs">
                    ต้องอยู่ในรัศมีสำนักงาน (หนองคาย / นครพนม / แหลมฉบัง)
                    หากอยู่ในสำนักงานแล้วยังขึ้น ให้เดินใกล้หน้าต่าง/ที่โล่งแล้วกด
                    &quot;ลองอีกครั้ง&quot;
                  </Text>
                </div>
                <div className="rounded-lg border p-2.5" style={subCardStyle}>
                  <div className="font-bold">
                    เผลอกด &quot;ไม่อนุญาต&quot; กล้องหรือ GPS
                  </div>
                  <Text type="secondary" className="mt-0.5 block text-xs">
                    แตะไอคอนรูปกุญแจ/ตั้งค่าข้างแถบชื่อเว็บด้านบน → เปิดอนุญาต{" "}
                    <strong>ตำแหน่ง (Location)</strong> และ{" "}
                    <strong>กล้อง (Camera)</strong> แล้วรีเฟรชหน้า
                  </Text>
                </div>
                <div className="rounded-lg border p-2.5" style={subCardStyle}>
                  <div className="font-bold">
                    ขึ้นข้อความ &quot;สัญญาณ GPS ไม่แม่นยำเพียงพอ (±2000 ม.)&quot;
                  </div>
                  <Text type="secondary" className="mt-0.5 block text-xs">
                    เกิดจากมือถือเปิดสิทธิ์ตำแหน่งแบบ &quot;โดยประมาณ&quot; ให้ไปที่{" "}
                    <strong>การตั้งค่า → แอป → Chrome / Safari → การอนุญาต → ตำแหน่ง</strong>{" "}
                    แล้วเปิด <strong>&quot;ใช้ตำแหน่งที่แม่นยำ (Precise Location)&quot;</strong>{" "}
                    (หากใช้ไอคอนหน้าจอหลัก ให้เช็กสิทธิ์ของเบราว์เซอร์ที่ใช้สร้างไอคอนนั้นด้วย)
                  </Text>
                </div>
                <div className="rounded-lg border p-2.5" style={subCardStyle}>
                  <div className="font-bold">อินเทอร์เน็ตหลุดขณะกดลงเวลา</div>
                  <Text type="secondary" className="mt-0.5 block text-xs">
                    ระบบจะไม่บันทึกแบบออฟไลน์
                    กรุณาเชื่อมต่ออินเทอร์เน็ตแล้วกดลองใหม่
                    (ระบบป้องกันการลงเวลาซ้ำให้โดยอัตโนมัติ)
                  </Text>
                </div>
              </div>
            </div>

            {/* 1.6 Mobile Leave Management */}
            <div
              className="space-y-3 rounded-2xl border p-4 sm:p-5"
              style={cardStyle}
            >
              <h3 className="text-sm font-bold sm:text-base">
                1.6 การยื่นใบลาและตรวจสอบวันลาคงเหลือบนมือถือ (แท็บ &quot;ลางาน&quot;)
              </h3>
              <Text type="secondary" className="block text-xs leading-relaxed">
                พนักงานสามารถยื่นใบลาได้จากแท็บ{" "}
                <strong style={{ color: token.colorText }}>
                  &quot;ลางาน&quot; (/m/leave)
                </strong>{" "}
                บนแถบด้านล่างของแอปมือถือ โดยไม่ต้องเขียนใบลากระดาษ:
              </Text>
              <div
                className={`grid grid-cols-1 gap-2.5 text-xs ${isMobile ? "" : "sm:grid-cols-3"}`}
              >
                <div className="space-y-1 rounded-xl border p-3" style={subCardStyle}>
                  <div className="font-bold" style={{ color: token.colorPrimary }}>
                    1. ดูวันลาคงเหลือทันที
                  </div>
                  <Text type="secondary" className="text-xs">
                    แถบการ์ดด้านบนแสดงจำนวนวันลาคงเหลือ/สิทธิ์ทั้งหมด
                    และยอดที่รออนุมัติแยกตามประเภท (ลาป่วย, ลากิจ, ลาพักร้อน)
                  </Text>
                </div>
                <div className="space-y-1 rounded-xl border p-3" style={subCardStyle}>
                  <div className="font-bold" style={{ color: token.colorPrimary }}>
                    2. กด &quot;+ ยื่นใบลา&quot; พร้อมคำนวณวันลาสด
                  </div>
                  <Text type="secondary" className="text-xs">
                    เลือกประเภทลา + รูปแบบ (เต็มวัน / ครึ่งวันเช้า-บ่าย / รายชั่วโมง)
                    ระบบคำนวณวันลาสุทธิอัตโนมัติ (<strong>วันเสาร์หัก 0.5 วัน</strong>,
                    ไม่นับวันอาทิตย์และวันหยุดบริษัท) พร้อมแนบไฟล์ใบรับรองแพทย์ได้ทันที
                  </Text>
                </div>
                <div className="space-y-1 rounded-xl border p-3" style={subCardStyle}>
                  <div className="font-bold" style={{ color: token.colorSuccess }}>
                    3. ติดตามสถานะและยกเลิกใบลา
                  </div>
                  <Text type="secondary" className="text-xs">
                    รับแจ้งเตือนเมื่อ HR อนุมัติหรือปฏิเสธ สามารถยกเลิกใบลาเองได้หากยังรออนุมัติ
                    หรือก่อนถึงวันเริ่มลา (ระบบคืนโควตาอัตโนมัติ)
                  </Text>
                </div>
              </div>
            </div>

            {/* 1.7 Mobile Field Tracker (Off-site Work) */}
            <div
              className="space-y-3 rounded-2xl border p-4 sm:p-5"
              style={cardStyle}
            >
              <h3 className="text-sm font-bold sm:text-base">
                1.7 การบันทึกงานออกนอกพื้นที่ / ภาคสนาม (แท็บ &quot;นอกพื้นที่&quot; /m/field)
              </h3>
              <Text type="secondary" className="block text-xs leading-relaxed">
                สำหรับพนักงานที่ต้องเดินทางไปปฏิบัติงานนอกสำนักงาน (เช่น ด่านศุลกากร, ท่าเรือ, พบลูกค้า)
                ใช้งานได้<strong>อิสระจากการลงเวลาเข้า-ออกงาน</strong> (เริ่มงานจากหน้างานได้ทันทีแม้ยังไม่สแกนเข้าออฟฟิศ):
              </Text>
              <div
                className={`grid grid-cols-1 gap-2.5 text-xs ${isMobile ? "" : "sm:grid-cols-3"}`}
              >
                <div className="space-y-1 rounded-xl border p-3" style={subCardStyle}>
                  <div className="font-bold" style={{ color: token.colorPrimary }}>
                    1. เริ่มงาน (START)
                  </div>
                  <Text type="secondary" className="text-xs">
                    กดปุ่มวงกลม <strong>&quot;เริ่มงานนอกพื้นที่&quot;</strong> → ใส่หมายเหตุ (ไม่บังคับ) →
                    ระบบดึงพิกัด GPS และเปิด<strong>กล้องหลัง</strong>เป็นค่าเริ่มต้น (สลับกล้องหน้าได้)
                    เพื่อถ่ายรูปยืนยันจุดเริ่มต้น
                  </Text>
                </div>
                <div className="space-y-1 rounded-xl border p-3" style={subCardStyle}>
                  <div className="font-bold" style={{ color: token.colorPrimary }}>
                    2. เช็กอินจุดแวะ (CHECKPOINT)
                  </div>
                  <Text type="secondary" className="text-xs">
                    เมื่อถึงแต่ละจุดงาน กด <strong>&quot;เช็กอินจุดแวะ&quot;</strong> → เลือกประเภทงาน
                    (เช่น รับบีแอล, ตรวจตู้ด่านเกษตร, ส่งเอกสาร) + หมายเหตุ + ถ่ายรูป
                    ทำซ้ำได้ไม่จำกัดจุดใน 1 รอบ (สัญญาณ GPS อ่อนไม่บล็อกหน้างาน แต่ติดป้ายเตือนให้ทราบ)
                  </Text>
                </div>
                <div className="space-y-1 rounded-xl border p-3" style={subCardStyle}>
                  <div className="font-bold" style={{ color: token.colorSuccess }}>
                    3. จบงาน (END) &amp; ดูประวัติรายจุด
                  </div>
                  <Text type="secondary" className="text-xs">
                    เมื่อเสร็จภารกิจกด <strong>&quot;จบงาน&quot;</strong> พร้อมถ่ายรูปยืนยัน
                    (หากลืมปิดรอบ กด <strong>&quot;ปิดงานย้อนหลัง&quot;</strong> ได้) และสามารถแตะที่การ์ดใน{" "}
                    <strong>&quot;รอบงานที่เสร็จสิ้นวันนี้&quot;</strong> เพื่อกางดูทุกจุด รูปถ่าย และพิกัด Google Maps ได้ทันที
                  </Text>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ================================================================= */}
        {/* PART 2: HR / MANAGER MANUAL                                       */}
        {/* ================================================================= */}
        {showHr && (
          <section className="space-y-4 pt-2">
            <div
              className="flex items-center gap-3 border-b pb-2.5"
              style={{ borderColor: token.colorBorderSecondary }}
            >
              <Tag color="green" className="m-0 font-bold">
                {bi("ส่วนที่ 2", "Part 2")}
              </Tag>
              <div>
                <h2 className="text-base font-bold sm:text-lg">
                  {bi(
                    "คู่มือสำหรับฝ่ายบุคคล / HR (Role: MANAGER)",
                    "HR / Manager User Manual (Role: MANAGER)"
                  )}
                </h2>
                <Text type="secondary" className="text-xs">
                  การตรวจสอบเวลาทำงาน รูปถ่ายหลักฐาน รายงานรายบุคคลรอบตัดวันที่ 25
                  และการ Export Excel ทำเงินเดือน
                </Text>
              </div>
            </div>

            {/* 2.1 HR Role & Navigation Overview */}
            <div
              className="space-y-3 rounded-2xl border p-4 sm:p-5"
              style={cardStyle}
            >
              <h3 className="text-sm font-bold sm:text-base">
                2.1 สิทธิ์การใช้งานของฝ่ายบุคคล (Role: MANAGER) และหมวดเมนู
                &quot;เวลาทำงานและการลา&quot;
              </h3>
              <Text type="secondary" className="block text-xs leading-relaxed">
                บัญชีที่มีบทบาท{" "}
                <strong style={{ color: token.colorText }}>MANAGER</strong>{" "}
                ได้รับสิทธิ์จัดการเวลาทำงานและใบลาทุกแผนก (
                <span className="font-mono">attendance.manage</span>,{" "}
                <span className="font-mono">leave.view.all</span>,{" "}
                <span className="font-mono">leave.approve</span>,{" "}
                <span className="font-mono">leave.balance.manage</span>,{" "}
                <span className="font-mono">leave.policy.manage</span>)
              </Text>
              <div
                className={`grid grid-cols-1 gap-2.5 text-xs ${isMobile ? "" : "sm:grid-cols-2 lg:grid-cols-4"}`}
              >
                {[
                  {
                    title: "📱 ลงเวลา / ยื่นลา (มือถือ)",
                    path: "/m/attendance",
                    desc: "สำหรับกดลงเวลาหรือยื่นใบลาของตนเองจากคอมพิวเตอร์/มือถือได้ในคลิกเดียว",
                  },
                  {
                    title: "🕒 ประวัติลงเวลาพนักงาน",
                    path: "/operations/attendance",
                    desc: "ตรวจเวลาเข้า-ออกทุกคน, ดูรูปหลักฐาน, รายงานรายบุคคลรอบ 26–25 และ Export Excel",
                  },
                  {
                    title: "📝 การลางานและอนุมัติใบลา",
                    path: "/operations/leaves",
                    desc: "คิวอนุมัติ, ตารางทีมลา, จัดสรรโควตาประจำปี, รายงานวันลา & Payroll Master และตั้งค่ากติกา",
                  },
                  {
                    title: "📍 สาขาและพื้นที่ลงเวลา",
                    path: "/operations/sites",
                    desc: "เพิ่มสาขาใหม่, แก้ไขพิกัด Lat/Lng, ปรับรัศมี และเปิด/ปิดสาขาได้ทันที",
                  },
                  {
                    title: "🗺️ ติดตามงานออกนอกพื้นที่",
                    path: "/operations/field-tracker",
                    desc: "ดูแผนที่เส้นทางภาคสนาม รูปหลักฐานแต่ละจุด จัดการประเภทงาน และ Export รายงาน Excel/CSV",
                  },
                ].map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => navigate(item.path)}
                    className="space-y-1 rounded-xl border p-3 text-left transition hover:opacity-90"
                    style={subCardStyle}
                  >
                    <div
                      className="font-bold"
                      style={{ color: token.colorPrimary }}
                    >
                      {item.title}
                    </div>
                    <div
                      className="font-mono text-[11px]"
                      style={{ color: token.colorTextSecondary }}
                    >
                      {item.path}
                    </div>
                    <Text type="secondary" className="block text-xs">
                      {item.desc}
                    </Text>
                  </button>
                ))}
              </div>
            </div>

            {/* 2.2 All Records & Evidence */}
            <div
              className="space-y-3 rounded-2xl border p-4 sm:p-5"
              style={cardStyle}
            >
              <h3 className="text-sm font-bold sm:text-base">
                2.2 การตรวจสอบประวัติลงเวลาและรูปถ่ายหลักฐาน (แท็บ
                &quot;รายการลงเวลาทั้งหมด&quot;)
              </h3>

              <div
                className={`grid grid-cols-1 gap-2 text-xs ${isMobile ? "" : "sm:grid-cols-2"}`}
              >
                <div className="flex items-start gap-2">
                  <CalloutPin n={1} />
                  <span>
                    <strong>ตัวกรองรอบเดือน HR:</strong> เมื่อเลือกเดือน
                    ระบบตั้งช่วงวันที่ <code>26 เดือนก่อน – 25 เดือนที่เลือก</code>{" "}
                    ให้ทันที (หรือปรับช่วงเองได้)
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <CalloutPin n={2} />
                  <span>
                    <strong>ดูรูปหลักฐาน &amp; GPS:</strong> คลิกที่รูปย่อหรือปุ่ม{" "}
                    <em>&quot;ดูหลักฐาน&quot;</em> เพื่อเปิดดูรูป WebP เต็มจอ
                    พร้อมเวลาเซิร์ฟเวอร์ พิกัด และระยะห่างจากสำนักงาน
                    (ธงเตือน <code>GPS</code> = คลาดเคลื่อนสูงกว่า 80 ม.)
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <CalloutPin n={3} />
                  <span>
                    <strong>Export Excel (HR 2 ชีต):</strong> ส่งออกไฟล์{" "}
                    <code>.xlsx</code> แยกเป็นชีต <strong>Daily_Log</strong>{" "}
                    (รายวัน) และ <strong>Monthly_Summary</strong> (สรุปรายคนทำเงินเดือน)
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <CalloutPin n={4} />
                  <span>
                    <strong>คลิกชื่อพนักงาน หรือสลับแท็บ:</strong>{" "}
                    เพื่อเปิดดูรายงานรายบุคคลครบทุกวันในรอบ 26–25
                  </span>
                </div>
              </div>
            </div>

            {/* 2.3 Individual Report & Payroll Rules */}
            <div
              className="space-y-3 rounded-2xl border p-4 sm:p-5"
              style={cardStyle}
            >
              <h3 className="text-sm font-bold sm:text-base">
                2.3 รายงานรายบุคคล (รอบตัดวันที่ 25) และสูตรคำนวณเงินเดือน
              </h3>
              <div
                className={`grid grid-cols-2 gap-2 text-xs ${isMobile ? "" : "sm:grid-cols-5"}`}
              >
                <div className="rounded-xl border p-2.5" style={subCardStyle}>
                  <Text type="secondary" className="text-[11px]">
                    วันมาทำงาน
                  </Text>
                  <div className="mt-0.5 text-base font-bold">24 วัน</div>
                </div>
                <div className="rounded-xl border p-2.5" style={subCardStyle}>
                  <Text type="secondary" className="text-[11px]">
                    มาสายรวม
                  </Text>
                  <div className="mt-0.5 text-base font-bold text-red-500">
                    17 นาที
                  </div>
                </div>
                <div className="rounded-xl border p-2.5" style={subCardStyle}>
                  <Text type="secondary" className="text-[11px]">
                    ชั่วโมงปกติรวม
                  </Text>
                  <div className="mt-0.5 text-base font-bold">162.5 ชม.</div>
                </div>
                <div className="rounded-xl border p-2.5" style={subCardStyle}>
                  <Text type="secondary" className="text-[11px]">
                    โอทีรวม (OT)
                  </Text>
                  <div className="mt-0.5 text-base font-bold text-purple-600 dark:text-purple-400">
                    12.5 ชม.
                  </div>
                </div>
                <div className="rounded-xl border p-2.5" style={subCardStyle}>
                  <Text type="secondary" className="text-[11px]">
                    ไม่มีบันทึก (จ.-ส.)
                  </Text>
                  <div className="mt-0.5 text-base font-bold">1 วัน</div>
                </div>
              </div>

              <div
                className="space-y-1.5 rounded-xl border p-3.5 text-xs"
                style={subCardStyle}
              >
                <div className="font-bold">
                  📐 กติกาการคำนวณอัตโนมัติในระบบและในไฟล์ Excel:
                </div>
                <ul
                  className="list-disc space-y-1 pl-5"
                  style={{ color: token.colorTextSecondary }}
                >
                  <li>
                    <strong style={{ color: token.colorText }}>รอบตัด HR:</strong>{" "}
                    ทุกวันที่ 25 ของเดือน (เช่น รอบ ธ.ค. 2569 ={" "}
                    <code>2026-11-26</code> ถึง <code>2026-12-25</code>)
                  </li>
                  <li>
                    <strong style={{ color: token.colorText }}>มาสาย (นาที):</strong>{" "}
                    นับตั้งแต่นาทีที่ 08:31 เป็นต้นไป (ทั้ง จ.–ศ. และเสาร์) เช่น
                    เข้างาน 08:47 = มาสาย 17 นาที
                  </li>
                  <li>
                    <strong style={{ color: token.colorText }}>ชั่วโมงปกติ:</strong>{" "}
                    จ.–ศ. สูงสุด <strong>7.5 ชม.</strong> (08:30–17:30 หักพักเที่ยง
                    12:00–13:30) / วันเสาร์สูงสุด <strong>3.5 ชม.</strong>{" "}
                    (08:30–12:00)
                  </li>
                  <li>
                    <strong style={{ color: token.colorText }}>โอที (OT):</strong>{" "}
                    จ.–ศ. พัก 30 นาที (17:30–18:00) เริ่มนับ OT ตั้งแต่{" "}
                    <strong>18:00</strong> / วันเสาร์พักกลางวัน (12:00–13:30)
                    เริ่มนับ OT ตั้งแต่ <strong>13:30</strong>
                  </li>
                  <li>
                    <strong style={{ color: token.colorText }}>การส่งออก:</strong>{" "}
                    กด <strong>&quot;Export Excel รายบุคคล&quot;</strong> หรือ{" "}
                    <strong>&quot;พิมพ์ / PDF&quot;</strong> เพื่อพิมพ์ให้หัวหน้างานเซ็นรับรอง
                  </li>
                </ul>
              </div>
            </div>

            {/* 2.4 Sites & Geofences */}
            <div
              className="space-y-2 rounded-2xl border p-4 sm:p-5"
              style={cardStyle}
            >
              <h3 className="text-sm font-bold sm:text-base">
                2.4 การเพิ่มสาขาใหม่และตั้งค่าพิกัดสำนักงาน (/operations/sites)
              </h3>
              <ol
                className="list-decimal space-y-1 pl-5 text-xs"
                style={{ color: token.colorTextSecondary }}
              >
                <li>
                  ไปที่เมนู{" "}
                  <strong style={{ color: token.colorText }}>
                    เวลาทำงานและการลา → สาขาและพื้นที่ลงเวลา (Geofence)
                  </strong>
                </li>
                <li>
                  กดปุ่ม{" "}
                  <strong style={{ color: token.colorText }}>
                    &quot;+ เพิ่มสาขาใหม่&quot;
                  </strong>{" "}
                  หรือกด{" "}
                  <strong style={{ color: token.colorText }}>&quot;แก้ไข&quot;</strong>{" "}
                  ที่สาขาเดิม
                </li>
                <li>
                  กรอกค่า{" "}
                  <strong style={{ color: token.colorText }}>
                    Latitude / Longitude
                  </strong>{" "}
                  หรือกด{" "}
                  <strong style={{ color: token.colorText }}>
                    &quot;ดึงพิกัด GPS ปัจจุบันของอุปกรณ์นี้&quot;
                  </strong>{" "}
                  และกำหนดรัศมี (แนะนำ 100–200 ม.) แล้วกดบันทึก
                </li>
              </ol>
            </div>

            {/* 2.5 Leave Management & Payroll Master */}
            <div
              className="space-y-3 rounded-2xl border p-4 sm:p-5"
              style={cardStyle}
            >
              <h3 className="text-sm font-bold sm:text-base">
                2.5 การจัดการการลางาน โควตา กติกา และรายงาน Payroll Master
                (/operations/leaves)
              </h3>
              <div
                className={`grid grid-cols-1 gap-2.5 text-xs ${isMobile ? "" : "sm:grid-cols-2"}`}
              >
                <div className="space-y-1 rounded-xl border p-3" style={subCardStyle}>
                  <div className="font-bold" style={{ color: token.colorPrimary }}>
                    1. คิวอนุมัติ &amp; ตารางทีมลา
                  </div>
                  <Text type="secondary" className="text-xs">
                    ตรวจสอบเหตุผล ผู้รับงานแทน และเปิดดูไฟล์ใบรับรองแพทย์ กด{" "}
                    <strong>อนุมัติ / ปฏิเสธ</strong> — ระบบห้ามอนุมัติใบลาตนเอง
                    และใบลาของ MANAGER จะส่งต่อไปให้ ADMIN/SUPER_ADMIN
                  </Text>
                </div>
                <div className="space-y-1 rounded-xl border p-3" style={subCardStyle}>
                  <div className="font-bold" style={{ color: token.colorPrimary }}>
                    2. จัดสรรโควตาวันลาประจำปี &amp; Ledger
                  </div>
                  <Text type="secondary" className="text-xs">
                    กด <strong>&quot;จัดสรรโควตาประจำปี (Bulk)&quot;</strong>{" "}
                    เพื่อกำหนดสิทธิ์วันลาให้ทุกคนพร้อมกัน และกด{" "}
                    <strong>&quot;ปรับยอด&quot;</strong> รายบุคคลพร้อมประวัติ Ledger
                    และ Audit Log
                  </Text>
                </div>
                <div className="space-y-1 rounded-xl border p-3" style={subCardStyle}>
                  <div className="font-bold" style={{ color: token.colorPrimary }}>
                    3. แท็บ &quot;รายงานวันลา &amp; Payroll&quot;
                  </div>
                  <Text type="secondary" className="text-xs">
                    ดูรอบ <strong>HR 26–25</strong> / ทั้งปี / กำหนดเอง
                    แยกนับวันลาที่คร่อมวันที่ 25 ตามจริง กด{" "}
                    <strong>Export วันลา (3 ชีต)</strong> หรือ{" "}
                    <strong>Export Payroll Master</strong> รวมเวลาทำงาน สาย/OT +
                    วันลาในไฟล์เดียว
                  </Text>
                </div>
                <div className="space-y-1 rounded-xl border p-3" style={subCardStyle}>
                  <div className="font-bold" style={{ color: token.colorPrimary }}>
                    4. ตั้งค่าประเภทลา / วันหยุดบริษัท / Blackout
                  </div>
                  <Text type="secondary" className="text-xs">
                    กด <strong>&quot;แก้ไขกติกา&quot;</strong> เพื่อเปิด/ปิดการลาล่วงหน้า,
                    การลาย้อนหลัง, เงื่อนไขแนบเอกสาร และตั้งค่าวันหยุดประจำปี /
                    ช่วงห้ามลา (WARN/BLOCK)
                  </Text>
                </div>
              </div>
            </div>

            {/* 2.6 Security & Privacy */}
            <div
              className="space-y-2 rounded-2xl border p-4 text-xs sm:p-5"
              style={cardStyle}
            >
              <h3 className="text-sm font-bold">
                2.6 นโยบายความปลอดภัยและอายุการเก็บข้อมูลหลักฐาน
              </h3>
              <ul
                className="list-disc space-y-1 pl-5"
                style={{ color: token.colorTextSecondary }}
              >
                <li>
                  รูปภาพหลักฐานทั้งหมด (ทั้งการลงเวลาเข้า-ออกและงานออกนอกพื้นที่) ถูกย่อขนาดและแปลงเป็น{" "}
                  <strong>WebP (~60–120 KB/รูป)</strong> ลบข้อมูล EXIF และจัดเก็บใน{" "}
                  <strong style={{ color: token.colorText }}>Private MinIO</strong>{" "}
                  ที่ไม่มีลิงก์สาธารณะ เปิดดูได้เฉพาะเจ้าของและผู้มีสิทธิ์ตามระดับ RBAC เท่านั้น
                </li>
                <li>
                  ไฟล์ Excel ที่ Export ออกไปจะ<strong>ไม่มีรูปภาพหรือ URL ไฟล์แนบ</strong>{" "}
                  เพื่อความปลอดภัยของข้อมูลส่วนบุคคล
                </li>
                <li>
                  ระยะเวลาเก็บรูปหลักฐานในระบบ:{" "}
                  <strong style={{ color: token.colorText }}>1 ปี (365 วัน)</strong>
                </li>
                <li>
                  กรณีพนักงานทำโทรศัพท์หายหรือลาออก: แจ้ง Admin เพื่อกด{" "}
                  <strong>เพิกถอนเซสชัน (Revoke Sessions)</strong> หรือปิดการใช้งานบัญชี
                </li>
              </ul>
            </div>

            {/* 2.7 Corrections & In-App Browser */}
            <div
              className="space-y-2 rounded-2xl border p-4 text-xs sm:p-5"
              style={cardStyle}
            >
              <h3 className="text-sm font-bold">
                2.7 การยื่นคำขอแก้ไขเวลา (ลืมสแกนเข้า-ออก) &amp; การเปิดลิงก์จาก
                LINE / WeChat / Facebook
              </h3>
              <ul
                className="list-disc space-y-1 pl-5"
                style={{ color: token.colorTextSecondary }}
              >
                <li>
                  <strong style={{ color: token.colorText }}>
                    พนักงานยื่นคำขอแก้ไขเวลา:
                  </strong>{" "}
                  ไปที่แท็บ <strong>ประวัติ (/m/history)</strong> กดปุ่ม{" "}
                  <strong>&quot;+ ขอแก้เวลา / ลืมสแกน&quot;</strong> เลือกประเภท{" "}
                  <code>ลืมสแกนเข้างาน</code> / <code>ลืมสแกนออกงาน</code> /{" "}
                  <code>ขอแก้ไขเวลา</code> ระบุเวลาและเหตุผลแล้วส่งให้ HR พิจารณา
                </li>
                <li>
                  <strong style={{ color: token.colorText }}>
                    HR อนุมัติคำขอแก้ไขเวลา:
                  </strong>{" "}
                  ไปที่{" "}
                  <strong>
                    เวลาทำงานและการลา → ประวัติลงเวลาพนักงาน → แท็บ &quot;คำขอแก้ไขเวลา&quot;
                  </strong>{" "}
                  เมื่อกด <strong>อนุมัติ</strong> ระบบจะอัปเดต{" "}
                  <code>attendance_records</code> และรายงานรอบ 26–25 ให้ตรงทันที
                </li>
                <li>
                  <strong style={{ color: token.colorText }}>
                    หากเปิดลิงก์จาก LINE / WeChat / Facebook:
                  </strong>{" "}
                  ระบบจะแสดงแถบแจ้งเตือนสีส้มพร้อมปุ่ม{" "}
                  <strong>&quot;คัดลอกลิงก์&quot;</strong> แนะนำให้เปิดด้วย{" "}
                  <strong>Chrome (Android)</strong> หรือ{" "}
                  <strong>Safari (iPhone)</strong>
                </li>
              </ul>
            </div>

            {/* 2.8 Flexible / Multi-Session & Multi-Tier OT */}
            <div
              className="space-y-2 rounded-2xl border p-4 text-xs sm:p-5"
              style={cardStyle}
            >
              <h3 className="text-sm font-bold">
                2.8 โหมดเวลายืดหยุ่น / หลายรอบ (Flexible) และแท็บตรวจสอบ OT หลายอัตรา
                (1.5x / 1.0x–2.0x / 3.0x)
              </h3>
              <ul
                className="list-disc space-y-1 pl-5"
                style={{ color: token.colorTextSecondary }}
              >
                <li>
                  <strong style={{ color: token.colorText }}>
                    ตั้งค่าโหมดพนักงาน:
                  </strong>{" "}
                  HR/Admin กำหนดในหน้า <strong>พนักงาน → แก้ไข</strong> ได้ 2
                  โหมดคือ <code>STANDARD (ออฟฟิศ 08:30–17:30)</code> และ{" "}
                  <code>FLEXIBLE (หน้างาน/Shipping หลายรอบ)</code>
                </li>
                <li>
                  <strong style={{ color: token.colorText }}>
                    การทำงานหลายรอบในวันเดียว:
                  </strong>{" "}
                  พนักงานโหมด <code>FLEXIBLE</code> กดปุ่ม{" "}
                  <strong>&quot;เริ่มงาน (รอบ 1)&quot; → &quot;หยุดพัก / เลิกงาน&quot; → &quot;เริ่มรอบที่ 2&quot;</strong>{" "}
                  ได้ไม่จำกัดรอบ ระบบรวมชั่วโมงจริงทุกช่วงโดยไม่หักพักกลางวันอัตโนมัติ
                </li>
                <li>
                  <strong style={{ color: token.colorText }}>
                    เกณฑ์ครบ 8 ชม. &amp; OT หลายอัตรา:
                  </strong>{" "}
                  จ.–ศ. ครบ 8 ชม.แรก = ปกติ, เกิน 8 ชม. = <strong>OT 1.5x</strong> •
                  เสาร์ ครบ 4 ชม.แรก = ปกติ, เกิน 4 ชม. = <strong>OT 1.5x</strong> •
                  อาทิตย์/วันหยุดบริษัท 8 ชม.แรก ={" "}
                  <strong>OT วันหยุด (1.0x/2.0x)</strong>, เกิน 8 ชม. ={" "}
                  <strong>OT วันหยุด 3.0x</strong>
                </li>
                <li>
                  <strong style={{ color: token.colorText }}>
                    HR ตรวจสอบและปรับแก้ยอด OT:
                  </strong>{" "}
                  ไปที่{" "}
                  <strong>
                    ประวัติลงเวลาพนักงาน → แท็บ &quot;ตรวจสอบ OT (1.5x / 3.0x)&quot;
                  </strong>{" "}
                  เพื่อยืนยันหรือปรับแก้ยอดพร้อม Audit Log ก่อน Export Excel
                </li>
              </ul>
            </div>

            {/* 2.9 Field Tracker Admin & Route Map */}
            <div
              className="space-y-2 rounded-2xl border p-4 text-xs sm:p-5"
              style={cardStyle}
            >
              <h3 className="text-sm font-bold">
                2.9 การติดตามงานออกนอกพื้นที่ แผนที่เส้นทาง และจัดการประเภทงาน
                (/operations/field-tracker)
              </h3>
              <ul
                className="list-disc space-y-1 pl-5"
                style={{ color: token.colorTextSecondary }}
              >
                <li>
                  <strong style={{ color: token.colorText }}>
                    แผนที่เส้นทาง (Leaflet Map):
                  </strong>{" "}
                  เลือกวันที่และดูเส้นทางของ <strong>ทุกคนพร้อมกัน (ALL)</strong> หรือเลือกดูรายบุคคล
                  ระบบปักหมุดเรียงลำดับ <code>1, 2, 3...</code> พร้อมลากเส้นตามถนนจริง (OpenRouteService / HeiGIT)
                  หรือเส้นประเชื่อมจุดอัตโนมัติ และคลิกที่หมุดเพื่อเปิดดูรูปถ่ายหลักฐานพร้อมซูมได้
                </li>
                <li>
                  <strong style={{ color: token.colorText }}>
                    ขอบเขตการมองเห็นตามสิทธิ์ (RBAC):
                  </strong>{" "}
                  <code>MANAGER</code> เห็นเฉพาะพนักงานในแผนกของตนเอง •{" "}
                  <code>ADMIN / SUPER_ADMIN</code> เห็นทุกแผนกและจัดการประเภทงานได้
                </li>
                <li>
                  <strong style={{ color: token.colorText }}>
                    จัดการประเภทงาน:
                  </strong>{" "}
                  กดปุ่ม <strong>&quot;จัดการประเภทงาน&quot;</strong> มุมขวาบน เพื่อเพิ่ม แก้ไขชื่อ
                  เปลี่ยนสีป้าย หรือปิดใช้งานตัวเลือกที่แสดงบนมือถือพนักงาน (มีค่าเริ่มต้นให้แล้ว 11 ประเภท)
                </li>
                <li>
                  <strong style={{ color: token.colorText }}>
                    ส่งออกรายงาน (Export):
                  </strong>{" "}
                  กดปุ่ม <strong>&quot;ส่งออกรายงาน&quot;</strong> เลือกช่วงวันที่ แล้วดาวน์โหลดเป็น{" "}
                  <strong>Excel (.xlsx)</strong> หรือ <strong>CSV</strong> สรุปเวลาออก-กลับ รวมเวลารอบวิ่ง
                  และรายละเอียดจุดแวะทุกจุด
                </li>
              </ul>
            </div>
          </section>
        )}

        <footer
          className="flex items-center justify-center gap-1.5 border-t pt-3 text-center text-xs"
          style={{
            borderColor: token.colorBorderSecondary,
            color: token.colorTextSecondary,
          }}
        >
          <CheckCircleOutlined style={{ color: token.colorSuccess }} />
          <span>
            Employee Platform • Smart Attendance User Manual (STAFF &amp; MANAGER)
          </span>
        </footer>
      </div>
    </div>
  );
}
