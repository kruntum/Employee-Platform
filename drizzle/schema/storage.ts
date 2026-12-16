import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

/**
 * Private object storage metadata (MinIO S3-compatible bucket).
 * Binary files live in MinIO (`employee-private`); PostgreSQL stores metadata only.
 * Never store MinIO credentials or permanent public URLs here.
 */
export const storageObjects = pgTable(
  "storage_objects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bucket: text("bucket").notNull(),
    objectKey: text("object_key").notNull().unique(),
    category: text("category").notNull(), // attendance | leave-attachments | employee-profiles | other-documents
    mimeType: text("mime_type").notNull(),
    byteSize: integer("byte_size").notNull(),
    width: integer("width"),
    height: integer("height"),
    sha256: text("sha256").notNull(),
    ownerUserId: text("owner_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    relatedAttendanceId: uuid("related_attendance_id"),
    retentionUntil: timestamp("retention_until", { withTimezone: true }).notNull(),
    deletionStatus: text("deletion_status").default("ACTIVE").notNull(), // ACTIVE | SCHEDULED_FOR_DELETION | DELETED
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("storage_objects_owner_idx").on(table.ownerUserId),
    index("storage_objects_category_idx").on(table.category),
    index("storage_objects_attendance_idx").on(table.relatedAttendanceId),
    index("storage_objects_deletion_status_idx").on(table.deletionStatus),
    index("storage_objects_retention_until_idx").on(table.retentionUntil),
  ]
);
