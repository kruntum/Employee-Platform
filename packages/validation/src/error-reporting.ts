import {
  ERROR_REPORT_STATUSES,
  EXPORT_JOB_COMPLETENESS_VALUES,
  EXPORT_JOB_SOURCES,
  RESPONSIBLE_PARTY_TYPES,
} from "@employee-platform/shared";
import { z } from "zod";
import { paginationQuerySchema, uuidSchema } from "./common";

const isoDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format");

export const responsiblePartyTypeSchema = z.enum(RESPONSIBLE_PARTY_TYPES);
export const errorReportStatusSchema = z.enum(ERROR_REPORT_STATUSES);
export const exportJobSourceSchema = z.enum(EXPORT_JOB_SOURCES);
export const exportJobCompletenessSchema = z.enum(
  EXPORT_JOB_COMPLETENESS_VALUES
);

// ---- Lookup Options ----
export const createErrorLookupSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .regex(/^[A-Za-z0-9_-]+$/),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().optional().default(true),
});
export type CreateErrorLookupInput = z.infer<typeof createErrorLookupSchema>;

export const updateErrorLookupSchema = createErrorLookupSchema.partial();
export type UpdateErrorLookupInput = z.infer<typeof updateErrorLookupSchema>;

// ---- Export Jobs ----
export const listExportJobsQuerySchema = paginationQuerySchema.extend({
  from: isoDateString.optional(),
  to: isoDateString.optional(),
  departmentId: uuidSchema.optional(),
  employeeId: uuidSchema.optional(),
  documentTypeId: uuidSchema.optional(),
  dataCompleteness: exportJobCompletenessSchema.optional(),
});
export type ListExportJobsQuery = z.infer<typeof listExportJobsQuerySchema>;

export const createExportJobSchema = z.object({
  jobCode: z.string().trim().min(2, "Job code is required").max(80),
  exportDate: isoDateString,
  invoiceNo: z.string().trim().min(1, "Invoice number is required").max(100),
  containerNo: z.string().trim().max(100).nullable().optional(),
  shipmentRef: z.string().trim().max(100).nullable().optional(),
  documentTypeId: uuidSchema.nullable().optional(),
  operatorDepartmentId: uuidSchema.nullable().optional(),
  operatorEmployeeId: uuidSchema.nullable().optional(),
  operatorPositionId: uuidSchema.nullable().optional(),
  source: exportJobSourceSchema.optional().default("MANUAL"),
  dataCompleteness: exportJobCompletenessSchema.optional().default("COMPLETE"),
});
export type CreateExportJobInput = z.infer<typeof createExportJobSchema>;

export const updateExportJobSchema = createExportJobSchema.partial();
export type UpdateExportJobInput = z.infer<typeof updateExportJobSchema>;

// ---- Error Costs ----
export const errorCostInputSchema = z.object({
  id: uuidSchema.optional(),
  costTypeId: uuidSchema,
  amount: z
    .union([
      z.number().nonnegative("Amount must be >= 0"),
      z
        .string()
        .trim()
        .regex(/^\d+(\.\d{1,2})?$/, "Invalid monetary amount")
        .transform((v) => Number(v)),
    ])
    .nullable()
    .optional(),
  currency: z
    .string()
    .trim()
    .min(3)
    .max(8)
    .transform((v) => v.toUpperCase())
    .default("THB"),
  incurredDate: isoDateString.nullable().optional(),
  note: z.string().trim().max(500).nullable().optional(),
});
export type ErrorCostInput = z.infer<typeof errorCostInputSchema>;

// ---- Error Reports ----
export const listErrorReportsQuerySchema = paginationQuerySchema.extend({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  from: isoDateString.optional(),
  to: isoDateString.optional(),
  departmentId: uuidSchema.optional(),
  employeeId: uuidSchema.optional(),
  positionId: uuidSchema.optional(),
  documentTypeId: uuidSchema.optional(),
  responsiblePartyType: responsiblePartyTypeSchema.optional(),
  status: errorReportStatusSchema.optional(),
});
export type ListErrorReportsQuery = z.infer<typeof listErrorReportsQuerySchema>;

const baseErrorReportSchema = z.object({
  exportJobId: uuidSchema.optional(),
  invoiceNo: z.string().trim().min(1).max(100).optional(),
  containerNo: z.string().trim().max(100).nullable().optional(),
  exportDate: isoDateString.nullable().optional(),
  operatorDepartmentId: uuidSchema.nullable().optional(),
  operatorEmployeeId: uuidSchema.nullable().optional(),
  reportedDate: isoDateString,
  reporterEmployeeId: uuidSchema.nullable().optional(),
  reporterExternalName: z.string().trim().max(150).nullable().optional(),
  responsiblePartyType: responsiblePartyTypeSchema,
  responsibleDepartmentId: uuidSchema.nullable().optional(),
  responsibleEmployeeId: uuidSchema.nullable().optional(),
  responsibleExternalName: z.string().trim().max(150).nullable().optional(),
  documentTypeId: uuidSchema,
  errorSummary: z.string().trim().min(2, "Error summary is required").max(255),
  errorDescription: z.string().trim().max(4000).nullable().optional(),
  correctiveAction: z.string().trim().max(4000).nullable().optional(),
  status: errorReportStatusSchema.optional().default("OPEN"),
  costs: z.array(errorCostInputSchema).optional(),
});

