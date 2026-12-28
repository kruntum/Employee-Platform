import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { companySites } from "./attendance";
import { user } from "./auth";
import { storageObjects } from "./storage";

/**
 * Configurable field work / checkpoint types (e.g., รับบีแอล, ตรวจตู้ด่านเกษตร).
 * Soft-deleted via isActive = false to preserve historical check-in references.
 */
export const fieldJobTypes = pgTable(
  "field_job_types",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull().unique(),
    color: text("color").default("#3B82F6").notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("field_job_types_is_active_idx").on(table.isActive)]
);

/**
 * Off-site field work session (independent of daily attendance check-in/out).
 * Lifecycle: ONGOING -> COMPLETED (via normal END or retroactive force-end).
 */
export const fieldJobs = pgTable(
  "field_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    workDate: text("work_date").notNull(), // YYYY-MM-DD (Asia/Bangkok)
    status: text("status").default("ONGOING").notNull(), // ONGOING | COMPLETED
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    isForceEnded: boolean("is_force_ended").default(false).notNull(),
    forceEndReason: text("force_end_reason"),
    note: text("note").default("").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("field_jobs_user_status_idx").on(table.userId, table.status),
    index("field_jobs_work_date_idx").on(table.workDate),
    index("field_jobs_started_at_idx").on(table.startedAt),
  ]
);

/**
 * Individual GPS + Photo check-in points belonging to a field job.
 * Types: START | CHECKPOINT | END.
 */
export const fieldCheckIns = pgTable(
  "field_check_ins",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => fieldJobs.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    jobTypeId: uuid("job_type_id").references(() => fieldJobTypes.id, {
      onDelete: "restrict",
    }),
    type: text("type").notNull(), // START | CHECKPOINT | END
    latitude: doublePrecision("latitude").notNull(),
    longitude: doublePrecision("longitude").notNull(),
    accuracyMeters: doublePrecision("accuracy_meters").notNull(),
    isLowAccuracy: boolean("is_low_accuracy").default(false).notNull(),
    detectedSiteId: uuid("detected_site_id").references(() => companySites.id, {
      onDelete: "set null",
    }),
    distanceMeters: doublePrecision("distance_meters"),
    storageObjectId: uuid("storage_object_id")
      .notNull()
      .references(() => storageObjects.id, { onDelete: "restrict" }),
    idempotencyKey: text("idempotency_key").notNull(),
    note: text("note").default("").notNull(),
    checkedAt: timestamp("checked_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("field_check_ins_idempotency_uidx").on(table.idempotencyKey),
    index("field_check_ins_job_id_idx").on(table.jobId),
    index("field_check_ins_user_id_idx").on(table.userId),
    index("field_check_ins_checked_at_idx").on(table.checkedAt),
  ]
);
