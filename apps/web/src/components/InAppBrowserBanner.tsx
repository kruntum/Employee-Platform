import {
  CloseOutlined,
  CopyOutlined,
  ExclamationCircleOutlined,
} from "@ant-design/icons";
import { Button, message, theme } from "antd";
import { useMemo, useState } from "react";
import { detectInAppBrowser } from "../features/attendance/device";
import { useT } from "../i18n";

const DISMISS_KEY = "ep_inapp_banner_dismissed";

export function InAppBrowserBanner({ compact = false }: { compact?: boolean }) {
  const { token } = theme.useToken();
  const { bi } = useT();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  const info = useMemo(() => detectInAppBrowser(), []);

  if (!info.isInApp || !info.appName || dismissed) {
    return null;
  }

  const targetBrowser = info.isIOS ? "Safari" : "Chrome";

  const instructionTh =
    info.appName === "WeChat"
      ? `คุณกำลังเปิดผ่าน WeChat กรุณากดปุ่ม ••• มุมขวาบน แล้วเลือก "เปิดในเบราว์เซอร์ (${targetBrowser})" เพื่อให้กล้อง, GPS และติดตั้งแอปทำงานได้สมบูรณ์`
      : info.appName === "LINE"
        ? `คุณกำลังเปิดผ่าน LINE กรุณากดปุ่ม ⋮ หรือปุ่มแชร์มุมขวาล่าง แล้วเลือก "เปิดในเบราว์เซอร์เริ่มต้น (${targetBrowser})" เพื่อให้กล้องและ GPS ทำงานได้สมบูรณ์`
        : `คุณกำลังเปิดผ่าน ${info.appName} กรุณากดปุ่ม ••• มุมขวาบน แล้วเลือก "เปิดในเบราว์เซอร์ภายนอก (${targetBrowser})" เพื่อให้กล้องและ GPS ทำงานได้สมบูรณ์`;

  const instructionEn =
    info.appName === "WeChat"
      ? `Opened inside WeChat. Tap ••• at the top-right and choose "Open in Browser (${targetBrowser})" so Camera, GPS, and PWA install work properly.`
      : info.appName === "LINE"
        ? `Opened inside LINE. Tap ⋮ or Share at the bottom-right and choose "Open in default browser (${targetBrowser})" so Camera and GPS work properly.`
        : `Opened inside ${info.appName}. Tap ••• at the top-right and choose "Open in external browser (${targetBrowser})" so Camera and GPS work properly.`;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      void message.success(
        bi(
          `คัดลอกลิงก์แล้ว — นำไปวางใน ${targetBrowser} ได้เลย`,
          `Link copied — paste it into ${targetBrowser}`
        )
      );
    } catch {
      void message.info(window.location.href);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Ignore storage error
    }
  };

  return (
    <div
      className={compact ? "mb-4 rounded-xl border p-3" : "shrink-0 border-b px-3.5 py-2.5"}
      style={{
        backgroundColor: token.colorWarningBg,
        borderColor: token.colorWarningBorder,
        color: token.colorText,
      }}
    >
      <div className="flex items-start gap-2.5">
        <ExclamationCircleOutlined
          className="mt-0.5 shrink-0 text-base"
          style={{ color: token.colorWarning }}
        />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold">
            {bi(
              `แนะนำให้เปิดด้วย ${targetBrowser} (ตรวจพบเปิดผ่าน ${info.appName})`,
              `Open in ${targetBrowser} recommended (${info.appName} in-app browser)`
            )}
          </div>
          <div
            className="mt-0.5 text-xs leading-relaxed"
            style={{ color: token.colorTextSecondary }}
          >
            {bi(instructionTh, instructionEn)}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button
              size="small"
              type="primary"
              icon={<CopyOutlined />}
              onClick={() => void handleCopyUrl()}
            >
              {bi("คัดลอกลิงก์", "Copy Link")}
            </Button>
          </div>
        </div>
        <Button
          type="text"
          size="small"
          icon={<CloseOutlined />}
          aria-label={bi("ปิด", "Dismiss")}
          onClick={handleDismiss}
        />
      </div>
    </div>
  );
}
