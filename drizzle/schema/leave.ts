import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { departments } from "./organization";
import { storageObjects } from "./storage";

/**
 * Company-wide holidays per year (used to exclude non-working days from leave duration).
 */
export const companyHolidays = pgTable(
  "company_holidays",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    holidayDate: date("holiday_date").notNull().unique(),
    nameTh: varchar("name_th", { length: 160 }).notNull(),
    nameEn: varchar("name_en", { length: 160 }).notNull(),
    year: integer("year").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("company_holidays_year_idx").on(table.year),
    index("company_holidays_active_idx").on(table.isActive),
  ]
);

/**
 * Admin-configurable leave types (no hardcoded final HR entitlements).
 */
export const leaveTypes = pgTable(
  "leave_types",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 32 }).notNull().unique(),
    nameTh: varchar("name_th", { length: 120 }).notNull(),
    nameEn: varchar("name_en", { length: 120 }).notNull(),
    description: text("description"),
    isActive: boolean("is_active").default(true).notNull(),
    isPaid: boolean("is_paid").default(true).notNull(),
    deductsBalance: boolean("deducts_balance").default(true).notNull(),
    allowFullDay: boolean("allow_full_day").default(true).notNull(),
    allowHalfDay: boolean("allow_half_day").default(true).notNull(),
    allowHourly: boolean("allow_hourly").default(false).notNull(),
    minNoticeDays: integer("min_notice_days").default(0).notNull(),
    allowAdvanceLeave: boolean("allow_advance_leave").default(true).notNull(),
    maxAdvanceDays: integer("max_advance_days"),
    allowRetroactive: boolean("allow_retroactive").default(true).notNull(),
    maxRetroactiveDays: integer("max_retroactive_days"),
    requiresAttachment: boolean("requires_attachment").default(false).notNull(),
    attachmentRequiredAfterDays: numeric("attachment_required_after_days", {
      precision: 6,
      scale: 2,
    }),
    requiresHandoverPerson: boolean("requires_handover_person")
      .default(false)
      .notNull(),
    maxCarryOverDays: numeric("max_carry_over_days", {
      precision: 6,
      scale: 2,
    }),
    colorTag: varchar("color_tag", { length: 32 }).default("blue").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("leave_types_active_idx").on(table.isActive)]
);

/**
 * Employee leave balances per leave type per Asia/Bangkok calendar year.
 * Uses numeric(6,2) for days + integer minutes to eliminate floating-point drift.
 */
export const leaveBalances = pgTable(
  "leave_balances",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    leaveTypeId: uuid("leave_type_id")
      .notNull()
      .references(() => leaveTypes.id, { onDelete: "restrict" }),
    year: integer("year").notNull(),
    entitledDays: numeric("entitled_days", { precision: 6, scale: 2 })
      .default("0.00")
      .notNull(),
    pendingDays: numeric("pending_days", { precision: 6, scale: 2 })
      .default("0.00")
      .notNull(),
    usedDays: numeric("used_days", { precision: 6, scale: 2 })
      .default("0.00")
      .notNull(),
    entitledMinutes: integer("entitled_minutes").default(0).notNull(),
    pendingMinutes: integer("pending_minutes").default(0).notNull(),
    usedMinutes: integer("used_minutes").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("leave_balances_user_type_year_uidx").on(
      table.userId,
      table.leaveTypeId,
      table.year
    ),
    index("leave_balances_user_year_idx").on(table.userId, table.year),
  ]
);

/**
 * Immutable audit ledger of every leave balance initialization or manual adjustment.
 */
