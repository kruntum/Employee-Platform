import { create } from "zustand";
import { persist } from "zustand/middleware";

export type TableDensity = "small" | "middle" | "large";
export type AppLanguage = "th" | "en";
export type ThemeMode = "light" | "dark";

interface UiState {
  sidebarCollapsed: boolean;
  tableDensity: TableDensity;
  language: AppLanguage;
  themeMode: ThemeMode;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setTableDensity: (density: TableDensity) => void;
  setLanguage: (language: AppLanguage) => void;
  setThemeMode: (mode: ThemeMode) => void;
  toggleThemeMode: () => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      tableDensity: "small",
      language: "th",
      themeMode: "light",
      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setTableDensity: (tableDensity) => set({ tableDensity }),
      setLanguage: (language) => set({ language }),
      setThemeMode: (themeMode) => set({ themeMode }),
      toggleThemeMode: () =>
        set((state) => ({
          themeMode: state.themeMode === "dark" ? "light" : "dark",
        })),
    }),
    {
      name: "employee-platform-ui",
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        tableDensity: state.tableDensity,
        language: state.language,
        themeMode: state.themeMode,
      }),
    }
  )
);
