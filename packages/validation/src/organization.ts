import { z } from "zod";
import {
  employmentStatusSchema,
  paginationQuerySchema,
  passwordSchema,
  usernameSchema,
  uuidSchema,
} from "./common";

const isoDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format");

const httpUrlSchema = z
  .string()
  .trim()
  .url("Must be a valid URL")
  .max(500)
  .refine(
    (val) => {
      try {
        const protocol = new URL(val).protocol;
        return protocol === "https:" || protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "URL must use http:// or https://" }
  );

// ---- Department Schemas ----
export const listDepartmentsQuerySchema = paginationQuerySchema.extend({
  isActive: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
});
export type ListDepartmentsQuery = z.infer<typeof listDepartmentsQuerySchema>;

export const createDepartmentSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Code must be at least 2 characters")
    .max(32)
    .regex(/^[A-Za-z0-9_-]+$/, "Code may only contain letters, numbers, _ and -"),
  name: z.string().trim().min(2, "Name is required").max(120),
  description: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().optional().default(true),
});
export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;

export const updateDepartmentSchema = createDepartmentSchema.partial();
export type UpdateDepartmentInput = z.infer<typeof updateDepartmentSchema>;

// ---- Position Schemas ----
export const listPositionsQuerySchema = paginationQuerySchema.extend({
  isActive: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
});
export type ListPositionsQuery = z.infer<typeof listPositionsQuerySchema>;

export const createPositionSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Code must be at least 2 characters")
    .max(32)
    .regex(/^[A-Za-z0-9_-]+$/, "Code may only contain letters, numbers, _ and -"),
  name: z.string().trim().min(2, "Name is required").max(120),
  description: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().optional().default(true),
});
export type CreatePositionInput = z.infer<typeof createPositionSchema>;

export const updatePositionSchema = createPositionSchema.partial();
export type UpdatePositionInput = z.infer<typeof updatePositionSchema>;

// ---- Employee / Member Schemas ----
export const listMembersQuerySchema = paginationQuerySchema.extend({
  departmentId: uuidSchema.optional(),
  positionId: uuidSchema.optional(),
  employmentStatus: employmentStatusSchema.optional(),
  isActive: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
});
export type ListMembersQuery = z.infer<typeof listMembersQuerySchema>;

export const workScheduleModeSchema = z.enum(["STANDARD", "FLEXIBLE"]);

export const createMemberSchema = z.object({
  employeeCode: z
    .string()
    .trim()
    .min(2, "Employee code is required")
    .max(32)
    .regex(/^[A-Za-z0-9_-]+$/, "Employee code may only contain letters, numbers, _ and -"),
  firstName: z.string().trim().min(1, "First name is required").max(100),
  lastName: z.string().trim().min(1, "Last name is required").max(100),
  nickname: z.string().trim().max(60).nullable().optional(),
  username: usernameSchema,
  email: z.string().trim().email("Invalid email address").max(255),
  phone: z.string().trim().max(32).nullable().optional(),
  password: passwordSchema,
  departmentId: uuidSchema,
  positionId: uuidSchema,
  employmentStatus: employmentStatusSchema.default("ACTIVE"),
  workScheduleMode: workScheduleModeSchema.default("STANDARD"),
  hireDate: isoDateString,
  profileImageUrl: httpUrlSchema.nullable().optional(),
  roleCodes: z
    .array(z.string().trim().min(1).max(64))
    .min(1, "At least one role is required")
    .default(["STAFF"]),
});
export type CreateMemberInput = z.infer<typeof createMemberSchema>;

export const updateMemberSchema = z.object({
  employeeCode: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .regex(/^[A-Za-z0-9_-]+$/)
    .optional(),
  firstName: z.string().trim().min(1).max(100).optional(),
  lastName: z.string().trim().min(1).max(100).optional(),
  nickname: z.string().trim().max(60).nullable().optional(),
  username: usernameSchema.optional(),
  email: z.string().trim().email().max(255).optional(),
  phone: z.string().trim().max(32).nullable().optional(),
  password: passwordSchema.optional(),
  departmentId: uuidSchema.optional(),
  positionId: uuidSchema.optional(),
  employmentStatus: employmentStatusSchema.optional(),
  workScheduleMode: workScheduleModeSchema.optional(),
  hireDate: isoDateString.optional(),
  resignedAt: isoDateString.nullable().optional(),
  profileImageUrl: httpUrlSchema.nullable().optional(),
  isActive: z.boolean().optional(),
});
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;

export const offboardMemberSchema = z.object({
  employmentStatus: z.enum(["RESIGNED", "TERMINATED"]).default("RESIGNED"),
  resignedAt: isoDateString,
  disableLogin: z.boolean().default(true),
  reason: z.string().trim().max(500).optional(),
});
export type OffboardMemberInput = z.infer<typeof offboardMemberSchema>;
