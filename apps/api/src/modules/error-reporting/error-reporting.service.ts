import type {
  CurrencyCostTotal,
  DuplicateCheckResult,
  ErrorCostItem,
  ErrorLookupOption,
  ErrorReportItem,
  ExportJobItem,
  PaginationMeta,
} from "@employee-platform/shared";
import { ERROR_CODES } from "@employee-platform/shared";
import type {
  CreateErrorLookupInput,
  CreateErrorReportInput,
  CreateExportJobInput,
  ListErrorReportsQuery,
  ListExportJobsQuery,
  UpdateErrorLookupInput,
  UpdateErrorReportInput,
  UpdateExportJobInput,
} from "@employee-platform/validation";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  ne,
  or,
} from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { db } from "../../lib/db";
import { AppError } from "../../shared/app-error";
import type { RequestMeta } from "../../shared/request-meta";

// ---- Lookup Options ----

export async function updateDocumentType(
  id: string,
  input: UpdateErrorLookupInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<ErrorLookupOption> {
  const [existing] = await db
    .select()
    .from(schema.errorDocumentTypes)
    .where(eq(schema.errorDocumentTypes.id, id))
    .limit(1);
  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Document type not found",
    });
  }
  const nextCode = input.code ? input.code.toUpperCase() : existing.code;
  const nextName = input.name ?? existing.name;

  if (nextCode !== existing.code || nextName !== existing.name) {
    const [dup] = await db
      .select({ id: schema.errorDocumentTypes.id })
      .from(schema.errorDocumentTypes)
      .where(
        and(
          ne(schema.errorDocumentTypes.id, id),
          or(
            eq(schema.errorDocumentTypes.code, nextCode),
            eq(schema.errorDocumentTypes.name, nextName)
          )
        )
      )
      .limit(1);
    if (dup) {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message: "Document type code or name already exists",
      });
    }
  }

  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(schema.errorDocumentTypes)
      .set({
        code: nextCode,
        name: nextName,
        description:
          input.description !== undefined
            ? input.description
            : existing.description,
        isActive: input.isActive !== undefined ? input.isActive : existing.isActive,
        updatedAt: new Date(),
      })
      .where(eq(schema.errorDocumentTypes.id, id))
      .returning();

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "error_document_type.updated",
      resourceType: "error_document_type",
      resourceId: id,
      summary: `Updated export document type '${row!.code} — ${row!.name}'`,
      metadata: { isActive: row!.isActive },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });

    return {
      id: row!.id,
      code: row!.code,
      name: row!.name,
      description: row!.description,
      isActive: row!.isActive,
    };
  });
}

export async function updateCostType(
  id: string,
  input: UpdateErrorLookupInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<ErrorLookupOption> {
  const [existing] = await db
    .select()
    .from(schema.errorCostTypes)
    .where(eq(schema.errorCostTypes.id, id))
    .limit(1);
  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Cost type not found",
    });
  }
  const nextCode = input.code ? input.code.toUpperCase() : existing.code;
  const nextName = input.name ?? existing.name;

  if (nextCode !== existing.code || nextName !== existing.name) {
    const [dup] = await db
      .select({ id: schema.errorCostTypes.id })
      .from(schema.errorCostTypes)
      .where(
        and(
          ne(schema.errorCostTypes.id, id),
          or(
            eq(schema.errorCostTypes.code, nextCode),
            eq(schema.errorCostTypes.name, nextName)
          )
        )
      )
      .limit(1);
    if (dup) {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message: "Cost type code or name already exists",
      });
    }
  }

  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(schema.errorCostTypes)
      .set({
        code: nextCode,
        name: nextName,
        description:
          input.description !== undefined
            ? input.description
            : existing.description,
        isActive: input.isActive !== undefined ? input.isActive : existing.isActive,
        updatedAt: new Date(),
      })
      .where(eq(schema.errorCostTypes.id, id))
      .returning();

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "error_cost_type.updated",
      resourceType: "error_cost_type",
      resourceId: id,
      summary: `Updated error cost type '${row!.code} — ${row!.name}'`,
      metadata: { isActive: row!.isActive },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });

    return {
      id: row!.id,
      code: row!.code,
      name: row!.name,
      description: row!.description,
      isActive: row!.isActive,
    };
  });
}

export async function listDocumentTypes(): Promise<ErrorLookupOption[]> {
  const rows = await db
    .select()
    .from(schema.errorDocumentTypes)
    .orderBy(asc(schema.errorDocumentTypes.name));
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    isActive: r.isActive,
  }));
}

