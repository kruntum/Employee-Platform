import type {
  ImportCommitResponse,
  ImportPreviewResponse,
  ImportPreviewRowResult,
  ResponsiblePartyType,
} from "@employee-platform/shared";
import {
  ERROR_REPORT_STATUSES,
  RESPONSIBLE_PARTY_TYPES,
} from "@employee-platform/shared";
import type {
  ImportCommitRequest,
  ImportPreviewRequest,
} from "@employee-platform/validation";
import { eq, inArray } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { db } from "../../lib/db";
import type { RequestMeta } from "../../shared/request-meta";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PARTY_SET = new Set<string>(RESPONSIBLE_PARTY_TYPES);
const STATUS_SET = new Set<string>(ERROR_REPORT_STATUSES);

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2150 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

function formatIsoDate(year: number, month: number, day: number): string | null {
  const normalizedYear = year >= 2400 ? year - 543 : year;
  if (!isValidCalendarDate(normalizedYear, month, day)) return null;
  return `${String(normalizedYear).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Normalizes common Excel/CSV date strings to YYYY-MM-DD.
 * Supports ISO dates/timestamps, YYYY/MM/DD, DD/MM/YYYY (including Buddhist Era),
 * MM/DD/YYYY (when second component > 12), and Excel serial numbers.
 */
export function normalizeImportDate(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // ISO YYYY-MM-DD or YYYY-MM-DD HH:mm:ss / YYYY-MM-DDTHH:mm:ss
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(trimmed);
  if (isoMatch) {
    return formatIsoDate(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3])
    );
  }

  // DD/MM/YYYY or DD-MM-YYYY (with optional time); also handles MM/DD/YYYY if second part > 12
  const dmyMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})(?:[T\s].*)?$/.exec(trimmed);
  if (dmyMatch) {
    const p1 = Number(dmyMatch[1]);
    const p2 = Number(dmyMatch[2]);
    let year = Number(dmyMatch[3]);
    if (year < 100) year += year >= 70 ? 1900 : 2000;
    if (p2 > 12 && p1 <= 12) {
      return formatIsoDate(year, p1, p2);
    }
    return formatIsoDate(year, p2, p1);
  }

  // Excel serial date (e.g. 46095 -> 2026-03-14)
  if (/^\d{5}(?:\.\d+)?$/.test(trimmed)) {
    const serial = Math.floor(Number(trimmed));
    if (serial >= 25569 && serial <= 80000) {
      const utcMs = (serial - 25569) * 86400 * 1000;
      const d = new Date(utcMs);
      return formatIsoDate(
        d.getUTCFullYear(),
        d.getUTCMonth() + 1,
        d.getUTCDate()
      );
    }
  }

  return null;
}

function computeFingerprint(parts: Array<string | null | undefined>): string {
  const input = parts.map((p) => (p ?? "").trim().toLowerCase()).join("|");
  const hasher = new Bun.CryptoHasher("sha256");
  hasher.update(input);
  return hasher.digest("hex").slice(0, 64);
}

async function loadImportContext() {
  const [employees, departments, docTypes, costTypes, existingJobs, existingReports] =
    await Promise.all([
      db.select().from(schema.employeeProfiles),
      db.select().from(schema.departments),
      db.select().from(schema.errorDocumentTypes),
      db.select().from(schema.errorCostTypes),
      db
        .select({
          id: schema.exportJobs.id,
          jobCode: schema.exportJobs.jobCode,
          invoiceNo: schema.exportJobs.invoiceNo,
          containerNo: schema.exportJobs.containerNo,
          dataCompleteness: schema.exportJobs.dataCompleteness,
        })
        .from(schema.exportJobs),
      db
        .select({ importFingerprint: schema.errorReports.importFingerprint })
        .from(schema.errorReports),
    ]);

  // Exact match by employeeCode (case-insensitive, preserving leading zeros like "018")
  const empByCode = new Map(
    employees.map((e) => [e.employeeCode.trim().toUpperCase(), e])
  );
  // Unique fallback maps for Excel operator columns containing nickname or name
  const buildUniqueMap = (
    extractor: (e: (typeof employees)[number]) => string | null | undefined
  ) => {
    const counts = new Map<string, number>();
    const map = new Map<string, (typeof employees)[number]>();
    for (const e of employees) {
      const key = extractor(e)?.trim().toUpperCase();
      if (!key) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
      map.set(key, e);
    }
    for (const [k, c] of counts.entries()) {
      if (c > 1) map.delete(k);
    }
    return map;
  };
  const empByNickname = buildUniqueMap((e) => e.nickname);
  const empByFullName = buildUniqueMap((e) => `${e.firstName} ${e.lastName}`);
  const empByFirstName = buildUniqueMap((e) => e.firstName);
  const deptByCode = new Map(
    departments.map((d) => [d.code.trim().toUpperCase(), d])
  );
  const deptByName = new Map(
    departments.map((d) => [d.name.trim().toUpperCase(), d])
  );
  const docByCode = new Map(
    docTypes.map((d) => [d.code.trim().toUpperCase(), d])
  );
  const docByName = new Map(
    docTypes.map((d) => [d.name.trim().toUpperCase(), d])
  );
  const costByCode = new Map(
    costTypes.map((c) => [c.code.trim().toUpperCase(), c])
  );
  const jobByCode = new Map(
    existingJobs.map((j) => [j.jobCode.trim().toUpperCase(), j])
  );
  // Lookup existing export jobs by normalized (invoiceNo, containerNo), preferring real non-placeholder jobs
  const jobByInvCont = new Map<string, (typeof existingJobs)[number]>();
  for (const j of existingJobs) {
    const key = `${j.invoiceNo.trim().toUpperCase()}|${(j.containerNo ?? "").trim().toUpperCase()}`;
    const prev = jobByInvCont.get(key);
    if (
      !prev ||
      (prev.dataCompleteness === "ERROR_ONLY_PLACEHOLDER" &&
        j.dataCompleteness !== "ERROR_ONLY_PLACEHOLDER")
    ) {
      jobByInvCont.set(key, j);
    }
  }
  const existingFingerprints = new Set(
    existingReports
      .map((r) => r.importFingerprint)
      .filter((fp): fp is string => Boolean(fp))
  );

  return {
    empByCode,
    empByNickname,
    empByFullName,
    empByFirstName,
    deptByCode,
    deptByName,
    docByCode,
    docByName,
    costByCode,
    jobByCode,
    jobByInvCont,
    existingFingerprints,
  };
}

function matchExportJobEmployee(
  rawValue: string | undefined,
  ctx: Awaited<ReturnType<typeof loadImportContext>>
) {
  const key = rawValue?.trim().toUpperCase();
  if (!key) return null;
  return (
    ctx.empByCode.get(key) ??
    ctx.empByNickname.get(key) ??
    ctx.empByFullName.get(key) ??
    ctx.empByFirstName.get(key) ??
    null
  );
}

export async function previewImport(
  req: ImportPreviewRequest
): Promise<ImportPreviewResponse> {
  const ctx = await loadImportContext();
  const seenKeys = new Set<string>();
  const results: ImportPreviewRowResult[] = [];

  if (req.mode === "EXPORT_JOBS") {
    req.rows.forEach((row, idx) => {
      const errors: string[] = [];
      const warnings: string[] = [];

      const jobCode = row.jobCode?.trim() || "";
      const exportDate = normalizeImportDate(row.exportDate);
      const invoiceNo = row.invoiceNo?.trim() || "";

      if (!jobCode) errors.push("Missing Job Code / Work Order Number");
      if (!exportDate) {
        errors.push(
          `Invalid Export Date '${row.exportDate ?? ""}' (expected YYYY-MM-DD or DD/MM/YYYY)`
        );
      }
      if (!invoiceNo) errors.push("Missing Invoice No");

      const empRaw = row.operatorEmployeeCode?.trim();
      const matchedEmp = matchExportJobEmployee(empRaw, ctx);
      if (empRaw && !matchedEmp) {
        warnings.push(
          `Operator '${empRaw}' not matched in HR profiles (will be saved as PARTIAL_LEGACY with original value preserved)`
        );
      }

      const deptKey = row.operatorDepartmentCode?.trim().toUpperCase();
      const matchedDept = deptKey
        ? (ctx.deptByCode.get(deptKey) ?? ctx.deptByName.get(deptKey) ?? null)
        : null;
      if (deptKey && !matchedDept) {
        warnings.push(
          `Department '${row.operatorDepartmentCode}' not matched (will remain blank unless inferred from employee)`
        );
      }

      const docKey = row.documentTypeCode?.trim().toUpperCase();
      const matchedDoc = docKey
        ? (ctx.docByCode.get(docKey) ?? ctx.docByName.get(docKey) ?? null)
        : null;
      if (docKey && !matchedDoc) {
        warnings.push(
          `Unknown Document Type '${row.documentTypeCode}' (will remain blank)`
        );
      }

      const normKey = jobCode.toUpperCase();
      const normVal = (v?: string | null) => (v ?? "").trim().toUpperCase();
      const existingJob = normKey ? ctx.jobByCode.get(normKey) : undefined;
      const isFileDuplicate = Boolean(normKey) && seenKeys.has(normKey);

      let status: ImportPreviewRowResult["status"];
      if (errors.length > 0) {
        status = "ERROR";
      } else if (isFileDuplicate) {
        status = "DUPLICATE";
      } else if (existingJob) {
        const invoiceChanged =
          normVal(existingJob.invoiceNo) !== normVal(invoiceNo);
        const containerChanged =
          normVal(existingJob.containerNo) !== normVal(row.containerNo);

        if (invoiceChanged || containerChanged) {
          status = "UPDATE";
          const changes: string[] = [];
          if (invoiceChanged) {
            changes.push(`Invoice: '${existingJob.invoiceNo}' → '${invoiceNo}'`);
          }
          if (containerChanged) {
            changes.push(
              `Container: '${existingJob.containerNo ?? "—"}' → '${row.containerNo?.trim() || "—"}'`
            );
          }
          warnings.push(`Will update existing Work Order (${changes.join(", ")})`);
          seenKeys.add(normKey);
        } else {
          status = "DUPLICATE";
        }
      } else {
        status = "READY";
        if (normKey) seenKeys.add(normKey);
      }

      results.push({
        rowIndex: idx + 1,
        status,
        errors,
        warnings,
        matchedEmployee: matchedEmp
          ? {
              id: matchedEmp.id,
              employeeCode: matchedEmp.employeeCode,
              name: `${matchedEmp.firstName} ${matchedEmp.lastName}`,
            }
          : null,
        matchedDepartment: matchedDept
          ? {
              id: matchedDept.id,
              code: matchedDept.code,
              name: matchedDept.name,
            }
          : null,
        matchedDocumentType: matchedDoc
          ? { id: matchedDoc.id, code: matchedDoc.code, name: matchedDoc.name }
          : null,
        raw: row.raw ?? (row as unknown as Record<string, unknown>),
      });
    });
  } else {
    req.rows.forEach((row, idx) => {
      const errors: string[] = [];
      const warnings: string[] = [];

      const reportedDate = row.reportedDate?.trim() || "";
      const invoiceNo = row.invoiceNo?.trim() || "";
      const summary = row.errorSummary?.trim() || "";
      const partyRaw = row.responsiblePartyType?.trim().toUpperCase() || "";

      if (!reportedDate || !ISO_DATE_RE.test(reportedDate)) {
        errors.push("Invalid Reported Date (expected YYYY-MM-DD)");
      }
      if (!invoiceNo) errors.push("Missing Invoice No");
      if (!summary) errors.push("Missing Error Summary");
      if (!PARTY_SET.has(partyRaw)) {
        errors.push(
          `Invalid Responsible Party '${row.responsiblePartyType ?? ""}' (allowed: ${RESPONSIBLE_PARTY_TYPES.join(", ")})`
        );
      }

      const docKey = row.documentTypeCode?.trim().toUpperCase() || "";
      const matchedDoc = docKey
        ? (ctx.docByCode.get(docKey) ?? ctx.docByName.get(docKey) ?? null)
        : null;
      if (!matchedDoc) {
        errors.push(`Unmatched Document Type '${row.documentTypeCode ?? ""}'`);
      }

      const respEmpCode = row.responsibleEmployeeCode?.trim().toUpperCase();
      const matchedEmp = respEmpCode
        ? (ctx.empByCode.get(respEmpCode) ?? null)
        : null;
      if (respEmpCode && !matchedEmp) {
        errors.push(
          `Unmatched Responsible HR ID '${row.responsibleEmployeeCode}'`
        );
      }

      const respDeptKey = row.responsibleDepartmentCode?.trim().toUpperCase();
      const matchedDept = respDeptKey
        ? (ctx.deptByCode.get(respDeptKey) ??
          ctx.deptByName.get(respDeptKey) ??
          null)
        : null;
      if (respDeptKey && !matchedDept) {
        errors.push(
          `Unmatched Responsible Team '${row.responsibleDepartmentCode}'`
        );
      }

      const isInternal =
        partyRaw === "COMPANY_CUSTOMS" || partyRaw === "OTHER_DEPARTMENT";
      if (isInternal && !matchedDept && !matchedEmp) {
        errors.push("Internal responsible party requires Team or HR ID");
      }
      if (!isInternal && PARTY_SET.has(partyRaw) && !row.responsibleExternalName?.trim()) {
        errors.push("External responsible party requires external name");
      }

      const jobCode =
        row.jobCode?.trim() ||
        `${invoiceNo}${row.containerNo?.trim() ? `-${row.containerNo.trim()}` : ""}`;
      const invContKey = `${invoiceNo.toUpperCase()}|${(row.containerNo ?? "").trim().toUpperCase()}`;
      const matchedJob =
        (jobCode ? ctx.jobByCode.get(jobCode.toUpperCase()) : undefined) ??
        ctx.jobByInvCont.get(invContKey);
      if (!matchedJob) {
        warnings.push(
          "No matching Export Job found — will create ERROR_ONLY_PLACEHOLDER (excluded from error rate denominator)"
        );
      }

      if (
        row.costAmount !== undefined &&
        row.costAmount !== null &&
        String(row.costAmount).trim() !== ""
      ) {
        const parsedAmt = Number(row.costAmount);
        if (!Number.isFinite(parsedAmt) || parsedAmt < 0) {
          errors.push(`Invalid cost amount '${row.costAmount}'`);
        }
      }

      const fp = computeFingerprint([
        reportedDate,
        jobCode,
        invoiceNo,
        row.containerNo,
        partyRaw,
        summary,
      ]);
      const isDuplicate =
        ctx.existingFingerprints.has(fp) || seenKeys.has(fp);
      if (!isDuplicate) seenKeys.add(fp);

      const status: ImportPreviewRowResult["status"] =
        errors.length > 0 ? "ERROR" : isDuplicate ? "DUPLICATE" : "READY";

      results.push({
        rowIndex: idx + 1,
        status,
        errors,
        warnings,
        matchedEmployee: matchedEmp
          ? {
              id: matchedEmp.id,
              employeeCode: matchedEmp.employeeCode,
              name: `${matchedEmp.firstName} ${matchedEmp.lastName}`,
            }
          : null,
        matchedDepartment: matchedDept
          ? {
              id: matchedDept.id,
              code: matchedDept.code,
              name: matchedDept.name,
            }
          : null,
        matchedDocumentType: matchedDoc
          ? { id: matchedDoc.id, code: matchedDoc.code, name: matchedDoc.name }
          : null,
        raw: row.raw ?? (row as unknown as Record<string, unknown>),
      });
    });
  }

  return {
    mode: req.mode,
    totalRows: results.length,
    readyCount: results.filter((r) => r.status === "READY").length,
    updateCount: results.filter((r) => r.status === "UPDATE").length,
    duplicateCount: results.filter((r) => r.status === "DUPLICATE").length,
    errorCount: results.filter((r) => r.status === "ERROR").length,
    rows: results,
  };
}

export async function commitImport(
  req: ImportCommitRequest,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<ImportCommitResponse> {
  const preview = await previewImport({
    mode: req.mode,
    source: req.source,
    rows: req.rows,
  } as ImportPreviewRequest);

  const ctx = await loadImportContext();
  let insertedCount = 0;
  let updatedCount = 0;
  let skippedDuplicateCount = 0;
  let skippedErrorCount = 0;
  let placeholderJobsCreated = 0;

  await db.transaction(async (tx) => {
    if (req.mode === "EXPORT_JOBS") {
      const toInsert: Array<typeof schema.exportJobs.$inferInsert> = [];
      const landedRealJobs: Array<{
        id: string;
        invoiceNo: string;
        containerNo: string | null;
      }> = [];

      for (let i = 0; i < req.rows.length; i++) {
        const row = req.rows[i]!;
        const check = preview.rows[i]!;
        if (check.status === "DUPLICATE") {
          skippedDuplicateCount += 1;
          continue;
        }
        if (check.status === "ERROR") {
          skippedErrorCount += 1;
          continue;
        }

        const emp = matchExportJobEmployee(row.operatorEmployeeCode, ctx);
        const dept = row.operatorDepartmentCode
          ? (ctx.deptByCode.get(
              row.operatorDepartmentCode.trim().toUpperCase()
            ) ??
            ctx.deptByName.get(
              row.operatorDepartmentCode.trim().toUpperCase()
            ))
          : undefined;
        const doc = row.documentTypeCode
          ? (ctx.docByCode.get(row.documentTypeCode.trim().toUpperCase()) ??
            ctx.docByName.get(row.documentTypeCode.trim().toUpperCase()))
          : undefined;
        const normalizedExportDate = normalizeImportDate(row.exportDate)!;
        const jobCodeTrimmed = row.jobCode!.trim();
        const invoiceNoTrimmed = row.invoiceNo!.trim();
        const containerNoTrimmed = row.containerNo?.trim() || null;
        const completeness: "COMPLETE" | "PARTIAL_LEGACY" =
          jobCodeTrimmed &&
          normalizedExportDate &&
          invoiceNoTrimmed &&
          containerNoTrimmed
            ? "COMPLETE"
            : "PARTIAL_LEGACY";

        if (check.status === "UPDATE") {
          const existing = ctx.jobByCode.get(jobCodeTrimmed.toUpperCase());
          if (existing) {
            await tx
              .update(schema.exportJobs)
              .set({
                exportDate: normalizedExportDate,
                invoiceNo: invoiceNoTrimmed,
                containerNo: containerNoTrimmed,
                ...(row.shipmentRef?.trim()
                  ? { shipmentRef: row.shipmentRef.trim() }
                  : {}),
                ...(doc ? { documentTypeId: doc.id } : {}),
                ...(dept || emp?.departmentId
                  ? { operatorDepartmentId: dept?.id ?? emp?.departmentId ?? null }
                  : {}),
                ...(emp
                  ? {
                      operatorEmployeeId: emp.id,
                      operatorPositionId: emp.positionId ?? null,
                    }
                  : {}),
                source: req.source,
                dataCompleteness: completeness,
                rawImportData:
                  row.raw ?? (row as unknown as Record<string, unknown>),
                updatedBy: actorUserId,
                updatedAt: new Date(),
              })
              .where(eq(schema.exportJobs.id, existing.id));
            updatedCount += 1;
            landedRealJobs.push({
              id: existing.id,
              invoiceNo: invoiceNoTrimmed,
              containerNo: containerNoTrimmed,
            });
          }
          continue;
        }

        toInsert.push({
          jobCode: jobCodeTrimmed,
          exportDate: normalizedExportDate,
          invoiceNo: invoiceNoTrimmed,
          containerNo: containerNoTrimmed,
          shipmentRef: row.shipmentRef?.trim() || null,
          documentTypeId: doc?.id ?? null,
          operatorDepartmentId: dept?.id ?? emp?.departmentId ?? null,
          operatorEmployeeId: emp?.id ?? null,
          operatorPositionId: emp?.positionId ?? null,
          source: req.source,
          dataCompleteness: completeness,
          rawImportData: row.raw ?? (row as unknown as Record<string, unknown>),
          createdBy: actorUserId,
          updatedBy: actorUserId,
        });
      }

      // Bulk insert in chunks of 250 rows for high throughput on 20,000+ row imports
      const DB_BATCH_SIZE = 250;
      for (let start = 0; start < toInsert.length; start += DB_BATCH_SIZE) {
        const batch = toInsert.slice(start, start + DB_BATCH_SIZE);
        const inserted = await tx
          .insert(schema.exportJobs)
          .values(batch)
          .onConflictDoNothing({ target: schema.exportJobs.jobCode })
          .returning({
            id: schema.exportJobs.id,
            invoiceNo: schema.exportJobs.invoiceNo,
            containerNo: schema.exportJobs.containerNo,
          });
        insertedCount += inserted.length;
        skippedDuplicateCount += batch.length - inserted.length;
        landedRealJobs.push(...inserted);
      }

      // Auto-reconcile any ERROR_ONLY_PLACEHOLDER jobs matching by (invoiceNo, containerNo)
      if (landedRealJobs.length > 0) {
        const placeholders = await tx
          .select({
            id: schema.exportJobs.id,
            invoiceNo: schema.exportJobs.invoiceNo,
            containerNo: schema.exportJobs.containerNo,
          })
          .from(schema.exportJobs)
          .where(eq(schema.exportJobs.dataCompleteness, "ERROR_ONLY_PLACEHOLDER"));

        if (placeholders.length > 0) {
          const phByInvCont = new Map<string, string[]>();
          const phByInvOnly = new Map<string, string[]>();
          for (const ph of placeholders) {
            const inv = ph.invoiceNo.trim().toUpperCase();
            const cont = (ph.containerNo ?? "").trim().toUpperCase();
            const fullKey = `${inv}|${cont}`;
            const list = phByInvCont.get(fullKey) ?? [];
            list.push(ph.id);
            phByInvCont.set(fullKey, list);
            if (!cont) {
              const noContList = phByInvOnly.get(inv) ?? [];
              noContList.push(ph.id);
              phByInvOnly.set(inv, noContList);
            }
          }

          const mergedPlaceholderIds = new Set<string>();
          for (const realJob of landedRealJobs) {
            const inv = realJob.invoiceNo.trim().toUpperCase();
            const cont = (realJob.containerNo ?? "").trim().toUpperCase();
            const candidates = [
              ...(phByInvCont.get(`${inv}|${cont}`) ?? []),
              ...(cont ? (phByInvOnly.get(inv) ?? []) : []),
            ].filter((pid) => pid !== realJob.id && !mergedPlaceholderIds.has(pid));

            if (candidates.length > 0) {
              await tx
                .update(schema.errorReports)
                .set({ exportJobId: realJob.id, updatedAt: new Date() })
                .where(inArray(schema.errorReports.exportJobId, candidates));
              for (const pid of candidates) {
                mergedPlaceholderIds.add(pid);
              }
            }
          }

          if (mergedPlaceholderIds.size > 0) {
            await tx
              .delete(schema.exportJobs)
              .where(inArray(schema.exportJobs.id, Array.from(mergedPlaceholderIds)));
          }
        }
      }
    } else {
      const localJobMap = new Map(
        Array.from(ctx.jobByCode.entries()).map(([k, v]) => [k, v.id])
      );
      const localJobByInvCont = new Map(
        Array.from(ctx.jobByInvCont.entries()).map(([k, v]) => [k, v.id])
      );
      const fallbackCostType =
        ctx.costByCode.get("OTHER") ?? Array.from(ctx.costByCode.values())[0];

      for (let i = 0; i < req.rows.length; i++) {
        const row = req.rows[i]!;
        const check = preview.rows[i]!;
        if (check.status === "DUPLICATE") {
          skippedDuplicateCount += 1;
          continue;
        }
        if (check.status === "ERROR") {
          skippedErrorCount += 1;
          continue;
        }

        const invoiceNo = row.invoiceNo!.trim();
        const containerNo = row.containerNo?.trim() || null;
        const jobCode =
          row.jobCode?.trim() ||
          `${invoiceNo}${containerNo ? `-${containerNo}` : ""}`;
        const jobKey = jobCode.toUpperCase();

        const doc =
          ctx.docByCode.get(row.documentTypeCode!.trim().toUpperCase()) ??
          ctx.docByName.get(row.documentTypeCode!.trim().toUpperCase());
        const respEmp = row.responsibleEmployeeCode
          ? ctx.empByCode.get(row.responsibleEmployeeCode.trim().toUpperCase())
          : undefined;
        const respDept = row.responsibleDepartmentCode
          ? (ctx.deptByCode.get(
              row.responsibleDepartmentCode.trim().toUpperCase()
            ) ??
            ctx.deptByName.get(
              row.responsibleDepartmentCode.trim().toUpperCase()
            ))
          : undefined;
        const repEmp = row.reporterEmployeeCode
          ? ctx.empByCode.get(row.reporterEmployeeCode.trim().toUpperCase())
          : undefined;

        const invContKey = `${invoiceNo.toUpperCase()}|${(containerNo ?? "").toUpperCase()}`;
        let exportJobId =
          localJobMap.get(jobKey) ?? localJobByInvCont.get(invContKey);
        if (!exportJobId) {
          const [placeholder] = await tx
            .insert(schema.exportJobs)
            .values({
              jobCode,
              exportDate:
                row.exportDate && ISO_DATE_RE.test(row.exportDate.trim())
                  ? row.exportDate.trim()
                  : row.reportedDate!.trim(),
              invoiceNo,
              containerNo,
              documentTypeId: doc?.id ?? null,
              source: req.source,
              dataCompleteness: "ERROR_ONLY_PLACEHOLDER",
              rawImportData:
                row.raw ?? (row as unknown as Record<string, unknown>),
              createdBy: actorUserId,
              updatedBy: actorUserId,
            })
            .returning({ id: schema.exportJobs.id });
          exportJobId = placeholder!.id;
          localJobMap.set(jobKey, exportJobId);
          localJobByInvCont.set(invContKey, exportJobId);
          placeholderJobsCreated += 1;
        }

        const partyType = row.responsiblePartyType!
          .trim()
          .toUpperCase() as ResponsiblePartyType;
        const statusRaw = row.status?.trim().toUpperCase();
        const status =
          statusRaw && STATUS_SET.has(statusRaw)
            ? (statusRaw as "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED")
            : "OPEN";

        const fp = computeFingerprint([
          row.reportedDate,
          jobCode,
          invoiceNo,
          containerNo,
          partyType,
          row.errorSummary,
        ]);

        const [insertedReport] = await tx
          .insert(schema.errorReports)
          .values({
            exportJobId,
            reportedDate: row.reportedDate!.trim(),
            reporterEmployeeId: repEmp?.id ?? null,
            reporterExternalName:
              !repEmp ? (row.reporterExternalName?.trim() || "Imported Record") : null,
            responsiblePartyType: partyType,
            responsibleDepartmentId: respDept?.id ?? respEmp?.departmentId ?? null,
            responsibleEmployeeId: respEmp?.id ?? null,
            responsiblePositionId: respEmp?.positionId ?? null,
            responsibleExternalName: row.responsibleExternalName?.trim() || null,
            documentTypeId: doc!.id,
            errorSummary: row.errorSummary!.trim(),
            errorDescription: row.errorDescription?.trim() || null,
            correctiveAction: row.correctiveAction?.trim() || null,
            status,
            rawImportData: row.raw ?? (row as unknown as Record<string, unknown>),
            importFingerprint: fp,
            createdBy: actorUserId,
            updatedBy: actorUserId,
          })
          .returning({ id: schema.errorReports.id });

        // Insert cost only if costTypeCode or costAmount is explicitly present
        const hasCostAmount =
          row.costAmount !== undefined &&
          row.costAmount !== null &&
          String(row.costAmount).trim() !== "";
        const hasCostType = Boolean(row.costTypeCode?.trim());

        if ((hasCostAmount || hasCostType) && fallbackCostType) {
          const matchedCostType = hasCostType
            ? (ctx.costByCode.get(row.costTypeCode!.trim().toUpperCase()) ??
              fallbackCostType)
            : fallbackCostType;

          await tx.insert(schema.errorCosts).values({
            errorReportId: insertedReport!.id,
            costTypeId: matchedCostType.id,
            amount: hasCostAmount ? Number(row.costAmount).toFixed(2) : null,
            currency: row.costCurrency?.trim().toUpperCase() || "THB",
            incurredDate: row.reportedDate!.trim(),
            createdBy: actorUserId,
            updatedBy: actorUserId,
          });
        }

        insertedCount += 1;
      }
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action:
        req.mode === "EXPORT_JOBS"
          ? "export_job.imported"
          : "error_report.imported",
      resourceType:
        req.mode === "EXPORT_JOBS" ? "export_job" : "error_report",
      summary: `Imported ${insertedCount} and updated ${updatedCount} ${req.mode} row(s) (skipped ${skippedDuplicateCount} duplicates, ${skippedErrorCount} invalid)`,
      metadata: {
        mode: req.mode,
        source: req.source,
        insertedCount,
        updatedCount,
        skippedDuplicateCount,
        skippedErrorCount,
        placeholderJobsCreated,
      },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  });

  return {
    mode: req.mode,
    insertedCount,
    updatedCount,
    skippedDuplicateCount,
    skippedErrorCount,
    placeholderJobsCreated,
  };
}
