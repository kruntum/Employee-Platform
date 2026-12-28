import { z } from "zod";

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a 6-digit hex code (e.g. #3B82F6)");

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format");

export const createFieldJobTypeSchema = z.object({
  name: z.string().trim().min(1, "Job type name is required").max(80),
  color: hexColorSchema.default("#3B82F6"),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

export const updateFieldJobTypeSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  color: hexColorSchema.optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
  isActive: z.boolean().optional(),
});

export const fieldCheckInFieldsSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  accuracyMeters: z.coerce.number().min(0).max(50000),
  idempotencyKey: z.string().trim().min(8).max(128),
  note: z.string().trim().max(500).optional().default(""),
  jobTypeId: z.string().uuid().optional().nullable(),
});

export const forceEndFieldJobSchema = z.object({
  endedAt: z.string().datetime({ offset: true }),
  reason: z.string().trim().max(300).optional().default(""),
});

export const listFieldJobsQuerySchema = z.object({
  userId: z.string().trim().optional(),
  date: dateStringSchema.optional(),
  from: dateStringSchema.optional(),
  to: dateStringSchema.optional(),
});

export const fieldRouteGeometrySchema = z.object({
  coordinates: z
    .array(z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)]))
    .min(2)
    .max(50),
  preference: z.enum(["fastest", "shortest"]).default("fastest"),
});

export type CreateFieldJobTypeInput = z.infer<typeof createFieldJobTypeSchema>;
export type UpdateFieldJobTypeInput = z.infer<typeof updateFieldJobTypeSchema>;
export type FieldCheckInFieldsInput = z.infer<typeof fieldCheckInFieldsSchema>;
export type ForceEndFieldJobInput = z.infer<typeof forceEndFieldJobSchema>;
export type ListFieldJobsQueryInput = z.infer<typeof listFieldJobsQuerySchema>;
export type FieldRouteGeometryInput = z.infer<typeof fieldRouteGeometrySchema>;
