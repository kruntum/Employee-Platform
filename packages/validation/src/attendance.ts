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

export const ATTENDANCE_CORRECTION_TYPES = [
  "MISSING_CHECK_IN",
  "MISSING_CHECK_OUT",
  "EDIT_TIME",
] as const;

export const ATTENDANCE_CORRECTION_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const;

const hhmmRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const createAttendanceCorrectionSchema = z
  .object({
    workDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "workDate must be YYYY-MM-DD"),
    correctionType: z.enum(ATTENDANCE_CORRECTION_TYPES),
    requestedCheckInTime: z
      .string()
      .regex(hhmmRegex, "Check-in time must be HH:mm")
      .nullable()
      .optional(),
    requestedCheckOutTime: z
      .string()
      .regex(hhmmRegex, "Check-out time must be HH:mm")
      .nullable()
      .optional(),
    requestedSiteId: z.string().uuid().nullable().optional(),
    reason: z
      .string()
      .trim()
      .min(5, "กรุณาระบุเหตุผลอย่างน้อย 5 ตัวอักษร")
      .max(500, "เหตุผลต้องไม่เกิน 500 ตัวอักษร"),
  })
  .superRefine((data, ctx) => {
    if (
      data.correctionType === "MISSING_CHECK_IN" &&
      !data.requestedCheckInTime
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["requestedCheckInTime"],
        message: "กรุณาระบุเวลาเข้างานที่ต้องการลงย้อนหลัง",
      });
    }
    if (
      data.correctionType === "MISSING_CHECK_OUT" &&
      !data.requestedCheckOutTime
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["requestedCheckOutTime"],
        message: "กรุณาระบุเวลาออกงานที่ต้องการลงย้อนหลัง",
      });
    }
    if (
      data.correctionType === "EDIT_TIME" &&
      !data.requestedCheckInTime &&
      !data.requestedCheckOutTime
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["requestedCheckInTime"],
        message: "กรุณาระบุเวลาเข้างานหรือเวลาออกงานอย่างน้อย 1 ช่อง",
      });
    }
    if (
      data.requestedCheckInTime &&
      data.requestedCheckOutTime &&
      data.requestedCheckOutTime <= data.requestedCheckInTime
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["requestedCheckOutTime"],
        message: "เวลาออกงานต้องมากกว่าเวลาเข้างาน",
      });
    }
  });

export const listAttendanceCorrectionsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(ATTENDANCE_CORRECTION_STATUSES).optional(),
  userId: z.string().min(1).optional(),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "from must be YYYY-MM-DD")
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "to must be YYYY-MM-DD")
    .optional(),
});

export const approveAttendanceCorrectionSchema = z.object({
  comment: z.string().trim().max(500).optional(),
});

export const rejectAttendanceCorrectionSchema = z.object({
  comment: z
    .string()
    .trim()
    .min(3, "กรุณาระบุเหตุผลในการไม่อนุมัติอย่างน้อย 3 ตัวอักษร")
    .max(500, "เหตุผลต้องไม่เกิน 500 ตัวอักษร"),
});

export const OT_REVIEW_STATUSES = ["AUTO", "VERIFIED", "ADJUSTED"] as const;

export const listOtReviewsQuerySchema = paginationQuerySchema.extend({
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "from must be YYYY-MM-DD")
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "to must be YYYY-MM-DD")
    .optional(),
  userId: z.string().min(1).optional(),
  status: z.enum(OT_REVIEW_STATUSES).optional(),
});

export const verifyOtReviewSchema = z.object({
  note: z.string().trim().max(500).optional(),
});

export const adjustOtReviewSchema = z.object({
  approvedOt15Minutes: z.number().int().min(0).max(1440),
  approvedHolidayBaseMinutes: z.number().int().min(0).max(1440),
  approvedHolidayOt3Minutes: z.number().int().min(0).max(1440),
  note: z
    .string()
    .trim()
    .min(3, "กรุณาระบุเหตุผลการปรับแก้ยอด OT อย่างน้อย 3 ตัวอักษร")
    .max(500, "เหตุผลต้องไม่เกิน 500 ตัวอักษร"),
});

export const updateOtPolicySchema = z.object({
  flexWeekdayRegularMinutes: z.number().int().min(60).max(960),
  flexSaturdayRegularMinutes: z.number().int().min(60).max(960),
  flexHolidayBaseMinutes: z.number().int().min(60).max(960),
  otRateWeekday: z.number().min(0.5).max(10),
  otRateHolidayBase: z.number().min(0.5).max(10),
  otRateHolidayOvertime: z.number().min(0.5).max(10),
});

export type ListOtReviewsQuery = z.infer<typeof listOtReviewsQuerySchema>;
export type VerifyOtReviewInput = z.infer<typeof verifyOtReviewSchema>;
export type AdjustOtReviewInput = z.infer<typeof adjustOtReviewSchema>;
export type UpdateOtPolicyInput = z.infer<typeof updateOtPolicySchema>;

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
export type CreateAttendanceCorrectionInput = z.infer<
  typeof createAttendanceCorrectionSchema
>;
export type ListAttendanceCorrectionsQuery = z.infer<
  typeof listAttendanceCorrectionsQuerySchema
>;
export type ApproveAttendanceCorrectionInput = z.infer<
  typeof approveAttendanceCorrectionSchema
>;
export type RejectAttendanceCorrectionInput = z.infer<
  typeof rejectAttendanceCorrectionSchema
>;