export async function createDocumentType(
  input: CreateErrorLookupInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<ErrorLookupOption> {
  const code = input.code.toUpperCase();
  const [dup] = await db
    .select({ id: schema.errorDocumentTypes.id })
    .from(schema.errorDocumentTypes)
    .where(
      or(
        eq(schema.errorDocumentTypes.code, code),
        eq(schema.errorDocumentTypes.name, input.name)
      )
    )
    .limit(1);
  if (dup) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message: "Document type code or name already exists",
    });
  }

  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(schema.errorDocumentTypes)
      .values({
        code,
        name: input.name,
        description: input.description ?? null,
        isActive: input.isActive ?? true,
      })
      .returning();
    if (!row) {
      throw new AppError({
        statusCode: 500,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: "Failed to create document type",
      });
    }
    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "error_document_type.created",
      resourceType: "error_document_type",
      resourceId: row.id,
      summary: `Created export document type '${row.code} — ${row.name}'`,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      description: row.description,
      isActive: row.isActive,
    };
  });
}

export async function listCostTypes(): Promise<ErrorLookupOption[]> {
  const rows = await db
    .select()
    .from(schema.errorCostTypes)
    .orderBy(asc(schema.errorCostTypes.name));
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    isActive: r.isActive,
  }));
}

export async function createCostType(
  input: CreateErrorLookupInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<ErrorLookupOption> {
  const code = input.code.toUpperCase();
  const [dup] = await db
    .select({ id: schema.errorCostTypes.id })
    .from(schema.errorCostTypes)
    .where(
      or(
        eq(schema.errorCostTypes.code, code),
        eq(schema.errorCostTypes.name, input.name)
      )
    )
    .limit(1);
  if (dup) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message: "Cost type code or name already exists",
    });
  }

  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(schema.errorCostTypes)
      .values({
        code,
        name: input.name,
        description: input.description ?? null,
        isActive: input.isActive ?? true,
      })
      .returning();
    if (!row) {
      throw new AppError({
        statusCode: 500,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: "Failed to create cost type",
      });
    }
    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "error_cost_type.created",
      resourceType: "error_cost_type",
      resourceId: row.id,
      summary: `Created error cost type '${row.code} — ${row.name}'`,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      description: row.description,
      isActive: row.isActive,
    };
  });
}

// ---- Hydration Helpers ----

async function loadReferenceMaps() {
  const [depts, positions, employees, docTypes, costTypes] = await Promise.all([
    db.select().from(schema.departments),
    db.select().from(schema.positions),
    db.select().from(schema.employeeProfiles),
    db.select().from(schema.errorDocumentTypes),
    db.select().from(schema.errorCostTypes),
  ]);

  return {
    deptMap: new Map(
      depts.map((d) => [d.id, { id: d.id, code: d.code, name: d.name }])
    ),
    posMap: new Map(
      positions.map((p) => [p.id, { id: p.id, code: p.code, name: p.name }])
    ),
    empMap: new Map(
      employees.map((e) => [
        e.id,
        {
          id: e.id,
          employeeCode: e.employeeCode,
          firstName: e.firstName,
          lastName: e.lastName,
          nickname: e.nickname,
          departmentId: e.departmentId,
          positionId: e.positionId,
        },
      ])
    ),
    docTypeMap: new Map(
      docTypes.map((dt) => [dt.id, { id: dt.id, code: dt.code, name: dt.name }])
    ),
    costTypeMap: new Map(
      costTypes.map((ct) => [ct.id, { id: ct.id, code: ct.code, name: ct.name }])
    ),
  };
}

// ---- Export Jobs ----

