import { StyleProvider } from "@ant-design/cssinjs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App as AntdApp, ConfigProvider, theme } from "antd";
import enUS from "antd/locale/en_US";
import thTH from "antd/locale/th_TH";
import dayjs from "dayjs";
import "dayjs/locale/en";
import "dayjs/locale/th";
import { useEffect, type ReactNode } from "react";
import { useUiStore, type TableDensity } from "../stores/ui.store";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

const DENSITY_TOKENS: Record<
  TableDensity,
  { cardPadding: number; headerHeight: number; borderRadius: number }
> = {
  small: { cardPadding: 12, headerHeight: 48, borderRadius: 6 },
  middle: { cardPadding: 16, headerHeight: 56, borderRadius: 6 },
  large: { cardPadding: 24, headerHeight: 64, borderRadius: 8 },
};

interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  const tableDensity = useUiStore((s) => s.tableDensity);
  const language = useUiStore((s) => s.language);
  const themeMode = useUiStore((s) => s.themeMode);
  const tokens = DENSITY_TOKENS[tableDensity];
  const isCompact = tableDensity === "small";
  const isDark = themeMode === "dark";

  useEffect(() => {
    dayjs.locale(language);
    document.documentElement.lang = language;
    document.title =
      language === "th" ? "แพลทฟอร์มพนักงาน" : "Employee Platform";
  }, [language]);

  useEffect(() => {
    document.documentElement.dataset.theme = themeMode;
    document.documentElement.style.colorScheme = themeMode;
  }, [themeMode]);

  const algorithm = isCompact
    ? [isDark ? theme.darkAlgorithm : theme.defaultAlgorithm, theme.compactAlgorithm]
    : isDark
      ? theme.darkAlgorithm
      : theme.defaultAlgorithm;

  return (
    <StyleProvider layer>
      <ConfigProvider
        locale={language === "th" ? thTH : enUS}
        componentSize={isCompact ? "small" : tableDensity}
        theme={{
          algorithm,
          token: {
            colorPrimary: "#1677ff",
            borderRadius: tokens.borderRadius,
          },
          components: {
            Card: {
              bodyPadding: tokens.cardPadding,
              headerPadding: tokens.cardPadding,
            },
            Layout: {
              headerHeight: tokens.headerHeight,
            },
          },
        }}
      >
        <AntdApp>
          <QueryClientProvider client={queryClient}>
            {children}
          </QueryClientProvider>
        </AntdApp>
      </ConfigProvider>
    </StyleProvider>
  );
}
