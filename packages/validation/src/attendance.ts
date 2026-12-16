import { z } from "zod";
import { paginationQuerySchema } from "./common";

export const attendanceSubmitFieldsSchema = z.object({
  latitude: z.coerce
    .number()
    .finite()
    .min(-90, "Invalid latitude")
    .max(90, "Invalid latitude"),
  longitude: z.coerce
    .number()
    .finite()
    .min(-180, "Invalid longitude")
    .max(180, "Invalid longitude"),
  accuracyMeters: z.coerce
    .number()
    .finite()
    .min(0, "GPS accuracy must be non-negative")
    .max(100000, "GPS accuracy is out of range"),
  idempotencyKey: z
    .string()
    .trim()
    .min(8, "Idempotency key is required")
    .max(128, "Idempotency key is too long"),
});

export const attendanceHistoryQuerySchema = paginationQuerySchema.extend({
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "from must be YYYY-MM-DD")
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "to must be YYYY-MM-DD")
    .optional(),
  siteId: z.string().uuid().optional(),
  userId: z.string().min(1).optional(),
});

export const createCompanySiteSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .regex(/^[A-Z0-9_]+$/, "Code must be uppercase letters, numbers, or underscores"),
  nameTh: z.string().trim().min(1).max(120),
  nameEn: z.string().trim().min(1).max(120),
  address: z.string().trim().max(300).nullable().optional(),
  isActive: z.boolean().optional().default(true),
});

export const updateCompanySiteSchema = z.object({
  nameTh: z.string().trim().min(1).max(120).optional(),
  nameEn: z.string().trim().min(1).max(120).optional(),
  address: z.string().trim().max(300).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const createSiteGeofenceSchema = z.object({
  siteId: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  radiusMeters: z.number().int().min(15).max(5000).default(150),
  priority: z.number().int().min(1).max(1000).default(10),
  isActive: z.boolean().optional().default(true),
});

export const updateSiteGeofenceSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  latitude: z.number().finite().min(-90).max(90).optional(),
  longitude: z.number().finite().min(-180).max(180).optional(),
  radiusMeters: z.number().int().min(15).max(5000).optional(),
  priority: z.number().int().min(1).max(1000).optional(),
  isActive: z.boolean().optional(),
});

export type AttendanceSubmitFieldsInput = z.infer<
  typeof attendanceSubmitFieldsSchema
>;
export type AttendanceHistoryQuery = z.infer<
  typeof attendanceHistoryQuerySchema
>;
export type CreateCompanySiteInput = z.infer<typeof createCompanySiteSchema>;
export type UpdateCompanySiteInput = z.infer<typeof updateCompanySiteSchema>;
export type CreateSiteGeofenceInput = z.infer<typeof createSiteGeofenceSchema>;
export type UpdateSiteGeofenceInput = z.infer<typeof updateSiteGeofenceSchema>;