export async function listExportJobs(
  query: ListExportJobsQuery
): Promise<{ items: ExportJobItem[]; meta: PaginationMeta }> {
  const offset = (query.page - 1) * query.pageSize;
  const conditions = [];

  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(
      or(
        ilike(schema.exportJobs.jobCode, pattern),
        ilike(schema.exportJobs.invoiceNo, pattern),
        ilike(schema.exportJobs.containerNo, pattern),
        ilike(schema.exportJobs.shipmentRef, pattern)
      )
    );
  }
  if (query.from) conditions.push(gte(schema.exportJobs.exportDate, query.from));
  if (query.to) conditions.push(lte(schema.exportJobs.exportDate, query.to));
  if (query.departmentId) {
    conditions.push(eq(schema.exportJobs.operatorDepartmentId, query.departmentId));
  }
  if (query.employeeId) {
    conditions.push(eq(schema.exportJobs.operatorEmployeeId, query.employeeId));
  }
  if (query.documentTypeId) {
    conditions.push(eq(schema.exportJobs.documentTypeId, query.documentTypeId));
  }
  if (query.dataCompleteness) {
    conditions.push(eq(schema.exportJobs.dataCompleteness, query.dataCompleteness));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const [countRow] = await db
    .select({ total: count() })
    .from(schema.exportJobs)
    .where(whereClause);
  const total = Number(countRow?.total ?? 0);

  const rows = await db
    .select()
    .from(schema.exportJobs)
    .where(whereClause)
    .orderBy(desc(schema.exportJobs.exportDate), desc(schema.exportJobs.createdAt))
    .limit(query.pageSize)
    .offset(offset);

  const jobIds = rows.map((r) => r.id);
  const errCounts =
    jobIds.length > 0
      ? await db
          .select({
            exportJobId: schema.errorReports.exportJobId,
            cnt: count(),
          })
          .from(schema.errorReports)
          .where(inArray(schema.errorReports.exportJobId, jobIds))
          .groupBy(schema.errorReports.exportJobId)
      : [];
  const errCountMap = new Map(errCounts.map((r) => [r.exportJobId, Number(r.cnt)]));
  const refs = await loadReferenceMaps();

  return {
    items: rows.map((j) => {
      const emp = j.operatorEmployeeId ? refs.empMap.get(j.operatorEmployeeId) : null;
      return {
        id: j.id,
        jobCode: j.jobCode,
        exportDate: j.exportDate,
        invoiceNo: j.invoiceNo,
        containerNo: j.containerNo,
        shipmentRef: j.shipmentRef,
        documentType: j.documentTypeId
          ? (refs.docTypeMap.get(j.documentTypeId) ?? null)
          : null,
        operatorDepartment: j.operatorDepartmentId
          ? (refs.deptMap.get(j.operatorDepartmentId) ?? null)
          : null,
        operatorEmployee: emp
          ? {
              id: emp.id,
              employeeCode: emp.employeeCode,
              firstName: emp.firstName,
              lastName: emp.lastName,
              nickname: emp.nickname,
            }
          : null,
        operatorPosition: j.operatorPositionId
          ? (refs.posMap.get(j.operatorPositionId) ?? null)
          : null,
        source: j.source,
        dataCompleteness: j.dataCompleteness,
        errorReportCount: errCountMap.get(j.id) ?? 0,
        rawImportData: j.rawImportData ?? null,
        createdAt: j.createdAt.toISOString(),
        updatedAt: j.updatedAt.toISOString(),
      };
    }),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function createExportJob(
  input: CreateExportJobInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<ExportJobItem> {
  const [dup] = await db
    .select({ id: schema.exportJobs.id })
    .from(schema.exportJobs)
    .where(eq(schema.exportJobs.jobCode, input.jobCode))
    .limit(1);
  if (dup) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message: `Export job code '${input.jobCode}' already exists`,
    });
  }

  let operatorDepartmentId = input.operatorDepartmentId ?? null;
  let operatorPositionId = input.operatorPositionId ?? null;

  if (input.operatorEmployeeId) {
    const [emp] = await db
      .select({
        departmentId: schema.employeeProfiles.departmentId,
        positionId: schema.employeeProfiles.positionId,
      })
      .from(schema.employeeProfiles)
      .where(eq(schema.employeeProfiles.id, input.operatorEmployeeId))
      .limit(1);
    if (!emp) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Operator employee not found",
      });
    }
    if (!operatorDepartmentId) operatorDepartmentId = emp.departmentId;
    if (!operatorPositionId) operatorPositionId = emp.positionId;
  }

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(schema.exportJobs)
      .values({
        jobCode: input.jobCode,
        exportDate: input.exportDate,
        invoiceNo: input.invoiceNo,
        containerNo: input.containerNo ?? null,
        shipmentRef: input.shipmentRef ?? null,
        documentTypeId: input.documentTypeId ?? null,
        operatorDepartmentId,
        operatorEmployeeId: input.operatorEmployeeId ?? null,
        operatorPositionId,
        source: input.source ?? "MANUAL",
        dataCompleteness: input.dataCompleteness ?? "COMPLETE",
        createdBy: actorUserId,
        updatedBy: actorUserId,
      })
      .returning();

    if (!row) {
      throw new AppError({
        statusCode: 500,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: "Failed to create export job",
      });
    }

    // Reconcile any ERROR_ONLY_PLACEHOLDER matching (invoiceNo, containerNo)
    if (row.dataCompleteness !== "ERROR_ONLY_PLACEHOLDER") {
      const placeholders = await tx
        .select({
          id: schema.exportJobs.id,
          invoiceNo: schema.exportJobs.invoiceNo,
          containerNo: schema.exportJobs.containerNo,
        })
        .from(schema.exportJobs)
        .where(
          and(
            eq(schema.exportJobs.dataCompleteness, "ERROR_ONLY_PLACEHOLDER"),
            ilike(schema.exportJobs.invoiceNo, row.invoiceNo.trim())
          )
        );
      const rowCont = (row.containerNo ?? "").trim().toUpperCase();
      const matchedIds = placeholders
        .filter((ph) => {
          const phCont = (ph.containerNo ?? "").trim().toUpperCase();
          return ph.id !== row.id && (phCont === rowCont || phCont === "");
        })
        .map((ph) => ph.id);
      if (matchedIds.length > 0) {
        await tx
          .update(schema.errorReports)
          .set({ exportJobId: row.id, updatedAt: new Date() })
          .where(inArray(schema.errorReports.exportJobId, matchedIds));
        await tx
          .delete(schema.exportJobs)
          .where(inArray(schema.exportJobs.id, matchedIds));
      }
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "export_job.created",
      resourceType: "export_job",
      resourceId: row.id,
      summary: `Created export job '${row.jobCode}' (Invoice ${row.invoiceNo})`,
      metadata: { jobCode: row.jobCode, invoiceNo: row.invoiceNo },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });

    return row;
  });

  const list = await listExportJobs({
    page: 1,
    pageSize: 1,
    search: created.jobCode,
    sortOrder: "desc",
  });
  const found = list.items.find((i) => i.id === created.id);
  if (!found) {
    throw new AppError({
      statusCode: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Failed to hydrate created export job",
    });
  }
  return found;
}