export const leaveBalanceAdjustments = pgTable(
  "leave_balance_adjustments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    balanceId: uuid("balance_id")
      .notNull()
      .references(() => leaveBalances.id, { onDelete: "restrict" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    leaveTypeId: uuid("leave_type_id")
      .notNull()
      .references(() => leaveTypes.id, { onDelete: "restrict" }),
    year: integer("year").notNull(),
    deltaDays: numeric("delta_days", { precision: 6, scale: 2 }).notNull(),
    deltaMinutes: integer("delta_minutes").notNull(),
    reason: text("reason").notNull(),
    actorUserId: text("actor_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("leave_balance_adj_balance_idx").on(table.balanceId),
    index("leave_balance_adj_user_year_idx").on(table.userId, table.year),
  ]
);

/**
 * Configurable blackout / restricted leave periods (company-wide or per department).
 */
export const leaveBlackoutPeriods = pgTable(
  "leave_blackout_periods",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 160 }).notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    restrictedLeaveTypeIds: jsonb("restricted_leave_type_ids")
      .$type<string[]>()
      .default([])
      .notNull(),
    enforcementMode: varchar("enforcement_mode", { length: 16 })
      .default("WARN")
      .notNull(), // WARN | BLOCK
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("leave_blackout_dates_idx").on(table.startDate, table.endDate),
    index("leave_blackout_active_idx").on(table.isActive),
  ]
);

/**
 * Employee leave requests with full lifecycle (PENDING -> APPROVED | REJECTED | CANCELLED).
 */
export const leaveRequests = pgTable(
  "leave_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    leaveTypeId: uuid("leave_type_id")
      .notNull()
      .references(() => leaveTypes.id, { onDelete: "restrict" }),
    year: integer("year").notNull(),
    durationType: varchar("duration_type", { length: 16 }).notNull(), // FULL_DAY | HALF_DAY | HOURLY
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    halfDayPeriod: varchar("half_day_period", { length: 16 }), // MORNING | AFTERNOON | null
    startTime: varchar("start_time", { length: 8 }), // HH:mm
    endTime: varchar("end_time", { length: 8 }), // HH:mm
    totalDays: numeric("total_days", { precision: 6, scale: 2 }).notNull(),
    totalMinutes: integer("total_minutes").notNull(),
    reason: text("reason").notNull(),
    handoverUserId: text("handover_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    handoverNotes: text("handover_notes"),
    blackoutAcknowledged: boolean("blackout_acknowledged")
      .default(false)
      .notNull(),
    status: varchar("status", { length: 16 }).default("PENDING").notNull(), // PENDING | APPROVED | REJECTED | CANCELLED
    decidedByUserId: text("decided_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decisionComment: text("decision_comment"),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelledByUserId: text("cancelled_by_user_id").references(() => user.id, {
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
    index("leave_requests_user_status_idx").on(table.userId, table.status),
    index("leave_requests_dates_idx").on(table.startDate, table.endDate),
    index("leave_requests_status_idx").on(table.status),
    index("leave_requests_year_idx").on(table.year),
  ]
);

/**
 * Private attachments for leave requests (medical certificates, supporting documents in MinIO).
 */
export const leaveAttachments = pgTable(
  "leave_attachments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    leaveRequestId: uuid("leave_request_id")
      .notNull()
      .references(() => leaveRequests.id, { onDelete: "restrict" }),
    storageObjectId: uuid("storage_object_id")
      .notNull()
      .references(() => storageObjects.id, { onDelete: "restrict" }),
    originalFileName: varchar("original_file_name", { length: 255 }).notNull(),
    uploadedByUserId: text("uploaded_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("leave_attachments_request_idx").on(table.leaveRequestId)]
);

/**
 * Extensible approval trail (supports future multi-step workflows across modules).
 */
export const approvalActions = pgTable(
  "approval_actions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestType: varchar("request_type", { length: 32 })
      .default("LEAVE")
      .notNull(),
    requestId: uuid("request_id").notNull(),
    stepOrder: integer("step_order").default(1).notNull(),
    approverId: text("approver_id").references(() => user.id, {
      onDelete: "set null",
    }),
    decision: varchar("decision", { length: 24 }).notNull(), // APPROVED | REJECTED | CANCELLED
    comment: text("comment"),
    actedAt: timestamp("acted_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("approval_actions_request_idx").on(
      table.requestType,
      table.requestId
    ),
  ]
);
