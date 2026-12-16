import { MoonOutlined, SunOutlined } from "@ant-design/icons";
import { Button, Tooltip } from "antd";
import { useT } from "../i18n";
import { useUiStore } from "../stores/ui.store";

export function ThemeSwitcher() {
  const themeMode = useUiStore((s) => s.themeMode);
  const toggleThemeMode = useUiStore((s) => s.toggleThemeMode);
  const { bi } = useT();
  const isDark = themeMode === "dark";

  return (
    <Tooltip
      title={
        isDark
          ? bi("สลับเป็นโหมดสว่าง (Light Mode)", "Switch to Light Mode")
          : bi("สลับเป็นโหมดมืด (Dark Mode)", "Switch to Dark Mode")
      }
    >
      <Button
        type="text"
        icon={isDark ? <SunOutlined /> : <MoonOutlined />}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        onClick={toggleThemeMode}
      />
    </Tooltip>
  );
}