export async function updateExportJob(
  id: string,
  input: UpdateExportJobInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<ExportJobItem> {
  const [existing] = await db
    .select()
    .from(schema.exportJobs)
    .where(eq(schema.exportJobs.id, id))
    .limit(1);
  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Export job not found",
    });
  }

  if (input.jobCode && input.jobCode !== existing.jobCode) {
    const [dup] = await db
      .select({ id: schema.exportJobs.id })
      .from(schema.exportJobs)
      .where(
        and(
          ne(schema.exportJobs.id, id),
          eq(schema.exportJobs.jobCode, input.jobCode)
        )
      )
      .limit(1);
    if (dup) {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message: `Export job code '${input.jobCode}' already exists`,
      });
    }
  }

  let operatorPositionId = input.operatorPositionId;
  let operatorDepartmentId = input.operatorDepartmentId;
  if (input.operatorEmployeeId) {
    const [emp] = await db
      .select({
        departmentId: schema.employeeProfiles.departmentId,
        positionId: schema.employeeProfiles.positionId,
      })
      .from(schema.employeeProfiles)
      .where(eq(schema.employeeProfiles.id, input.operatorEmployeeId))
      .limit(1);
    if (emp) {
      if (operatorDepartmentId === undefined)
        operatorDepartmentId = emp.departmentId;
      if (operatorPositionId === undefined) operatorPositionId = emp.positionId;
    }
  }

  await db.transaction(async (tx) => {
    await tx
      .update(schema.exportJobs)
      .set({
        ...(input.jobCode !== undefined ? { jobCode: input.jobCode } : {}),
        ...(input.exportDate !== undefined
          ? { exportDate: input.exportDate }
          : {}),
        ...(input.invoiceNo !== undefined ? { invoiceNo: input.invoiceNo } : {}),
        ...(input.containerNo !== undefined
          ? { containerNo: input.containerNo }
          : {}),
        ...(input.shipmentRef !== undefined
          ? { shipmentRef: input.shipmentRef }
          : {}),
        ...(input.documentTypeId !== undefined
          ? { documentTypeId: input.documentTypeId }
          : {}),
        ...(operatorDepartmentId !== undefined
          ? { operatorDepartmentId }
          : {}),
        ...(input.operatorEmployeeId !== undefined
          ? { operatorEmployeeId: input.operatorEmployeeId }
          : {}),
        ...(operatorPositionId !== undefined ? { operatorPositionId } : {}),
        ...(input.dataCompleteness !== undefined
          ? { dataCompleteness: input.dataCompleteness }
          : {}),
        updatedBy: actorUserId,
      })
      .where(eq(schema.exportJobs.id, id));

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "export_job.updated",
      resourceType: "export_job",
      resourceId: id,
      summary: `Updated export job '${input.jobCode ?? existing.jobCode}'`,
      metadata: { updatedFields: Object.keys(input) },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  });

  const list = await listExportJobs({
    page: 1,
    pageSize: 5,
    search: input.jobCode ?? existing.jobCode,
    sortOrder: "desc",
  });
  const found = list.items.find((i) => i.id === id);
  if (!found) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Export job not found",
    });
  }
  return found;
}

// ---- Error Reports & Costs ----

function computeCostTotals(costs: ErrorCostItem[]): {
  costTotals: CurrencyCostTotal[];
  hasUnknownCost: boolean;
} {
  const byCurrency = new Map<string, CurrencyCostTotal>();
  let hasUnknownCost = false;

  for (const c of costs) {
    const entry = byCurrency.get(c.currency) ?? {
      currency: c.currency,
      totalAmount: 0,
      knownCostCount: 0,
      unknownCostCount: 0,
    };
    if (c.amount === null) {
      entry.unknownCostCount += 1;
      hasUnknownCost = true;
    } else {
      entry.totalAmount = Number(
        (entry.totalAmount + Number(c.amount)).toFixed(2)
      );
      entry.knownCostCount += 1;
    }
    byCurrency.set(c.currency, entry);
  }

  return {
    costTotals: Array.from(byCurrency.values()).sort((a, b) =>
      a.currency.localeCompare(b.currency)
    ),
    hasUnknownCost,
  };
}

