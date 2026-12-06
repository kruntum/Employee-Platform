import { StyleProvider } from "@ant-design/cssinjs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App as AntdApp, ConfigProvider, theme } from "antd";
import type { ReactNode } from "react";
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
  const tokens = DENSITY_TOKENS[tableDensity];
  const isCompact = tableDensity === "small";

  return (
    <StyleProvider layer>
      <ConfigProvider
        componentSize={isCompact ? "small" : tableDensity}
        theme={{
          algorithm: isCompact ? theme.compactAlgorithm : theme.defaultAlgorithm,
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
