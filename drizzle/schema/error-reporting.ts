import {
  boolean,
  date,
  index,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { departments, employeeProfiles, positions } from "./organization";

export const exportJobSourceEnum = pgEnum("export_job_source", [
  "MANUAL",
  "IMPORT_CSV",
  "IMPORT_EXCEL",
]);

export const exportJobCompletenessEnum = pgEnum("export_job_completeness", [
  "COMPLETE",
  "PARTIAL_LEGACY",
  "ERROR_ONLY_PLACEHOLDER",
]);

export const responsiblePartyTypeEnum = pgEnum("responsible_party_type", [
  "COMPANY_CUSTOMS",
  "OTHER_DEPARTMENT",
  "CUSTOMER",
  "EXTERNAL_CUSTOMS",
  "OTHER",
]);

export const errorReportStatusEnum = pgEnum("error_report_status", [
  "OPEN",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
]);

/**
 * Standardized Export Document Types (e.g. Commercial Invoice, Packing List, B/L, Customs Declaration).
 */
export const errorDocumentTypes = pgTable(
  "error_document_types",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 32 }).notNull().unique(),
    name: varchar("name", { length: 120 }).notNull().unique(),
    description: text("description"),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("error_document_types_active_idx").on(table.isActive)]
);

/**
 * Standardized Error Cost Categories (e.g. Customs Fine, Document Amendment, Demurrage).
 */
export const errorCostTypes = pgTable(
  "error_cost_types",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 32 }).notNull().unique(),
    name: varchar("name", { length: 120 }).notNull().unique(),
    description: text("description"),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("error_cost_types_active_idx").on(table.isActive)]
);

/**
 * Export Jobs (denominator for error rate analysis).
 * One row represents one export job unit counted by the company (never keyed solely by invoiceNo).
 */
export const exportJobs = pgTable(
  "export_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    jobCode: varchar("job_code", { length: 80 }).notNull().unique(),
    exportDate: date("export_date").notNull(),
    invoiceNo: varchar("invoice_no", { length: 100 }).notNull(),
    containerNo: varchar("container_no", { length: 100 }),
    shipmentRef: varchar("shipment_ref", { length: 100 }),
    documentTypeId: uuid("document_type_id").references(
      () => errorDocumentTypes.id,
      { onDelete: "restrict" }
    ),
    operatorDepartmentId: uuid("operator_department_id").references(
      () => departments.id,
      { onDelete: "restrict" }
    ),
    operatorEmployeeId: uuid("operator_employee_id").references(
      () => employeeProfiles.id,
      { onDelete: "restrict" }
    ),
    /** Snapshot of operator's position at the time of the job for accurate historical reporting. */
    operatorPositionId: uuid("operator_position_id").references(
      () => positions.id,
      { onDelete: "restrict" }
    ),
    source: exportJobSourceEnum("source").default("MANUAL").notNull(),
    dataCompleteness: exportJobCompletenessEnum("data_completeness")
      .default("COMPLETE")
      .notNull(),
    rawImportData: jsonb("raw_import_data").$type<Record<string, unknown>>(),
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    updatedBy: text("updated_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("export_jobs_export_date_idx").on(table.exportDate),
    index("export_jobs_invoice_idx").on(table.invoiceNo),
    index("export_jobs_container_idx").on(table.containerNo),
    index("export_jobs_operator_dept_idx").on(table.operatorDepartmentId),
    index("export_jobs_operator_emp_idx").on(table.operatorEmployeeId),
    index("export_jobs_completeness_idx").on(table.dataCompleteness),
  ]
);

/**
 * Error Reports linked to an Export Job.
 * Separates job operator (on export_jobs) from primary responsible party (on error_reports).
 */
export const errorReports = pgTable(
  "error_reports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    exportJobId: uuid("export_job_id")
      .notNull()
      .references(() => exportJobs.id, { onDelete: "restrict" }),
    reportedDate: date("reported_date").notNull(),
    reporterEmployeeId: uuid("reporter_employee_id").references(
      () => employeeProfiles.id,
      { onDelete: "set null" }
    ),
    reporterExternalName: varchar("reporter_external_name", { length: 150 }),
    responsiblePartyType: responsiblePartyTypeEnum(
      "responsible_party_type"
    ).notNull(),
    responsibleDepartmentId: uuid("responsible_department_id").references(
      () => departments.id,
      { onDelete: "restrict" }
    ),
    responsibleEmployeeId: uuid("responsible_employee_id").references(
      () => employeeProfiles.id,
      { onDelete: "restrict" }
    ),
    /** Snapshot of responsible employee's position at report time for historical accuracy. */
    responsiblePositionId: uuid("responsible_position_id").references(
      () => positions.id,
      { onDelete: "restrict" }
    ),
    responsibleExternalName: varchar("responsible_external_name", {
      length: 150,
    }),
    documentTypeId: uuid("document_type_id")
      .notNull()
      .references(() => errorDocumentTypes.id, { onDelete: "restrict" }),
    errorSummary: varchar("error_summary", { length: 255 }).notNull(),
    errorDescription: text("error_description"),
    correctiveAction: text("corrective_action"),
    status: errorReportStatusEnum("status").default("OPEN").notNull(),
    rawImportData: jsonb("raw_import_data").$type<Record<string, unknown>>(),
    importFingerprint: varchar("import_fingerprint", { length: 128 }).unique(),
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    updatedBy: text("updated_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("error_reports_export_job_idx").on(table.exportJobId),
    index("error_reports_reported_date_idx").on(table.reportedDate),
    index("error_reports_party_type_idx").on(table.responsiblePartyType),
    index("error_reports_resp_dept_idx").on(table.responsibleDepartmentId),
    index("error_reports_resp_emp_idx").on(table.responsibleEmployeeId),
    index("error_reports_doc_type_idx").on(table.documentTypeId),
    index("error_reports_status_idx").on(table.status),
  ]
);

/**
 * Multi-item Error Costs attached to an Error Report.
 * No rows when there is no cost. `amount` is nullable when cost is not yet known (never auto-zeroed).
 */
export const errorCosts = pgTable(
  "error_costs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    errorReportId: uuid("error_report_id")
      .notNull()
      .references(() => errorReports.id, { onDelete: "cascade" }),
    costTypeId: uuid("cost_type_id")
      .notNull()
      .references(() => errorCostTypes.id, { onDelete: "restrict" }),
    amount: numeric("amount", { precision: 14, scale: 2 }),
    currency: varchar("currency", { length: 8 }).default("THB").notNull(),
    incurredDate: date("incurred_date"),
    note: text("note"),
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    updatedBy: text("updated_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("error_costs_report_idx").on(table.errorReportId),
    index("error_costs_type_idx").on(table.costTypeId),
    index("error_costs_currency_idx").on(table.currency),
  ]
);