async function hydrateErrorReports(
  reportRows: Array<typeof schema.errorReports.$inferSelect>
): Promise<ErrorReportItem[]> {
  if (reportRows.length === 0) return [];

  const reportIds = reportRows.map((r) => r.id);
  const jobIds = Array.from(new Set(reportRows.map((r) => r.exportJobId)));

  const [jobs, costRows, refs] = await Promise.all([
    db
      .select()
      .from(schema.exportJobs)
      .where(inArray(schema.exportJobs.id, jobIds)),
    db
      .select()
      .from(schema.errorCosts)
      .where(inArray(schema.errorCosts.errorReportId, reportIds))
      .orderBy(asc(schema.errorCosts.createdAt)),
    loadReferenceMaps(),
  ]);

  const jobMap = new Map(jobs.map((j) => [j.id, j]));
  const costsByReport = new Map<string, ErrorCostItem[]>();

  for (const c of costRows) {
    const ct = refs.costTypeMap.get(c.costTypeId) ?? {
      id: c.costTypeId,
      code: "UNKNOWN",
      name: "Unknown",
    };
    const list = costsByReport.get(c.errorReportId) ?? [];
    list.push({
      id: c.id,
      errorReportId: c.errorReportId,
      costType: ct,
      amount: c.amount,
      currency: c.currency,
      incurredDate: c.incurredDate,
      note: c.note,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    });
    costsByReport.set(c.errorReportId, list);
  }

  return reportRows.map((r) => {
    const job = jobMap.get(r.exportJobId)!;
    const opEmp = job.operatorEmployeeId
      ? refs.empMap.get(job.operatorEmployeeId)
      : null;
    const repEmp = r.reporterEmployeeId
      ? refs.empMap.get(r.reporterEmployeeId)
      : null;
    const respEmp = r.responsibleEmployeeId
      ? refs.empMap.get(r.responsibleEmployeeId)
      : null;
    const docType = refs.docTypeMap.get(r.documentTypeId) ?? {
      id: r.documentTypeId,
      code: "OTHER",
      name: "Other",
    };
    const costs = costsByReport.get(r.id) ?? [];
    const { costTotals, hasUnknownCost } = computeCostTotals(costs);

    return {
      id: r.id,
      exportJob: {
        id: job.id,
        jobCode: job.jobCode,
        exportDate: job.exportDate,
        invoiceNo: job.invoiceNo,
        containerNo: job.containerNo,
        shipmentRef: job.shipmentRef,
        dataCompleteness: job.dataCompleteness,
        operatorDepartment: job.operatorDepartmentId
          ? (refs.deptMap.get(job.operatorDepartmentId) ?? null)
          : null,
        operatorEmployee: opEmp
          ? {
              id: opEmp.id,
              employeeCode: opEmp.employeeCode,
              firstName: opEmp.firstName,
              lastName: opEmp.lastName,
              nickname: opEmp.nickname,
            }
          : null,
        operatorPosition: job.operatorPositionId
          ? (refs.posMap.get(job.operatorPositionId) ?? null)
          : null,
      },
      reportedDate: r.reportedDate,
      reporterEmployee: repEmp
        ? {
            id: repEmp.id,
            employeeCode: repEmp.employeeCode,
            firstName: repEmp.firstName,
            lastName: repEmp.lastName,
            nickname: repEmp.nickname,
          }
        : null,
      reporterExternalName: r.reporterExternalName,
      responsiblePartyType: r.responsiblePartyType,
      responsibleDepartment: r.responsibleDepartmentId
        ? (refs.deptMap.get(r.responsibleDepartmentId) ?? null)
        : null,
      responsibleEmployee: respEmp
        ? {
            id: respEmp.id,
            employeeCode: respEmp.employeeCode,
            firstName: respEmp.firstName,
            lastName: respEmp.lastName,
            nickname: respEmp.nickname,
          }
        : null,
      responsiblePosition: r.responsiblePositionId
        ? (refs.posMap.get(r.responsiblePositionId) ?? null)
        : null,
      responsibleExternalName: r.responsibleExternalName,
      documentType: docType,
      errorSummary: r.errorSummary,
      errorDescription: r.errorDescription,
      correctiveAction: r.correctiveAction,
      status: r.status,
      costs,
      costTotals,
      hasUnknownCost,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  });
}

export async function listErrorReports(
  query: ListErrorReportsQuery
): Promise<{ items: ErrorReportItem[]; meta: PaginationMeta }> {
  const offset = (query.page - 1) * query.pageSize;
  const conditions = [];

  if (query.year) {
    conditions.push(gte(schema.errorReports.reportedDate, `${query.year}-01-01`));
    conditions.push(lte(schema.errorReports.reportedDate, `${query.year}-12-31`));
  }
  if (query.from) {
    conditions.push(gte(schema.errorReports.reportedDate, query.from));
  }
  if (query.to) {
    conditions.push(lte(schema.errorReports.reportedDate, query.to));
  }
  if (query.departmentId) {
    conditions.push(
      eq(schema.errorReports.responsibleDepartmentId, query.departmentId)
    );
  }
  if (query.employeeId) {
    conditions.push(
      eq(schema.errorReports.responsibleEmployeeId, query.employeeId)
    );
  }
  if (query.positionId) {
    conditions.push(
      eq(schema.errorReports.responsiblePositionId, query.positionId)
    );
  }
  if (query.documentTypeId) {
    conditions.push(
      eq(schema.errorReports.documentTypeId, query.documentTypeId)
    );
  }
  if (query.responsiblePartyType) {
    conditions.push(
      eq(schema.errorReports.responsiblePartyType, query.responsiblePartyType)
    );
  }
  if (query.status) {
    conditions.push(eq(schema.errorReports.status, query.status));
  }
  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(
      or(
        ilike(schema.errorReports.errorSummary, pattern),
        ilike(schema.errorReports.errorDescription, pattern),
        ilike(schema.errorReports.reporterExternalName, pattern),
        ilike(schema.errorReports.responsibleExternalName, pattern),
        ilike(schema.exportJobs.invoiceNo, pattern),
        ilike(schema.exportJobs.containerNo, pattern),
        ilike(schema.exportJobs.jobCode, pattern)
      )
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ total: count() })
    .from(schema.errorReports)
    .innerJoin(
      schema.exportJobs,
      eq(schema.errorReports.exportJobId, schema.exportJobs.id)
    )
    .where(whereClause);
  const total = Number(countRow?.total ?? 0);

  const orderCol =
    query.sortBy === "reportedDate"
      ? schema.errorReports.reportedDate
      : query.sortBy === "status"
        ? schema.errorReports.status
        : schema.errorReports.createdAt;
  const orderExpr = query.sortOrder === "asc" ? asc(orderCol) : desc(orderCol);

  const joined = await db
    .select({ report: schema.errorReports })
    .from(schema.errorReports)
    .innerJoin(
      schema.exportJobs,
      eq(schema.errorReports.exportJobId, schema.exportJobs.id)
    )
    .where(whereClause)
    .orderBy(orderExpr, desc(schema.errorReports.createdAt))
    .limit(query.pageSize)
    .offset(offset);

  const items = await hydrateErrorReports(joined.map((j) => j.report));

  return {
    items,
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function getErrorReportById(id: string): Promise<ErrorReportItem> {
  const [row] = await db
    .select()
    .from(schema.errorReports)
    .where(eq(schema.errorReports.id, id))
    .limit(1);
  if (!row) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Error report not found",
    });
  }
  const [hydrated] = await hydrateErrorReports([row]);
  return hydrated!;
}

