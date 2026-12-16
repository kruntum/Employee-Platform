import type {
  ErrorAnalyticsBreakdownRow,
  ErrorAnalyticsSummary,
  ResponsiblePartyType,
} from "@employee-platform/shared";
import type { ErrorAnalyticsQuery } from "@employee-platform/validation";
import { and, eq, gte, inArray, lte } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { db } from "../../lib/db";

const PARTY_LABELS: Record<ResponsiblePartyType, string> = {
  COMPANY_CUSTOMS: "Company Customs Dept",
  OTHER_DEPARTMENT: "Other Internal Dept",
  CUSTOMER: "Customer",
  EXTERNAL_CUSTOMS: "External Customs Authority",
  OTHER: "Other / External",
};

interface CostAgg {
  totalAmount: number;
  knownCostCount: number;
  unknownCostCount: number;
}

interface Bucket {
  key: string;
  label: string;
  code?: string | null;
  reportCount: number;
  affectedJobIds: Set<string>;
  costsByCurrency: Map<string, CostAgg>;
}

function addCostToBucket(
  map: Map<string, CostAgg>,
  currency: string,
  amount: string | null
) {
  const agg = map.get(currency) ?? {
    totalAmount: 0,
    knownCostCount: 0,
    unknownCostCount: 0,
  };
  if (amount === null) {
    agg.unknownCostCount += 1;
  } else {
    agg.totalAmount = Number((agg.totalAmount + Number(amount)).toFixed(2));
    agg.knownCostCount += 1;
  }
  map.set(currency, agg);
}

function finalizeBucket(
  bucket: Bucket,
  totalJobsMap?: Map<string, number>,
  canComputeRate = false
): ErrorAnalyticsBreakdownRow {
  const affectedJobCount = bucket.affectedJobIds.size;
  const totalExportJobCount = totalJobsMap
    ? (totalJobsMap.get(bucket.key) ?? 0)
    : null;
  const errorRatePercent =
    canComputeRate && totalExportJobCount && totalExportJobCount > 0
      ? Number(((affectedJobCount / totalExportJobCount) * 100).toFixed(2))
      : null;

  return {
    key: bucket.key,
    label: bucket.label,
    code: bucket.code ?? null,
    errorReportCount: bucket.reportCount,
    affectedJobCount,
    totalExportJobCount,
    errorRatePercent,
    costsByCurrency: Array.from(bucket.costsByCurrency.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, agg]) => ({
        currency,
        totalAmount: agg.totalAmount,
        avgPerAffectedJob:
          affectedJobCount > 0 && agg.unknownCostCount === 0
            ? Number((agg.totalAmount / affectedJobCount).toFixed(2))
            : null,
        unknownCostCount: agg.unknownCostCount,
      })),
  };
}

