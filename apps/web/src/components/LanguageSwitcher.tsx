import { GlobalOutlined } from "@ant-design/icons";
import { Button, Dropdown, Tooltip, type MenuProps } from "antd";
import { useT, type AppLanguage } from "../i18n";

export function LanguageSwitcher() {
  const { lang, setLanguage, t } = useT();

  const items: MenuProps["items"] = [
    {
      key: "th",
      label: "ไทย (TH)",
      onClick: () => setLanguage("th" as AppLanguage),
    },
    {
      key: "en",
      label: "English (EN)",
      onClick: () => setLanguage("en" as AppLanguage),
    },
  ];

  return (
    <Dropdown
      menu={{
        items,
        selectable: true,
        selectedKeys: [lang],
      }}
      trigger={["click"]}
    >
      <Tooltip title={t("common.language")}>
        <Button
          type="text"
          icon={<GlobalOutlined />}
          aria-label="Switch language"
        >
          <span className="text-xs font-semibold uppercase">{lang}</span>
        </Button>
      </Tooltip>
    </Dropdown>
  );
}
