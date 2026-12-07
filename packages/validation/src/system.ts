import { z } from "zod";
import { paginationQuerySchema } from "./common";

export const listAuditLogsQuerySchema = paginationQuerySchema.extend({
  action: z.string().trim().max(120).optional(),
  resourceType: z.string().trim().max(80).optional(),
  actorUserId: z.string().trim().max(120).optional(),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "from must be YYYY-MM-DD")
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "to must be YYYY-MM-DD")
    .optional(),
});
export type ListAuditLogsQuery = z.infer<typeof listAuditLogsQuerySchema>;

export const updateSystemSettingsSchema = z.object({
  companyName: z.string().trim().min(1, "Company name is required").max(120),
  timezone: z.string().trim().min(1, "Timezone is required").max(64),
  dateFormat: z
    .enum(["YYYY-MM-DD", "DD/MM/YYYY", "MM/DD/YYYY"])
    .default("YYYY-MM-DD"),
  notificationsEnabled: z.boolean().default(true),
});
export type UpdateSystemSettingsInput = z.infer<
  typeof updateSystemSettingsSchema
>;

export const broadcastNotificationSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(200),
  body: z.string().trim().min(2, "Message body is required").max(1000),
  type: z.enum(["info", "warning", "announcement"]).default("announcement"),
  link: z
    .string()
    .trim()
    .max(300)
    .refine(
      (val) => val.startsWith("/") && !val.startsWith("//"),
      "Link must be an internal relative path starting with '/'"
    )
    .nullable()
    .optional(),
});
export type BroadcastNotificationInput = z.infer<
  typeof broadcastNotificationSchema
>;