export async function getErrorAnalytics(
  query: ErrorAnalyticsQuery
): Promise<ErrorAnalyticsSummary> {
  const fromDate = query.from ?? (query.year ? `${query.year}-01-01` : undefined);
  const toDate = query.to ?? (query.year ? `${query.year}-12-31` : undefined);

  // 1. Query matching export jobs (denominator)
  const jobConditions = [];
  if (fromDate) jobConditions.push(gte(schema.exportJobs.exportDate, fromDate));
  if (toDate) jobConditions.push(lte(schema.exportJobs.exportDate, toDate));
  if (query.departmentId) {
    jobConditions.push(
      eq(schema.exportJobs.operatorDepartmentId, query.departmentId)
    );
  }
  if (query.employeeId) {
    jobConditions.push(
      eq(schema.exportJobs.operatorEmployeeId, query.employeeId)
    );
  }
  if (query.positionId) {
    jobConditions.push(
      eq(schema.exportJobs.operatorPositionId, query.positionId)
    );
  }
  if (query.documentTypeId) {
    jobConditions.push(
      eq(schema.exportJobs.documentTypeId, query.documentTypeId)
    );
  }

  const allMatchingJobs = await db
    .select()
    .from(schema.exportJobs)
    .where(jobConditions.length > 0 ? and(...jobConditions) : undefined);

  const realDenominatorJobs = allMatchingJobs.filter(
    (j) => j.dataCompleteness !== "ERROR_ONLY_PLACEHOLDER"
  );
  const placeholderJobCount = allMatchingJobs.length - realDenominatorJobs.length;
  const totalExportJobCount = realDenominatorJobs.length;

  // 2. Query matching error reports
  const reportConditions = [];
  if (fromDate) {
    reportConditions.push(gte(schema.errorReports.reportedDate, fromDate));
  }
  if (toDate) {
    reportConditions.push(lte(schema.errorReports.reportedDate, toDate));
  }
  if (query.departmentId) {
    reportConditions.push(
      eq(schema.errorReports.responsibleDepartmentId, query.departmentId)
    );
  }
  if (query.employeeId) {
    reportConditions.push(
      eq(schema.errorReports.responsibleEmployeeId, query.employeeId)
    );
  }
  if (query.positionId) {
    reportConditions.push(
      eq(schema.errorReports.responsiblePositionId, query.positionId)
    );
  }
  if (query.documentTypeId) {
    reportConditions.push(
      eq(schema.errorReports.documentTypeId, query.documentTypeId)
    );
  }
  if (query.responsiblePartyType) {
    reportConditions.push(
      eq(schema.errorReports.responsiblePartyType, query.responsiblePartyType)
    );
  }

  const reports = await db
    .select()
    .from(schema.errorReports)
    .where(reportConditions.length > 0 ? and(...reportConditions) : undefined);

  const reportIds = reports.map((r) => r.id);
  const [costs, depts, employees, positions, docTypes] = await Promise.all([
    reportIds.length > 0
      ? db
          .select()
          .from(schema.errorCosts)
          .where(inArray(schema.errorCosts.errorReportId, reportIds))
      : Promise.resolve([]),
    db.select().from(schema.departments),
    db.select().from(schema.employeeProfiles),
    db.select().from(schema.positions),
    db.select().from(schema.errorDocumentTypes),
  ]);

  const deptMap = new Map(depts.map((d) => [d.id, d]));
  const empMap = new Map(employees.map((e) => [e.id, e]));
  const posMap = new Map(positions.map((p) => [p.id, p]));
  const docMap = new Map(docTypes.map((d) => [d.id, d]));

  const costsByReport = new Map<string, Array<typeof schema.errorCosts.$inferSelect>>();
  for (const c of costs) {
    const list = costsByReport.get(c.errorReportId) ?? [];
    list.push(c);
    costsByReport.set(c.errorReportId, list);
  }

  // Distinct affected jobs across matching error reports
  const distinctAffectedJobs = new Set<string>(reports.map((r) => r.exportJobId));
  const affectedJobCount = distinctAffectedJobs.size;
  const errorReportCount = reports.length;

  // Denominator integrity check: never show misleading % when export jobs are missing
  let denominatorStatus: "COMPLETE" | "PARTIAL_DATA" | "MISSING_EXPORT_JOBS" =
    "COMPLETE";
  if (totalExportJobCount === 0) {
    denominatorStatus = "MISSING_EXPORT_JOBS";
  } else if (placeholderJobCount > 0 || affectedJobCount > totalExportJobCount) {
    denominatorStatus = "PARTIAL_DATA";
  }

  const errorRatePercent =
    denominatorStatus === "COMPLETE" && totalExportJobCount > 0
      ? Number(((affectedJobCount / totalExportJobCount) * 100).toFixed(2))
      : null;

  // Overall cost aggregation by currency
  const overallCosts = new Map<string, CostAgg>();
  for (const c of costs) {
    addCostToBucket(overallCosts, c.currency, c.amount);
  }

  // Breakdown buckets
  const partyBuckets = new Map<string, Bucket>();
  const deptBuckets = new Map<string, Bucket>();
  const empBuckets = new Map<string, Bucket>();
  const posBuckets = new Map<string, Bucket>();
  const docBuckets = new Map<string, Bucket>();

  const getOrCreate = (
    map: Map<string, Bucket>,
    key: string,
    label: string,
    code?: string | null
  ): Bucket => {
    let b = map.get(key);
    if (!b) {
      b = {
        key,
        label,
        code: code ?? null,
        reportCount: 0,
        affectedJobIds: new Set(),
        costsByCurrency: new Map(),
      };
      map.set(key, b);
    }
    return b;
  };

  for (const r of reports) {
    const reportCosts = costsByReport.get(r.id) ?? [];

    // By Responsible Party (COMPANY_CUSTOMS strictly separated from EXTERNAL_CUSTOMS & others)
    const pBucket = getOrCreate(
      partyBuckets,
      r.responsiblePartyType,
      PARTY_LABELS[r.responsiblePartyType],
      r.responsiblePartyType
    );
    pBucket.reportCount += 1;
    pBucket.affectedJobIds.add(r.exportJobId);

    // By Responsible Department
    const dept = r.responsibleDepartmentId
      ? deptMap.get(r.responsibleDepartmentId)
      : null;
    const dBucket = getOrCreate(
      deptBuckets,
      dept ? dept.id : "EXTERNAL_OR_UNASSIGNED",
      dept ? dept.name : "External / Unassigned",
      dept ? dept.code : "EXT"
    );
    dBucket.reportCount += 1;
    dBucket.affectedJobIds.add(r.exportJobId);

    // By Responsible Employee
    const emp = r.responsibleEmployeeId
      ? empMap.get(r.responsibleEmployeeId)
      : null;
    const eBucket = getOrCreate(
      empBuckets,
      emp ? emp.id : "EXTERNAL_OR_UNASSIGNED",
      emp
        ? `${emp.firstName} ${emp.lastName}${emp.nickname ? ` (${emp.nickname})` : ""}`
        : r.responsibleExternalName || "External / Unassigned",
      emp ? emp.employeeCode : null
    );
    eBucket.reportCount += 1;
    eBucket.affectedJobIds.add(r.exportJobId);

    // By Responsible Position (snapshot at report time)
    const pos = r.responsiblePositionId
      ? posMap.get(r.responsiblePositionId)
      : null;
    const posBucket = getOrCreate(
      posBuckets,
      pos ? pos.id : "EXTERNAL_OR_UNASSIGNED",
      pos ? pos.name : "External / Unassigned",
      pos ? pos.code : null
    );
    posBucket.reportCount += 1;
    posBucket.affectedJobIds.add(r.exportJobId);

    // By Document Type
    const dt = docMap.get(r.documentTypeId);
    const dtBucket = getOrCreate(
      docBuckets,
      r.documentTypeId,
      dt ? dt.name : "Unknown",
      dt ? dt.code : null
    );
    dtBucket.reportCount += 1;
    dtBucket.affectedJobIds.add(r.exportJobId);

    for (const c of reportCosts) {
      addCostToBucket(pBucket.costsByCurrency, c.currency, c.amount);
      addCostToBucket(dBucket.costsByCurrency, c.currency, c.amount);
      addCostToBucket(eBucket.costsByCurrency, c.currency, c.amount);
      addCostToBucket(posBucket.costsByCurrency, c.currency, c.amount);
      addCostToBucket(dtBucket.costsByCurrency, c.currency, c.amount);
    }
  }

  // Per-dimension denominator counts (from complete export jobs)
  const deptJobCounts = new Map<string, number>();
  const empJobCounts = new Map<string, number>();
  const posJobCounts = new Map<string, number>();
  const docJobCounts = new Map<string, number>();

  for (const j of realDenominatorJobs) {
    if (j.operatorDepartmentId) {
      deptJobCounts.set(
        j.operatorDepartmentId,
        (deptJobCounts.get(j.operatorDepartmentId) ?? 0) + 1
      );
    }
    if (j.operatorEmployeeId) {
      empJobCounts.set(
        j.operatorEmployeeId,
        (empJobCounts.get(j.operatorEmployeeId) ?? 0) + 1
      );
    }
    if (j.operatorPositionId) {
      posJobCounts.set(
        j.operatorPositionId,
        (posJobCounts.get(j.operatorPositionId) ?? 0) + 1
      );
    }
    if (j.documentTypeId) {
      docJobCounts.set(
        j.documentTypeId,
        (docJobCounts.get(j.documentTypeId) ?? 0) + 1
      );
    }
  }

  const canComputeRate = denominatorStatus === "COMPLETE";

  const sortRows = (rows: ErrorAnalyticsBreakdownRow[]) =>
    rows.sort((a, b) => b.affectedJobCount - a.affectedJobCount);

  return {
    errorReportCount,
    affectedJobCount,
    totalExportJobCount,
    placeholderJobCount,
    denominatorStatus,
    errorRatePercent,
    costsByCurrency: Array.from(overallCosts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, agg]) => ({
        currency,
        totalAmount: agg.totalAmount,
        avgPerAffectedJob:
          affectedJobCount > 0 && agg.unknownCostCount === 0
            ? Number((agg.totalAmount / affectedJobCount).toFixed(2))
            : null,
        knownCostCount: agg.knownCostCount,
        unknownCostCount: agg.unknownCostCount,
      })),
    byResponsibleParty: sortRows(
      Array.from(partyBuckets.values()).map((b) => finalizeBucket(b))
    ),
    byDepartment: sortRows(
      Array.from(deptBuckets.values()).map((b) =>
        finalizeBucket(b, deptJobCounts, canComputeRate)
      )
    ),
    byEmployee: sortRows(
      Array.from(empBuckets.values()).map((b) =>
        finalizeBucket(b, empJobCounts, canComputeRate)
      )
    ),
    byPosition: sortRows(
      Array.from(posBuckets.values()).map((b) =>
        finalizeBucket(b, posJobCounts, canComputeRate)
      )
    ),
    byDocumentType: sortRows(
      Array.from(docBuckets.values()).map((b) =>
        finalizeBucket(b, docJobCounts, canComputeRate)
      )
    ),
  };
}
