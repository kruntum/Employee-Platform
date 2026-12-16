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
import { session, user } from "./auth";
import { storageObjects } from "./storage";

/**
 * Company physical work sites (e.g. Nong Khai, Nakhon Phanom, Laem Chabang).
 */
export const companySites = pgTable(
  "company_sites",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull().unique(),
    nameTh: text("name_th").notNull(),
    nameEn: text("name_en").notNull(),
    address: text("address"),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("company_sites_is_active_idx").on(table.isActive)]
);

/**
 * Active circular geofences belonging to a company site.
 * Overlapping geofences are resolved deterministically by smallest radiusMeters, then lowest priority.
 */
export const siteGeofences = pgTable(
  "site_geofences",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    siteId: uuid("site_id")
      .notNull()
      .references(() => companySites.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    latitude: doublePrecision("latitude").notNull(),
    longitude: doublePrecision("longitude").notNull(),
    radiusMeters: integer("radius_meters").default(150).notNull(),
    priority: integer("priority").default(10).notNull(),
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
    index("site_geofences_site_id_idx").on(table.siteId),
    index("site_geofences_is_active_idx").on(table.isActive),
  ]
);

/**
 * Daily attendance record per employee (workDate in Asia/Bangkok YYYY-MM-DD).
 * Enforces at most one daily record per employee via unique index.
 */
export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    workDate: text("work_date").notNull(), // YYYY-MM-DD (Asia/Bangkok)
    checkInAt: timestamp("check_in_at", { withTimezone: true }),
    checkInSiteId: uuid("check_in_site_id").references(() => companySites.id, {
      onDelete: "restrict",
    }),
    checkOutAt: timestamp("check_out_at", { withTimezone: true }),
    checkOutSiteId: uuid("check_out_site_id").references(() => companySites.id, {
      onDelete: "restrict",
    }),
    status: text("status").default("CHECKED_IN").notNull(), // CHECKED_IN | COMPLETED
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("attendance_records_user_work_date_uidx").on(
      table.userId,
      table.workDate
    ),
    index("attendance_records_work_date_idx").on(table.workDate),
    index("attendance_records_check_in_site_idx").on(table.checkInSiteId),
  ]
);

/**
 * Verified attendance event evidence (Check-in and Check-out).
 * Linked to private MinIO storage_objects; never deletes MinIO objects on row deletion.
 */
export const attendanceEvidence = pgTable(
  "attendance_evidence",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    attendanceRecordId: uuid("attendance_record_id")
      .notNull()
      .references(() => attendanceRecords.id, { onDelete: "restrict" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    eventType: text("event_type").notNull(), // CHECK_IN | CHECK_OUT
    storageObjectId: uuid("storage_object_id")
      .notNull()
      .references(() => storageObjects.id, { onDelete: "restrict" }),
    latitude: doublePrecision("latitude").notNull(),
    longitude: doublePrecision("longitude").notNull(),
    accuracyMeters: doublePrecision("accuracy_meters").notNull(),
    detectedSiteId: uuid("detected_site_id")
      .notNull()
      .references(() => companySites.id, { onDelete: "restrict" }),
    matchedGeofenceId: uuid("matched_geofence_id")
      .notNull()
      .references(() => siteGeofences.id, { onDelete: "restrict" }),
    distanceMeters: doublePrecision("distance_meters").notNull(),
    validationResult: text("validation_result").default("ACCEPTED").notNull(), // ACCEPTED | ACCEPTED_WITH_WARNING
    isSuspicious: boolean("is_suspicious").default(false).notNull(),
    suspiciousReason: text("suspicious_reason"),
    idempotencyKey: text("idempotency_key").notNull(),
    serverTimestamp: timestamp("server_timestamp", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("attendance_evidence_record_event_uidx").on(
      table.attendanceRecordId,
      table.eventType
    ),
    uniqueIndex("attendance_evidence_idempotency_uidx").on(
      table.idempotencyKey
    ),
    index("attendance_evidence_user_idx").on(table.userId),
    index("attendance_evidence_site_idx").on(table.detectedSiteId),
    index("attendance_evidence_server_ts_idx").on(table.serverTimestamp),
  ]
);

/**
 * Audit trail of every attendance validation attempt (accepted and rejected).
 */
export const attendanceValidationEvents = pgTable(
  "attendance_validation_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    eventType: text("event_type").notNull(), // CHECK_IN | CHECK_OUT
    result: text("result").notNull(), // ACCEPTED | ACCEPTED_WITH_WARNING | REJECTED_OUT_OF_GEOFENCE | REJECTED_GPS_ACCURACY | REJECTED_DUPLICATE | REJECTED_INVALID_STATE | REJECTED_INVALID_IMAGE
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    accuracyMeters: doublePrecision("accuracy_meters"),
    matchedSiteId: uuid("matched_site_id").references(() => companySites.id, {
      onDelete: "set null",
    }),
    matchedGeofenceId: uuid("matched_geofence_id").references(
      () => siteGeofences.id,
      { onDelete: "set null" }
    ),
    distanceMeters: doublePrecision("distance_meters"),
    reason: text("reason"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("attendance_validation_events_user_idx").on(table.userId),
    index("attendance_validation_events_result_idx").on(table.result),
    index("attendance_validation_events_created_at_idx").on(table.createdAt),
  ]
);

/**
 * Device metadata companion table for Better Auth persistent sessions.
 * Supports future device management without duplicating Better Auth's session table.
 */
export const trustedDeviceSessions = pgTable(
  "trusted_device_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: text("session_id")
      .notNull()
      .unique()
      .references(() => session.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    deviceLabel: text("device_label"),
    platform: text("platform"), // ios | android | desktop | unknown
    isPwaStandalone: boolean("is_pwa_standalone").default(false).notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("trusted_device_sessions_user_idx").on(table.userId),
    index("trusted_device_sessions_last_seen_idx").on(table.lastSeenAt),
  ]
);