export async function checkDuplicateErrorReport(params: {
  invoiceNo: string;
  containerNo?: string;
  excludeId?: string;
}): Promise<DuplicateCheckResult> {
  const conditions = [eq(schema.exportJobs.invoiceNo, params.invoiceNo)];
  if (params.containerNo) {
    conditions.push(eq(schema.exportJobs.containerNo, params.containerNo));
  }
  if (params.excludeId) {
    conditions.push(ne(schema.errorReports.id, params.excludeId));
  }

  const rows = await db
    .select({
      id: schema.errorReports.id,
      reportedDate: schema.errorReports.reportedDate,
      invoiceNo: schema.exportJobs.invoiceNo,
      containerNo: schema.exportJobs.containerNo,
      errorSummary: schema.errorReports.errorSummary,
      status: schema.errorReports.status,
    })
    .from(schema.errorReports)
    .innerJoin(
      schema.exportJobs,
      eq(schema.errorReports.exportJobId, schema.exportJobs.id)
    )
    .where(and(...conditions))
    .orderBy(desc(schema.errorReports.reportedDate))
    .limit(10);

  return {
    hasDuplicates: rows.length > 0,
    matches: rows,
  };
}

export async function createErrorReport(
  input: CreateErrorReportInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<ErrorReportItem> {
  // Resolve or auto-create export_job
  let resolvedJob: typeof schema.exportJobs.$inferSelect | undefined;
  if (input.exportJobId) {
    const [job] = await db
      .select()
      .from(schema.exportJobs)
      .where(eq(schema.exportJobs.id, input.exportJobId))
      .limit(1);
    if (!job) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Selected export job does not exist",
      });
    }
    resolvedJob = job;
  } else if (input.invoiceNo) {
    const cleanInv = input.invoiceNo.trim();
    const cleanCont = input.containerNo?.trim() || null;
    const matchConds = [ilike(schema.exportJobs.invoiceNo, cleanInv)];
    if (cleanCont) {
      matchConds.push(ilike(schema.exportJobs.containerNo, cleanCont));
    }
    const candidates = await db
      .select()
      .from(schema.exportJobs)
      .where(and(...matchConds))
      .orderBy(desc(schema.exportJobs.createdAt))
      .limit(10);
    resolvedJob =
      candidates.find((j) => j.dataCompleteness !== "ERROR_ONLY_PLACEHOLDER") ??
      candidates[0];
  }

  let operatorDeptId = input.operatorDepartmentId ?? null;
  let operatorPosId: string | null = null;
  if (!resolvedJob && input.operatorEmployeeId) {
    const [opEmp] = await db
      .select({
        departmentId: schema.employeeProfiles.departmentId,
        positionId: schema.employeeProfiles.positionId,
      })
      .from(schema.employeeProfiles)
      .where(eq(schema.employeeProfiles.id, input.operatorEmployeeId))
      .limit(1);
    if (opEmp) {
      if (!operatorDeptId) operatorDeptId = opEmp.departmentId;
      operatorPosId = opEmp.positionId;
    }
  }

  // Default reporter to logged-in user if omitted
  let reporterEmployeeId = input.reporterEmployeeId ?? null;
  let reporterExternalName = input.reporterExternalName?.trim() || null;
  if (!reporterEmployeeId && !reporterExternalName) {
    const [actorEmp] = await db
      .select({ id: schema.employeeProfiles.id })
      .from(schema.employeeProfiles)
      .where(eq(schema.employeeProfiles.userId, actorUserId))
      .limit(1);
    if (actorEmp) {
      reporterEmployeeId = actorEmp.id;
    } else {
      const [actorUser] = await db
        .select({ name: schema.user.name })
        .from(schema.user)
        .where(eq(schema.user.id, actorUserId))
        .limit(1);
      reporterExternalName = actorUser?.name ?? "System";
    }
  }

  let responsibleDepartmentId = input.responsibleDepartmentId ?? null;
  let responsiblePositionId: string | null = null;
  if (input.responsibleEmployeeId) {
    const [emp] = await db
      .select({
        departmentId: schema.employeeProfiles.departmentId,
        positionId: schema.employeeProfiles.positionId,
      })
      .from(schema.employeeProfiles)
      .where(eq(schema.employeeProfiles.id, input.responsibleEmployeeId))
      .limit(1);
    if (!emp) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Selected responsible employee does not exist",
      });
    }
    if (!responsibleDepartmentId) responsibleDepartmentId = emp.departmentId;
    responsiblePositionId = emp.positionId;
  }

  const createdId = await db.transaction(async (tx) => {
    let job = resolvedJob;
    if (!job) {
      const cleanInv = input.invoiceNo!.trim();
      const shortRand = crypto.randomUUID().slice(0, 6).toUpperCase();
      const autoJobCode = `AUTO-${cleanInv.slice(0, 40)}-${shortRand}`;
      const [newJob] = await tx
        .insert(schema.exportJobs)
        .values({
          jobCode: autoJobCode,
          exportDate: input.exportDate ?? input.reportedDate,
          invoiceNo: cleanInv,
          containerNo: input.containerNo?.trim() || null,
          documentTypeId: input.documentTypeId,
          operatorDepartmentId: operatorDeptId,
          operatorEmployeeId: input.operatorEmployeeId ?? null,
          operatorPositionId: operatorPosId,
          source: "MANUAL",
          dataCompleteness: "ERROR_ONLY_PLACEHOLDER",
          createdBy: actorUserId,
          updatedBy: actorUserId,
        })
        .returning();
      if (!newJob) {
        throw new AppError({
          statusCode: 500,
          code: ERROR_CODES.INTERNAL_ERROR,
          message: "Failed to auto-create export job",
        });
      }
      job = newJob;
    }

    const [report] = await tx
      .insert(schema.errorReports)
      .values({
        exportJobId: job.id,
        reportedDate: input.reportedDate,
        reporterEmployeeId,
        reporterExternalName,
        responsiblePartyType: input.responsiblePartyType,
        responsibleDepartmentId,
        responsibleEmployeeId: input.responsibleEmployeeId ?? null,
        responsiblePositionId,
        responsibleExternalName: input.responsibleExternalName ?? null,
        documentTypeId: input.documentTypeId,
        errorSummary: input.errorSummary,
        errorDescription: input.errorDescription ?? null,
        correctiveAction: input.correctiveAction ?? null,
        status: input.status ?? "OPEN",
        createdBy: actorUserId,
        updatedBy: actorUserId,
      })
      .returning({ id: schema.errorReports.id });

    if (!report) {
      throw new AppError({
        statusCode: 500,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: "Failed to create error report",
      });
    }

    if (input.costs && input.costs.length > 0) {
      for (const c of input.costs) {
        await tx.insert(schema.errorCosts).values({
          errorReportId: report.id,
          costTypeId: c.costTypeId,
          amount:
            c.amount === null || c.amount === undefined
              ? null
              : Number(c.amount).toFixed(2),
          currency: c.currency ?? "THB",
          incurredDate: c.incurredDate ?? null,
          note: c.note ?? null,
          createdBy: actorUserId,
          updatedBy: actorUserId,
        });
      }
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "error_report.created",
      resourceType: "error_report",
      resourceId: report.id,
      summary: `Logged error report on ${job.jobCode} (Invoice ${job.invoiceNo}): ${input.errorSummary}`,
      metadata: {
        exportJobId: job.id,
        responsiblePartyType: input.responsiblePartyType,
        costCount: input.costs?.length ?? 0,
      },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });

    return report.id;
  });

  return getErrorReportById(createdId);
}

