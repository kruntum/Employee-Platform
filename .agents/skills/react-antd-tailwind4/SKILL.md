---
name: react-antd-tailwind4
description: >-
  Frontend conventions for React 19, Vite, Ant Design v6, Tailwind CSS 4,
  React Router, TanStack Query, and Zustand in apps/web. Use when building pages,
  layouts, forms, tables, or styling components.
---

# React 19 + Ant Design v6 + Tailwind CSS 4 Guide

## 1. Ant Design v6 + Tailwind CSS 4 Layer Order

Tailwind CSS 4 uses native CSS cascade layers. To prevent specificity conflicts with Ant Design without `!important`:

1. In `apps/web/src/styles/index.css`, declare the layer order **before** importing Tailwind:
   ```css
   @layer theme, base, antd, components, utilities;

   @import "tailwindcss/theme.css" layer(theme);
   @import "tailwindcss/preflight.css" layer(base);
   @import "tailwindcss/utilities.css" layer(utilities);
   ```
2. In `apps/web/src/app/providers.tsx`, wrap `<ConfigProvider>` with `<StyleProvider layer>` from `@ant-design/cssinjs`.
3. Do **NOT** install `@ant-design/v5-patch-for-react-19` — Ant Design v6 natively supports React 19.

## 2. Compact-First Enterprise Design System (Token-Driven, Never Hardcoded)

- **Default UI density is `Compact` (`small`)**, controlled centrally via Zustand (`useUiStore((s) => s.tableDensity)`) and persisted in `localStorage` (`employee-platform-ui`). Users can switch between `Compact` (`small`), `Standard` (`middle`), and `Comfortable` (`large`) from the Top Header density menu.
- **`apps/web/src/app/providers.tsx`** applies `theme.compactAlgorithm`, `componentSize`, `Card.bodyPadding`, and `Layout.headerHeight` dynamically from `tableDensity`.
- **`apps/web/src/layouts/AppShellLayout.tsx`** applies viewport-locked shell (`h-screen overflow-hidden`), density-driven `<Content>` padding (`p-3` in Compact, `p-4` in Standard, `p-6` in Comfortable), and Accordion + Auto-close domain-grouped Sidebar navigation.
- **Never hardcode** `size="middle"`, `size="small"`, or fixed pixel scroll heights (`calc(100vh - 360px)`) on individual pages — always read `tableDensity` from `useUiStore` and use the Flex-Fill Table pattern.

## 3. Ant Design-First & Reusable Component Rules (DRY)

- **Ant Design-First:** Always use official Ant Design components (`DatePicker`, `RangePicker`, `Select`, `Modal`, `Drawer`, `Table`, `Switch`, `Tag`, `Form`, `Descriptions`, `Breadcrumb`, `Popover`, `Tooltip`) instead of native HTML controls (`<input type="date">`, `<select>`, `<dialog>`, `<table>`). Use Tailwind CSS 4 strictly for layout, spacing, and responsive alignment.
- **Reuse before duplicating (Rule of 2–3):** Before repeating a UI pattern across pages, check or extract a shared component in `apps/web/src/components/`:
  - `<PageHeader title subtitle extra />` — standard page heading row.
  - `<DataTableCard<T> toolbar={...} ...tableProps />` — full-height Flex-Fill Table Card with global `tableDensity`, `.ep-table` single-line cells, `scroll={{ x: "max-content", y: 1 }}`, and standard pagination (`showSizeChanger` + `showTotal`).
  - `<CodeTag>` — standardized monospace Ant Design `<Tag>` for codes, usernames, and permission keys (never mix `<Typography.Text code>` with `<Tag>`).
  - `<UserAccessDrawer />` — reusable RBAC role & override editor.
  - `<ProtectedRoute />` / `<GuestOnlyRoute />` — auth & permission route guards.

## 4. Flex-Fill Single-Line Tables (Zero Double Scrollbars)

Every list/table page must use `<PageHeader>` + `<DataTableCard>` inside `<div className="flex h-full min-h-0 flex-col gap-3">`:
- Long text columns (`Summary`, `Description`) use explicit `width` + `ellipsis: { showTitle: true }`.
- Pin the `Actions` / `Details` column with `fixed: "right"`.

## 5. State Management Boundaries

- **TanStack Query (`@tanstack/react-query`)**: All server state (API data fetching, caching, mutations, invalidation).
- **Zustand (`zustand`)**: Client/UI state only (sidebar collapsed state, UI density preference, active UI controls). Never store auth tokens in `localStorage`.

## 5. Permission-Aware UI

- Hide or disable navigation items, entire sidebar groups, and action buttons based on effective permissions from `/api/me`.
- Remember: UI gating is UX only; the backend enforces every permission check.

## 6. Bilingual UI Standard (Thai Default + English — MANDATORY)

- **Thai (`th`) is the primary/default language** (`useUiStore((s) => s.language)` defaults to `"th"`, persisted in `localStorage` under `employee-platform-ui`). Users can switch between `TH` and `EN` at any time via `<LanguageSwitcher />` in the Top Header or Login page without reloading.
- `apps/web/src/app/providers.tsx` automatically synchronizes Ant Design `ConfigProvider` (`thTH` / `enUS`), `dayjs.locale(...)`, and `<html lang="...">`.
- **Mandatory rule for every new module, page, drawer, modal, or component**:
  - **Never hardcode single-language UI strings.**
  - Always use `useT()` from `apps/web/src/i18n`:
    - Add shared/navigation/domain keys to BOTH `apps/web/src/i18n/th.ts` and `apps/web/src/i18n/en.ts` (TypeScript enforces key parity via `Record<TranslationKey, string>`).
    - Use `t("key")` or `bi("ข้อความภาษาไทย", "English text")` for all titles, subtitles, sidebar items, breadcrumbs, table column headers, buttons, form labels, placeholders, validation messages, status tags, alerts, and toast notifications.
  - Keep user-entered business data (employee names, codes, notes, descriptions) untouched — translate UI chrome and lookup/status labels only.
