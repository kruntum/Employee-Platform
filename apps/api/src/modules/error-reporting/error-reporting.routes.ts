import { ERROR_CODES, PERMISSIONS } from "@employee-platform/shared";
import {
  checkDuplicateQuerySchema,
  createErrorLookupSchema,
  createErrorReportSchema,
  createExportJobSchema,
  errorAnalyticsQuerySchema,
  importCommitRequestSchema,
  importPreviewRequestSchema,
  listErrorReportsQuerySchema,
  listExportJobsQuerySchema,
  updateErrorLookupSchema,
  updateErrorReportSchema,
  updateExportJobSchema,
  uuidSchema,
} from "@employee-platform/validation";
import { Hono } from "hono";
import {
  requireAuth,
  requirePermission,
  type AuthVariables,
} from "../../middleware/auth";
import { AppError } from "../../shared/app-error";
import { extractRequestMeta } from "../../shared/request-meta";
import { getErrorAnalytics } from "./error-analytics.service";
import { commitImport, previewImport } from "./error-import.service";
import {
  checkDuplicateErrorReport,
  createCostType,
  createDocumentType,
  createErrorReport,
  createExportJob,
  deleteErrorReport,
  getErrorReportById,
  listCostTypes,
  listDocumentTypes,
  listErrorReports,
  listExportJobs,
  updateCostType,
  updateDocumentType,
  updateErrorReport,
  updateExportJob,
} from "./error-reporting.service";

export const errorReportingRoutes = new Hono<{ Variables: AuthVariables }>();

errorReportingRoutes.use("*", requireAuth);

// ---- Lookup Options ----
errorReportingRoutes.get(
  "/document-types",
  requirePermission(PERMISSIONS.ERROR_RECORD_VIEW),
  async (c) => {
    const data = await listDocumentTypes();
    return c.json({ success: true, data }, 200);
  }
);

errorReportingRoutes.post(
  "/document-types",
  requirePermission(PERMISSIONS.ERROR_RECORD_MANAGE),
  async (c) => {
    const authUser = c.get("authUser");
    const body = createErrorLookupSchema.parse(await c.req.json());
    const data = await createDocumentType(
      body,
      authUser.id,
      extractRequestMeta(c)
    );
    return c.json({ success: true, data }, 201);
  }
);

errorReportingRoutes.patch(
  "/document-types/:id",
  requirePermission(PERMISSIONS.ERROR_RECORD_MANAGE),
  async (c) => {
    const authUser = c.get("authUser");
    const id = uuidSchema.parse(c.req.param("id"));
    const body = updateErrorLookupSchema.parse(await c.req.json());
    const data = await updateDocumentType(
      id,
      body,
      authUser.id,
      extractRequestMeta(c)
    );
    return c.json({ success: true, data }, 200);
  }
);

errorReportingRoutes.get(
  "/cost-types",
  requirePermission(PERMISSIONS.ERROR_RECORD_VIEW),
  async (c) => {
    const data = await listCostTypes();
    return c.json({ success: true, data }, 200);
  }
);

errorReportingRoutes.post(
  "/cost-types",
  requirePermission(PERMISSIONS.ERROR_RECORD_MANAGE),
  async (c) => {
    const authUser = c.get("authUser");
    const body = createErrorLookupSchema.parse(await c.req.json());
    const data = await createCostType(body, authUser.id, extractRequestMeta(c));
    return c.json({ success: true, data }, 201);
  }
);

errorReportingRoutes.patch(
  "/cost-types/:id",
  requirePermission(PERMISSIONS.ERROR_RECORD_MANAGE),
  async (c) => {
    const authUser = c.get("authUser");
    const id = uuidSchema.parse(c.req.param("id"));
    const body = updateErrorLookupSchema.parse(await c.req.json());
    const data = await updateCostType(
      id,
      body,
      authUser.id,
      extractRequestMeta(c)
    );
    return c.json({ success: true, data }, 200);
  }
);

// ---- Export Jobs ----
errorReportingRoutes.get(
  "/export-jobs",
  requirePermission(PERMISSIONS.ERROR_RECORD_VIEW),
  async (c) => {
    const query = listExportJobsQuerySchema.parse(c.req.query());
    const result = await listExportJobs(query);
    return c.json({ success: true, data: result.items, meta: result.meta }, 200);
  }
);

errorReportingRoutes.post(
  "/export-jobs",
  requirePermission(PERMISSIONS.ERROR_RECORD_CREATE),
  async (c) => {
    const authUser = c.get("authUser");
    const body = createExportJobSchema.parse(await c.req.json());
    const data = await createExportJob(
      body,
      authUser.id,
      extractRequestMeta(c)
    );
    return c.json({ success: true, data }, 201);
  }
);