export async function updateErrorReport(
  id: string,
  input: UpdateErrorReportInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<ErrorReportItem> {
  const [existing] = await db
    .select()
    .from(schema.errorReports)
    .where(eq(schema.errorReports.id, id))
    .limit(1);
  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Error report not found",
    });
  }

  let responsiblePositionId = existing.responsiblePositionId;
  let responsibleDepartmentId =
    input.responsibleDepartmentId !== undefined
      ? input.responsibleDepartmentId
      : existing.responsibleDepartmentId;

  if (
    input.responsibleEmployeeId !== undefined &&
    input.responsibleEmployeeId !== existing.responsibleEmployeeId
  ) {
    if (input.responsibleEmployeeId === null) {
      responsiblePositionId = null;
    } else {
      const [emp] = await db
        .select({
          departmentId: schema.employeeProfiles.departmentId,
          positionId: schema.employeeProfiles.positionId,
        })
        .from(schema.employeeProfiles)
        .where(eq(schema.employeeProfiles.id, input.responsibleEmployeeId))
        .limit(1);
      if (emp) {
        responsiblePositionId = emp.positionId;
        if (!responsibleDepartmentId) responsibleDepartmentId = emp.departmentId;
      }
    }
  }

  await db.transaction(async (tx) => {
    await tx
      .update(schema.errorReports)
      .set({
        ...(input.exportJobId !== undefined
          ? { exportJobId: input.exportJobId }
          : {}),
        ...(input.reportedDate !== undefined
          ? { reportedDate: input.reportedDate }
          : {}),
        ...(input.reporterEmployeeId !== undefined
          ? { reporterEmployeeId: input.reporterEmployeeId }
          : {}),
        ...(input.reporterExternalName !== undefined
          ? { reporterExternalName: input.reporterExternalName }
          : {}),
        ...(input.responsiblePartyType !== undefined
          ? { responsiblePartyType: input.responsiblePartyType }
          : {}),
        responsibleDepartmentId,
        ...(input.responsibleEmployeeId !== undefined
          ? { responsibleEmployeeId: input.responsibleEmployeeId }
          : {}),
        responsiblePositionId,
        ...(input.responsibleExternalName !== undefined
          ? { responsibleExternalName: input.responsibleExternalName }
          : {}),
        ...(input.documentTypeId !== undefined
          ? { documentTypeId: input.documentTypeId }
          : {}),
        ...(input.errorSummary !== undefined
          ? { errorSummary: input.errorSummary }
          : {}),
        ...(input.errorDescription !== undefined
          ? { errorDescription: input.errorDescription }
          : {}),
        ...(input.correctiveAction !== undefined
          ? { correctiveAction: input.correctiveAction }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        updatedBy: actorUserId,
      })
      .where(eq(schema.errorReports.id, id));

    if (input.costs !== undefined) {
      await tx
        .delete(schema.errorCosts)
        .where(eq(schema.errorCosts.errorReportId, id));

      for (const c of input.costs) {
        await tx.insert(schema.errorCosts).values({
          errorReportId: id,
          costTypeId: c.costTypeId,
          amount:
            c.amount === null || c.amount === undefined
              ? null
              : Number(c.amount).toFixed(2),
          currency: c.currency ?? "THB",
          incurredDate: c.incurredDate ?? null,
          note: c.note ?? null,
          createdBy: actorUserId,
          updatedBy: actorUserId,
        });
      }
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "error_report.updated",
      resourceType: "error_report",
      resourceId: id,
      summary: `Updated error report '${input.errorSummary ?? existing.errorSummary}'`,
      metadata: { updatedFields: Object.keys(input) },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  });

  return getErrorReportById(id);
}

export async function deleteErrorReport(
  id: string,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<void> {
  const [existing] = await db
    .select()
    .from(schema.errorReports)
    .where(eq(schema.errorReports.id, id))
    .limit(1);
  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Error report not found",
    });
  }

  await db.transaction(async (tx) => {
    await tx.delete(schema.errorReports).where(eq(schema.errorReports.id, id));
    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "error_report.deleted",
      resourceType: "error_report",
      resourceId: id,
      summary: `Deleted error report '${existing.errorSummary}'`,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  });
}
