import {
  CloseOutlined,
  DownloadOutlined,
  MobileOutlined,
  ShareAltOutlined,
} from "@ant-design/icons";
import { Button, Modal, Steps, Typography, theme } from "antd";
import { useState } from "react";
import { usePwaInstall } from "../features/attendance/usePwaInstall";
import { useT } from "../i18n";

const { Text } = Typography;

interface PwaInstallGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function PwaInstallGuideModal({
  open,
  onClose,
}: PwaInstallGuideModalProps) {
  const { t, bi } = useT();
  const { platform, canPromptNative, promptInstall } = usePwaInstall();

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={[
        canPromptNative ? (
          <Button
            key="install"
            type="primary"
            icon={<DownloadOutlined />}
            onClick={async () => {
              const ok = await promptInstall();
              if (ok) onClose();
            }}
          >
            {t("att.pwa.installBtn")}
          </Button>
        ) : null,
        <Button key="close" onClick={onClose}>
          {t("common.close")}
        </Button>,
      ]}
      title={t("att.pwa.guideTitle")}
    >
      {platform === "ios" ? (
        <div className="space-y-3 pt-2">
          <Text type="secondary" className="block text-xs">
            {bi(
              "สำหรับ iPhone / iPad (เปิดด้วย Safari) ทำตาม 3 ขั้นตอนสั้นๆ เพื่อเพิ่มแอปลงหน้าจอโฮม:",
              "For iPhone / iPad (using Safari), follow 3 quick steps to add to your Home Screen:"
            )}
          </Text>
          <Steps
            orientation="vertical"
            size="small"
            current={-1}
            items={[
              {
                title: bi("1. แตะปุ่มแชร์ (Share)", "1. Tap the Share button"),
                description: bi(
                  "แตะไอคอนสี่เหลี่ยมที่มีลูกศรชี้ขึ้นตรงแถบด้านล่างของ Safari",
                  "Tap the square icon with an upward arrow in Safari's bottom bar"
                ),
              },
              {
                title: bi(
                  "2. เลือก \"เพิ่มไปยังหน้าจอโฮม\"",
                  "2. Choose \"Add to Home Screen\""
                ),
                description: bi(
                  "เลื่อนเมนูลงเล็กน้อยแล้วแตะ เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)",
                  "Scroll down slightly and tap Add to Home Screen"
                ),
              },
              {
                title: bi("3. แตะ \"เพิ่ม (Add)\"", "3. Tap \"Add\""),
                description: bi(
                  "ไอคอนแอปจะปรากฏบนหน้าจอโฮม สามารถเปิดใช้งานและลงเวลาได้ทันที",
                  "The app icon will appear on your Home Screen for one-tap access"
                ),
              },
            ]}
          />
        </div>
      ) : (
        <div className="space-y-3 pt-2">
          <Text type="secondary" className="block text-xs">
            {bi(
              "สำหรับ Android (Chrome) คุณสามารถติดตั้งแอปลงหน้าจอหลักเพื่อเข้าใช้งานแบบเต็มจอได้ทันที:",
              "For Android (Chrome), install the app to your Home Screen for full-screen access:"
            )}
          </Text>
          <Steps
            orientation="vertical"
            size="small"
            current={-1}
            items={[
              {
                title: bi(
                  "1. กดปุ่ม \"ติดตั้ง\" หรือเมนู ⋮ มุมขวาบน",
                  "1. Tap \"Install\" or the ⋮ menu"
                ),
                description: bi(
                  "เลือก \"ติดตั้งแอป (Install app)\" หรือ \"เพิ่มลงในหน้าจอหลัก\"",
                  "Select \"Install app\" or \"Add to Home screen\""
                ),
              },
              {
                title: bi("2. ยืนยันการติดตั้ง", "2. Confirm installation"),
                description: bi(
                  "เปิดใช้งานจากหน้าจอหลักได้ทันทีโดยไม่ต้องกรอกรหัสผ่านใหม่ทุกครั้ง",
                  "Launch directly from your Home Screen with persistent login"
                ),
              },
            ]}
          />
        </div>
      )}
    </Modal>
  );
}

export function PwaInstallBanner() {
  const { token } = theme.useToken();
  const { t } = useT();
  const { platform, canPromptNative, showBanner, promptInstall, dismissBanner } =
    usePwaInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (!showBanner) return null;

  return (
    <>
      <div
        className="mx-3 mt-2 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
        style={{
          backgroundColor: token.colorInfoBg,
          borderColor: token.colorInfoBorder,
          color: token.colorText,
        }}
      >
        <div className="flex min-w-0 items-center gap-2">
          {platform === "ios" ? (
            <ShareAltOutlined
              className="shrink-0"
              style={{ color: token.colorPrimary }}
            />
          ) : (
            <MobileOutlined
              className="shrink-0"
              style={{ color: token.colorPrimary }}
            />
          )}
          <span className="truncate font-medium">
            {platform === "ios"
              ? t("att.pwa.installIos")
              : t("att.pwa.installAndroid")}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {canPromptNative ? (
            <Button
              size="small"
              type="primary"
              onClick={() => void promptInstall()}
            >
              {t("att.pwa.installBtn")}
            </Button>
          ) : (
            <Button
              size="small"
              type="primary"
              onClick={() => setGuideOpen(true)}
            >
              {t("att.pwa.installBtn")}
            </Button>
          )}
          <Button
            size="small"
            type="text"
            aria-label="Dismiss install banner"
            icon={<CloseOutlined />}
            onClick={dismissBanner}
          />
        </div>
      </div>

      <PwaInstallGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
      />
    </>
  );
}