errorReportingRoutes.patch(
  "/export-jobs/:id",
  requirePermission(PERMISSIONS.ERROR_RECORD_MANAGE),
  async (c) => {
    const authUser = c.get("authUser");
    const id = uuidSchema.parse(c.req.param("id"));
    const body = updateExportJobSchema.parse(await c.req.json());
    const data = await updateExportJob(
      id,
      body,
      authUser.id,
      extractRequestMeta(c)
    );
    return c.json({ success: true, data }, 200);
  }
);

// ---- Analytics & Cost Summary ----
errorReportingRoutes.get(
  "/analytics",
  requirePermission(PERMISSIONS.ERROR_RECORD_COST_VIEW),
  async (c) => {
    const query = errorAnalyticsQuerySchema.parse(c.req.query());
    const data = await getErrorAnalytics(query);
    return c.json({ success: true, data }, 200);
  }
);

// ---- Duplicate Check ----
errorReportingRoutes.get(
  "/check-duplicate",
  requirePermission(PERMISSIONS.ERROR_RECORD_VIEW),
  async (c) => {
    const query = checkDuplicateQuerySchema.parse(c.req.query());
    const data = await checkDuplicateErrorReport(query);
    return c.json({ success: true, data }, 200);
  }
);

function assertAnyImportPermission(authUser: AuthVariables["authUser"]) {
  const isSuperAdmin = authUser.roles.some((r) => r.code === "SUPER_ADMIN");
  if (isSuperAdmin) return;
  if (
    !authUser.permissions.includes(PERMISSIONS.EXPORT_JOB_IMPORT) &&
    !authUser.permissions.includes(PERMISSIONS.ERROR_RECORD_IMPORT)
  ) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "You do not have permission to perform this action",
    });
  }
}

function assertImportPermission(
  authUser: AuthVariables["authUser"],
  mode: "EXPORT_JOBS" | "ERROR_REPORTS"
) {
  const isSuperAdmin = authUser.roles.some((r) => r.code === "SUPER_ADMIN");
  if (isSuperAdmin) return;
  const required =
    mode === "EXPORT_JOBS"
      ? PERMISSIONS.EXPORT_JOB_IMPORT
      : PERMISSIONS.ERROR_RECORD_IMPORT;
  if (!authUser.permissions.includes(required)) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "You do not have permission to perform this import",
    });
  }
}

// ---- CSV / Excel Import ----
errorReportingRoutes.post("/import/preview", async (c) => {
  const authUser = c.get("authUser");
  assertAnyImportPermission(authUser);
  const body = importPreviewRequestSchema.parse(await c.req.json());
  assertImportPermission(authUser, body.mode);
  const data = await previewImport(body);
  return c.json({ success: true, data }, 200);
});

errorReportingRoutes.post("/import/commit", async (c) => {
  const authUser = c.get("authUser");
  assertAnyImportPermission(authUser);
  const body = importCommitRequestSchema.parse(await c.req.json());
  assertImportPermission(authUser, body.mode);
  const data = await commitImport(body, authUser.id, extractRequestMeta(c));
  return c.json({ success: true, data }, 201);
});

// ---- Error Reports CRUD ----
errorReportingRoutes.get(
  "/",
  requirePermission(PERMISSIONS.ERROR_RECORD_VIEW),
  async (c) => {
    const query = listErrorReportsQuerySchema.parse(c.req.query());
    const result = await listErrorReports(query);
    return c.json({ success: true, data: result.items, meta: result.meta }, 200);
  }
);

errorReportingRoutes.get(
  "/:id",
  requirePermission(PERMISSIONS.ERROR_RECORD_VIEW),
  async (c) => {
    const id = uuidSchema.parse(c.req.param("id"));
    const data = await getErrorReportById(id);
    return c.json({ success: true, data }, 200);
  }
);

errorReportingRoutes.post(
  "/",
  requirePermission(PERMISSIONS.ERROR_RECORD_CREATE),
  async (c) => {
    const authUser = c.get("authUser");
    const body = createErrorReportSchema.parse(await c.req.json());
    const data = await createErrorReport(
      body,
      authUser.id,
      extractRequestMeta(c)
    );
    return c.json({ success: true, data }, 201);
  }
);

errorReportingRoutes.patch(
  "/:id",
  requirePermission(PERMISSIONS.ERROR_RECORD_MANAGE),
  async (c) => {
    const authUser = c.get("authUser");
    const id = uuidSchema.parse(c.req.param("id"));
    const body = updateErrorReportSchema.parse(await c.req.json());
    const data = await updateErrorReport(
      id,
      body,
      authUser.id,
      extractRequestMeta(c)
    );
    return c.json({ success: true, data }, 200);
  }
);

errorReportingRoutes.delete(
  "/:id",
  requirePermission(PERMISSIONS.ERROR_RECORD_MANAGE),
  async (c) => {
    const authUser = c.get("authUser");
    const id = uuidSchema.parse(c.req.param("id"));
    await deleteErrorReport(id, authUser.id, extractRequestMeta(c));
    return c.json({ success: true, data: { deleted: true } }, 200);
  }
);