export const createErrorReportSchema = baseErrorReportSchema.superRefine(
  (data, ctx) => {
    if (!data.exportJobId && !data.invoiceNo?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["invoiceNo"],
        message: "Provide either an exportJobId or an invoiceNo",
      });
    }
    const isInternal =
      data.responsiblePartyType === "COMPANY_CUSTOMS" ||
      data.responsiblePartyType === "OTHER_DEPARTMENT";
    if (isInternal && !data.responsibleDepartmentId && !data.responsibleEmployeeId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["responsibleDepartmentId"],
        message:
          "Internal responsible party requires a responsible team or employee",
      });
    }
    if (!isInternal && !data.responsibleExternalName?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["responsibleExternalName"],
        message:
          "External responsible party requires an external person or agency name",
      });
    }
  }
);
export type CreateErrorReportInput = z.infer<typeof createErrorReportSchema>;

export const updateErrorReportSchema = baseErrorReportSchema.partial();
export type UpdateErrorReportInput = z.infer<typeof updateErrorReportSchema>;

export const checkDuplicateQuerySchema = z.object({
  invoiceNo: z.string().trim().min(1).max(100),
  containerNo: z.string().trim().max(100).optional(),
  excludeId: uuidSchema.optional(),
});

// ---- Analytics Query ----
export const errorAnalyticsQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  from: isoDateString.optional(),
  to: isoDateString.optional(),
  departmentId: uuidSchema.optional(),
  employeeId: uuidSchema.optional(),
  positionId: uuidSchema.optional(),
  documentTypeId: uuidSchema.optional(),
  responsiblePartyType: responsiblePartyTypeSchema.optional(),
});
export type ErrorAnalyticsQuery = z.infer<typeof errorAnalyticsQuerySchema>;

// ---- CSV/Excel Import ----
export const importExportJobRowSchema = z.object({
  jobCode: z.string().trim().optional(),
  exportDate: z.string().trim().optional(),
  invoiceNo: z.string().trim().optional(),
  containerNo: z.string().trim().optional(),
  shipmentRef: z.string().trim().optional(),
  documentTypeCode: z.string().trim().optional(),
  operatorEmployeeCode: z.string().trim().optional(),
  operatorDepartmentCode: z.string().trim().optional(),
  raw: z.record(z.unknown()).optional(),
});

export const importErrorReportRowSchema = z.object({
  reportedDate: z.string().trim().optional(),
  exportDate: z.string().trim().optional(),
  jobCode: z.string().trim().optional(),
  invoiceNo: z.string().trim().optional(),
  containerNo: z.string().trim().optional(),
  documentTypeCode: z.string().trim().optional(),
  reporterEmployeeCode: z.string().trim().optional(),
  reporterExternalName: z.string().trim().optional(),
  responsiblePartyType: z.string().trim().optional(),
  responsibleDepartmentCode: z.string().trim().optional(),
  responsibleEmployeeCode: z.string().trim().optional(),
  responsibleExternalName: z.string().trim().optional(),
  errorSummary: z.string().trim().optional(),
  errorDescription: z.string().trim().optional(),
  correctiveAction: z.string().trim().optional(),
  status: z.string().trim().optional(),
  costTypeCode: z.string().trim().optional(),
  costAmount: z.union([z.string(), z.number()]).nullable().optional(),
  costCurrency: z.string().trim().optional(),
  raw: z.record(z.unknown()).optional(),
});

export const importPreviewRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("EXPORT_JOBS"),
    source: z.enum(["IMPORT_CSV", "IMPORT_EXCEL"]).default("IMPORT_CSV"),
    rows: z.array(importExportJobRowSchema).min(1).max(5000),
  }),
  z.object({
    mode: z.literal("ERROR_REPORTS"),
    source: z.enum(["IMPORT_CSV", "IMPORT_EXCEL"]).default("IMPORT_CSV"),
    rows: z.array(importErrorReportRowSchema).min(1).max(5000),
  }),
]);
export type ImportPreviewRequest = z.infer<typeof importPreviewRequestSchema>;

export const importCommitRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("EXPORT_JOBS"),
    source: z.enum(["IMPORT_CSV", "IMPORT_EXCEL"]).default("IMPORT_CSV"),
    skipInvalid: z.boolean().default(true),
    rows: z.array(importExportJobRowSchema).min(1).max(5000),
  }),
  z.object({
    mode: z.literal("ERROR_REPORTS"),
    source: z.enum(["IMPORT_CSV", "IMPORT_EXCEL"]).default("IMPORT_CSV"),
    skipInvalid: z.boolean().default(true),
    rows: z.array(importErrorReportRowSchema).min(1).max(5000),
  }),
]);
export type ImportCommitRequest = z.infer<typeof importCommitRequestSchema>;
