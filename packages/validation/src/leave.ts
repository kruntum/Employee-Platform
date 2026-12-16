import { z } from "zod";
import { paginationQuerySchema } from "./common";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD");
const timeStr = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be HH:mm");

export const createHolidaySchema = z.object({
  holidayDate: dateStr,
  nameTh: z.string().trim().min(1).max(160),
  nameEn: z.string().trim().min(1).max(160),
  isActive: z.boolean().optional().default(true),
});

export const updateHolidaySchema = z.object({
  holidayDate: dateStr.optional(),
  nameTh: z.string().trim().min(1).max(160).optional(),
  nameEn: z.string().trim().min(1).max(160).optional(),
  isActive: z.boolean().optional(),
});

export const createLeaveTypeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .regex(/^[A-Z0-9_]+$/, "Code must be uppercase letters, numbers, or underscores"),
  nameTh: z.string().trim().min(1).max(120),
  nameEn: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().optional().default(true),
  isPaid: z.boolean().optional().default(true),
  deductsBalance: z.boolean().optional().default(true),
  allowFullDay: z.boolean().optional().default(true),
  allowHalfDay: z.boolean().optional().default(true),
  allowHourly: z.boolean().optional().default(false),
  minNoticeDays: z.number().int().min(0).max(365).optional().default(0),
  allowAdvanceLeave: z.boolean().optional().default(true),
  maxAdvanceDays: z.number().int().min(1).max(365).nullable().optional(),
  allowRetroactive: z.boolean().optional().default(true),
  maxRetroactiveDays: z.number().int().min(0).max(365).nullable().optional(),
  requiresAttachment: z.boolean().optional().default(false),
  attachmentRequiredAfterDays: z.number().min(0).max(365).nullable().optional(),
  requiresHandoverPerson: z.boolean().optional().default(false),
  maxCarryOverDays: z.number().min(0).max(365).nullable().optional(),
  colorTag: z.string().trim().min(1).max(32).optional().default("blue"),
});

export const updateLeaveTypeSchema = createLeaveTypeSchema
  .omit({ code: true })
  .partial();

export const createBlackoutPeriodSchema = z.object({
  name: z.string().trim().min(1).max(160),
  startDate: dateStr,
  endDate: dateStr,
  departmentId: z.string().uuid().nullable().optional(),
  restrictedLeaveTypeIds: z.array(z.string().uuid()).optional().default([]),
  enforcementMode: z.enum(["WARN", "BLOCK"]).optional().default("WARN"),
  isActive: z.boolean().optional().default(true),
});

export const updateBlackoutPeriodSchema = createBlackoutPeriodSchema.partial();

export const allocateLeaveBalanceSchema = z.object({
  year: z.number().int().min(2020).max(2100),
  leaveTypeId: z.string().uuid(),
  entitledDays: z.number().min(0).max(365),
  userIds: z.array(z.string().min(1)).optional(), // omitted/empty => all active employees
  reason: z.string().trim().min(2).max(300),
});

export const adjustLeaveBalanceSchema = z.object({
  deltaDays: z.number().min(-365).max(365).refine((v) => v !== 0, {
    message: "Adjustment delta must not be zero",
  }),
  reason: z.string().trim().min(2).max(300),
});

export const previewLeaveDurationSchema = z.object({
  leaveTypeId: z.string().uuid(),
  durationType: z.enum(["FULL_DAY", "HALF_DAY", "HOURLY"]),
  startDate: dateStr,
  endDate: dateStr,
  halfDayPeriod: z.enum(["MORNING", "AFTERNOON"]).nullable().optional(),
  startTime: timeStr.nullable().optional(),
  endTime: timeStr.nullable().optional(),
});

export const createLeaveRequestSchema = previewLeaveDurationSchema.extend({
  reason: z.string().trim().min(2, "กรุณาระบุเหตุผลการลา").max(1000),
  handoverUserId: z.string().min(1).nullable().optional(),
  handoverNotes: z.string().trim().max(500).nullable().optional(),
  blackoutAcknowledged: z.boolean().optional().default(false),
});

export const listLeaveRequestsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "CANCELLED"]).optional(),
  userId: z.string().min(1).optional(),
  departmentId: z.string().uuid().optional(),
  leaveTypeId: z.string().uuid().optional(),
  from: dateStr.optional(),
  to: dateStr.optional(),
  scope: z.enum(["own", "team", "all"]).optional(),
});

export const approveLeaveRequestSchema = z.object({
  comment: z.string().trim().max(500).nullable().optional(),
});

export const rejectLeaveRequestSchema = z.object({
  comment: z.string().trim().min(2, "กรุณาระบุเหตุผลที่ไม่อนุมัติ").max(500),
});

export const cancelLeaveRequestSchema = z.object({
  comment: z.string().trim().max(500).nullable().optional(),
});
