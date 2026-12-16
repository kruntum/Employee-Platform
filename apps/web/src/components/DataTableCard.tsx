import { Card, Table } from "antd";
import type { TableProps } from "antd";
import type { ReactNode } from "react";
import { useT } from "../i18n";
import { useUiStore } from "../stores/ui.store";

export interface DataTableCardProps<T extends object>
  extends Omit<TableProps<T>, "size"> {
  toolbar?: ReactNode;
}

/**
 * Reusable full-height Enterprise Data Table Card:
 * - Fills remaining viewport height with zero outer scrollbar (.ep-table-fill)
 * - Uses global token-driven tableDensity from Zustand (never hardcoded)
 * - Single-line cells (.ep-table) with horizontal + internal vertical scroll
 * - Standard pagination defaults (showSizeChanger + showTotal) when pagination is enabled
 */
export function DataTableCard<T extends object>({
  toolbar,
  className,
  scroll,
  pagination,
  ...tableProps
}: DataTableCardProps<T>) {
  const tableDensity = useUiStore((s) => s.tableDensity);
  const { t } = useT();

  const mergedPagination: TableProps<T>["pagination"] =
    pagination === false
      ? false
      : {
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50, 100],
          showTotal: (total, range) =>
            t("common.totalItems", {
              start: range[0],
              end: range[1],
              total,
            }),
          ...(typeof pagination === "object" ? pagination : {}),
        };

  return (
    <Card
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
      styles={{
        body: {
          display: "flex",
          flexDirection: "column",
          flex: 1,
          minHeight: 0,
          overflow: "hidden",
        },
      }}
    >
      {toolbar && (
        <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
          {toolbar}
        </div>
      )}

      <div className="ep-table-fill">
        <Table<T>
          className={className ? `ep-table ${className}` : "ep-table"}
          size={tableDensity}
          scroll={{ x: "max-content", y: 1, ...scroll }}
          pagination={mergedPagination}
          {...tableProps}
        />
      </div>
    </Card>
  );
}
