import {
  BookOutlined,
  DesktopOutlined,
  LogoutOutlined,
  MobileOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import { Button, Tag, Typography, theme } from "antd";
import { useState } from "react";
import { useNavigate } from "react-router";
import { PwaInstallGuideModal } from "../../components/PwaInstallBanner";
import { setPreferDesktopView } from "../../features/attendance/device";
import {
  useCurrentUserQuery,
  useLogoutMutation,
} from "../../features/auth/useAuth";
import { useT } from "../../i18n";

const { Text } = Typography;

export function MobileAccountPage() {
  const { token } = theme.useToken();
  const { t, bi } = useT();
  const navigate = useNavigate();
  const { data: me } = useCurrentUserQuery();
  const logoutMutation = useLogoutMutation();
  const [guideOpen, setGuideOpen] = useState(false);

  const user = me?.user;

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between p-3.5">
      <div className="space-y-3 overflow-y-auto">
        <div
          className="rounded-xl border p-4"
          style={{
            backgroundColor: token.colorBgContainer,
            borderColor: token.colorBorderSecondary,
          }}
        >
          <div className="text-base font-bold">{user?.name}</div>
          <div
            className="mt-0.5 text-xs"
            style={{ color: token.colorTextSecondary }}
          >
            @{user?.username}
            {user?.employeeProfile?.employeeCode
              ? ` • ${user.employeeProfile.employeeCode}`
              : ""}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(user?.roles ?? []).map((r) => (
              <Tag key={r.id} color="blue">
                {r.code}
              </Tag>
            ))}
          </div>
        </div>

        <div
          className="flex items-center justify-between rounded-xl border p-3.5"
          style={{
            backgroundColor: token.colorBgContainer,
            borderColor: token.colorBorderSecondary,
          }}
        >
          <div className="flex items-center gap-2.5">
            <SafetyCertificateOutlined
              className="text-lg"
              style={{ color: token.colorSuccess }}
            />
            <div>
              <div className="text-xs font-semibold">
                {t("att.account.persistentTitle")}
              </div>
              <Text type="secondary" className="text-xs">
                HttpOnly Cookie • Auto-renew
              </Text>
            </div>
          </div>
          <Tag color="success">{t("att.account.persistentBadge")}</Tag>
        </div>

        <button
          type="button"
          onClick={() => {
            setPreferDesktopView(true);
            navigate("/");
          }}
          className="flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition-colors"
          style={{
            backgroundColor: token.colorBgContainer,
            borderColor: token.colorBorderSecondary,
          }}
        >
          <div className="flex items-center gap-2.5">
            <DesktopOutlined
              className="text-lg"
              style={{ color: token.colorPrimary }}
            />
            <div>
              <div className="text-xs font-semibold">
                {t("att.account.switchDesktop")}
              </div>
              <Text type="secondary" className="text-xs">
                {t("att.account.switchDesktopSub")}
              </Text>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setGuideOpen(true)}
          className="flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition-colors"
          style={{
            backgroundColor: token.colorBgContainer,
            borderColor: token.colorBorderSecondary,
          }}
        >
          <div className="flex items-center gap-2.5">
            <MobileOutlined
              className="text-lg"
              style={{ color: token.colorPrimary }}
            />
            <div>
              <div className="text-xs font-semibold">
                {t("att.pwa.guideTitle")}
              </div>
              <Text type="secondary" className="text-xs">
                {bi("Android Chrome / iPhone Safari", "Android Chrome / iPhone Safari")}
              </Text>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            window.open("/manual.html?section=staff", "_blank", "noopener,noreferrer")
          }
          className="flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition-colors"
          style={{
            backgroundColor: token.colorBgContainer,
            borderColor: token.colorBorderSecondary,
          }}
        >
          <div className="flex items-center gap-2.5">
            <BookOutlined
              className="text-lg"
              style={{ color: token.colorPrimary }}
            />
            <div>
              <div className="text-xs font-semibold">
                {bi("คู่มือการใช้งานระบบ", "User Manual")}
              </div>
              <Text type="secondary" className="text-xs">
                {bi("วิธีลงเวลา ยื่นใบลา และติดตั้งแอป", "Check-in, leave & PWA guide")}
              </Text>
            </div>
          </div>
        </button>
      </div>

      <Button
        danger
        size="large"
        block
        icon={<LogoutOutlined />}
        loading={logoutMutation.isPending}
        onClick={async () => {
          await logoutMutation.mutateAsync();
          navigate("/login", { replace: true });
        }}
        style={{ borderRadius: 12 }}
      >
        {t("nav.signOut")}
      </Button>

      <PwaInstallGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
      />
    </div>
  );
}
