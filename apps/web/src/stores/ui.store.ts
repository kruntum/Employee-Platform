import { create } from "zustand";
import { persist } from "zustand/middleware";

export type TableDensity = "small" | "middle" | "large";

interface UiState {
  sidebarCollapsed: boolean;
  tableDensity: TableDensity;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setTableDensity: (density: TableDensity) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      tableDensity: "small",
      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setTableDensity: (tableDensity) => set({ tableDensity }),
    }),
    {
      name: "employee-platform-ui",
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        tableDensity: state.tableDensity,
      }),
    }
  )
);
