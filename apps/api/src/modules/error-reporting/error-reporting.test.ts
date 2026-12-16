import { afterAll, describe, expect, it } from "bun:test";
import { inArray } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { app } from "../../app";
import { db } from "../../lib/db";

const ADMIN_USERNAME = process.env.INITIAL_ADMIN_USERNAME ?? "admin";
const ADMIN_PASSWORD = process.env.INITIAL_ADMIN_PASSWORD ?? "Admin@123456";
const SUFFIX = String(Date.now()).slice(-6);

const createdUserIds: string[] = [];
const createdRoleIds: string[] = [];
const createdDeptIds: string[] = [];
const createdPosIds: string[] = [];
const createdEmpIds: string[] = [];
const createdJobIds: string[] = [];
const createdReportIds: string[] = [];

function extractCookie(res: Response): string {
  const setCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [];
  if (setCookies.length > 0) {
    return setCookies
      .map((c) => c.split(";")[0])
      .filter(Boolean)
      .join("; ");
  }
  const single = res.headers.get("set-cookie");
  return single ? (single.split(";")[0] ?? "") : "";
}

async function signIn(username: string, password: string): Promise<string> {
  const res = await app.request("/api/auth/sign-in/username", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "http://localhost:5173",
    },
    body: JSON.stringify({ username, password }),
  });
  expect(res.status).toBe(200);
  return extractCookie(res);
}

afterAll(async () => {
  if (createdReportIds.length > 0) {
    await db
      .delete(schema.errorReports)
      .where(inArray(schema.errorReports.id, createdReportIds));
  }
  if (createdJobIds.length > 0) {
    await db
      .delete(schema.exportJobs)
      .where(inArray(schema.exportJobs.id, createdJobIds));
  }
  if (createdEmpIds.length > 0) {
    await db
      .delete(schema.employeeProfiles)
      .where(inArray(schema.employeeProfiles.id, createdEmpIds));
  }
  if (createdDeptIds.length > 0) {
    await db
      .delete(schema.departments)
      .where(inArray(schema.departments.id, createdDeptIds));
  }
  if (createdPosIds.length > 0) {
    await db
      .delete(schema.positions)
      .where(inArray(schema.positions.id, createdPosIds));
  }
  if (createdUserIds.length > 0) {
    await db
      .delete(schema.auditLogs)
      .where(inArray(schema.auditLogs.resourceId, createdUserIds));
    await db
      .delete(schema.user)
      .where(inArray(schema.user.id, createdUserIds));
  }
  if (createdRoleIds.length > 0) {
    await db
      .delete(schema.roles)
      .where(inArray(schema.roles.id, createdRoleIds));
  }
});

describe("Error Reporting / Error Cost Analysis Module", () => {
  it("enforces RBAC, computes distinct affected jobs & multi-currency costs, guards missing denominators, and imports with leading-zero HR ID + deduplication", async () => {
    const adminCookie = await signIn(ADMIN_USERNAME, ADMIN_PASSWORD);

    // 0. Unauthenticated request -> 401
    const unauth = await app.request("/api/error-reports");
    expect(unauth.status).toBe(401);

    // 1. Create an isolated custom role with NO error_record permissions & provision user
    const restrictedRoleCode = `NO_ERR_${SUFFIX}`;
    const roleCreate = await app.request("/api/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        code: restrictedRoleCode,
        name: "No Error Access Test Role",
      }),
    });
    expect(roleCreate.status).toBe(201);
    const restrictedRoleId = (
      (await roleCreate.json()) as { data: { id: string } }
    ).data.id;
    createdRoleIds.push(restrictedRoleId);

    const staffUsername = `err.staff.${SUFFIX}`;
    const staffPassword = "StaffPassword123!";
    const staffCreate = await app.request("/api/admin/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        username: staffUsername,
        name: "Restricted Error Tester",
        email: `${staffUsername}@company.local`,
        password: staffPassword,
        roleCodes: [restrictedRoleCode],
      }),
    });
    expect(staffCreate.status).toBe(201);
    const staffUserId = (
      (await staffCreate.json()) as { data: { id: string } }
    ).data.id;
    createdUserIds.push(staffUserId);
    const staffCookie = await signIn(staffUsername, staffPassword);

    // Restricted user is forbidden from analytics and import preview
    const staffAnalytics = await app.request("/api/error-reports/analytics", {
      headers: { Cookie: staffCookie },
    });
    expect(staffAnalytics.status).toBe(403);

    const staffImport = await app.request("/api/error-reports/import/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: staffCookie },
      body: JSON.stringify({ mode: "EXPORT_JOBS", rows: [] }),
    });
    expect(staffImport.status).toBe(403);

    // 2. Fetch seeded lookup options
    const docTypesRes = await app.request("/api/error-reports/document-types", {
      headers: { Cookie: adminCookie },
    });
    expect(docTypesRes.status).toBe(200);
    const docTypes = (
      (await docTypesRes.json()) as {
        data: Array<{ id: string; code: string; name: string }>;
      }
    ).data;
    expect(docTypes.length).toBeGreaterThanOrEqual(5);
    const decDocType = docTypes.find((d) => d.code === "DEC") ?? docTypes[0]!;

    const costTypesRes = await app.request("/api/error-reports/cost-types", {
      headers: { Cookie: adminCookie },
    });
    expect(costTypesRes.status).toBe(200);
    const costTypes = (
      (await costTypesRes.json()) as {
        data: Array<{ id: string; code: string; name: string }>;
      }
    ).data;
    expect(costTypes.length).toBeGreaterThanOrEqual(3);
    const fineCostType =
      costTypes.find((c) => c.code === "CUSTOMS_FINE") ?? costTypes[0]!;

    // 3. Create Department, Position, and Employee with leading-zero HR ID
    const deptRes = await app.request("/api/departments", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        code: `CUS${SUFFIX}`,
        name: `Customs Team ${SUFFIX}`,
      }),
    });
    expect(deptRes.status).toBe(201);
    const dept = (
      (await deptRes.json()) as { data: { id: string; code: string } }
    ).data;
    createdDeptIds.push(dept.id);

    const posRes = await app.request("/api/positions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        code: `SPEC${SUFFIX}`,
        name: `Export Specialist ${SUFFIX}`,
      }),
    });
    expect(posRes.status).toBe(201);
    const pos = ((await posRes.json()) as { data: { id: string } }).data;
    createdPosIds.push(pos.id);

    const leadingZeroHrId = `018${SUFFIX}`;
    const empUsername = `err.emp.${SUFFIX}`;
    const empRes = await app.request("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        employeeCode: leadingZeroHrId,
        firstName: "Somchai",
        lastName: "Export",
        nickname: "Chai",
        username: empUsername,
        email: `${empUsername}@company.local`,
        password: "EmployeePass123!",
        departmentId: dept.id,
        positionId: pos.id,
        employmentStatus: "ACTIVE",
        hireDate: "2026-01-10",
        roleCodes: ["STAFF"],
      }),
    });
    expect(empRes.status).toBe(201);
    const emp = (
      (await empRes.json()) as { data: { id: string; userId: string } }
    ).data;
    createdEmpIds.push(emp.id);
    createdUserIds.push(emp.userId);

    // 4. Create 2 COMPLETE Export Jobs (same invoice can have distinct jobs via jobCode)
    const job1Res = await app.request("/api/error-reports/export-jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        jobCode: `JOB-A-${SUFFIX}`,
        exportDate: "2099-04-10",
        invoiceNo: `INV-${SUFFIX}-01`,
        containerNo: `MSKU${SUFFIX}1`,
        documentTypeId: decDocType.id,
        operatorDepartmentId: dept.id,
        operatorEmployeeId: emp.id,
        dataCompleteness: "COMPLETE",
      }),
    });
    expect(job1Res.status).toBe(201);
    const job1 = (
      (await job1Res.json()) as {
        data: { id: string; operatorPosition: { id: string } | null };
      }
    ).data;
    createdJobIds.push(job1.id);
    // Position auto-snapshotted from employee profile
    expect(job1.operatorPosition?.id).toBe(pos.id);

    const job2Res = await app.request("/api/error-reports/export-jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        jobCode: `JOB-B-${SUFFIX}`,
        exportDate: "2099-04-12",
        invoiceNo: `INV-${SUFFIX}-02`,
        containerNo: `MSKU${SUFFIX}2`,
        documentTypeId: decDocType.id,
        operatorDepartmentId: dept.id,
        operatorEmployeeId: emp.id,
        dataCompleteness: "COMPLETE",
      }),
    });
    expect(job2Res.status).toBe(201);
    const job2 = ((await job2Res.json()) as { data: { id: string } }).data;
    createdJobIds.push(job2.id);

    // 5. Create 2 Error Reports on job1 (same export job -> affectedJobCount must be 1, errorReportCount = 2)
    // Report 1: COMPANY_CUSTOMS with 1 known THB cost (1500) + 1 unknown THB cost (amount: null, NEVER 0)
    const rep1Res = await app.request("/api/error-reports", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        exportJobId: job1.id,
        reportedDate: "2099-04-11",
        reporterExternalName: "CS Team",
        responsiblePartyType: "COMPANY_CUSTOMS",
        responsibleDepartmentId: dept.id,
        responsibleEmployeeId: emp.id,
        documentTypeId: decDocType.id,
        errorSummary: "Wrong HS Code on declaration",
        correctiveAction: "Amended customs declaration",
        status: "RESOLVED",
        costs: [
          {
            costTypeId: fineCostType.id,
            amount: 1500,
            currency: "THB",
            incurredDate: "2099-04-11",
          },
          {
            costTypeId: fineCostType.id,
            amount: null,
            currency: "THB",
            note: "Pending customs receipt",
          },
        ],
      }),
    });
    expect(rep1Res.status).toBe(201);
    const rep1 = (
      (await rep1Res.json()) as {
        data: {
          id: string;
          hasUnknownCost: boolean;
          costs: Array<{ amount: string | null }>;
        };
      }
    ).data;
    createdReportIds.push(rep1.id);
    expect(rep1.hasUnknownCost).toBe(true);
    expect(rep1.costs.some((c) => c.amount === null)).toBe(true);

    // Report 2: EXTERNAL_CUSTOMS with 50 USD cost (separate currency, separate party from COMPANY_CUSTOMS)
    const rep2Res = await app.request("/api/error-reports", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        exportJobId: job1.id,
        reportedDate: "2099-04-13",
        reporterEmployeeId: emp.id,
        responsiblePartyType: "EXTERNAL_CUSTOMS",
        responsibleExternalName: "Laem Chabang Customs",
        documentTypeId: decDocType.id,
        errorSummary: "Customs system re-inspection delay",
        status: "OPEN",
        costs: [
          {
            costTypeId: fineCostType.id,
            amount: 50,
            currency: "USD",
          },
        ],
      }),
    });
    expect(rep2Res.status).toBe(201);
    const rep2 = ((await rep2Res.json()) as { data: { id: string } }).data;
    createdReportIds.push(rep2.id);

    // 6. Verify Duplicate Check detects both reports on INV-${SUFFIX}-01
    const dupRes = await app.request(
      `/api/error-reports/check-duplicate?invoiceNo=${encodeURIComponent(`INV-${SUFFIX}-01`)}`,
      { headers: { Cookie: adminCookie } }
    );
    expect(dupRes.status).toBe(200);
    const dupData = (
      (await dupRes.json()) as {
        data: { hasDuplicates: boolean; matches: Array<{ id: string }> };
      }
    ).data;
    expect(dupData.hasDuplicates).toBe(true);
    expect(dupData.matches.length).toBe(2);

    // 7. Verify Analytics exact math: 2 reports, 1 affected job, 2 total export jobs -> 50% error rate
    // (Querying by date range includes both COMPANY_CUSTOMS & EXTERNAL_CUSTOMS reports on job1)
    const analyticsRes = await app.request(
      `/api/error-reports/analytics?from=2099-04-01&to=2099-04-30`,
      { headers: { Cookie: adminCookie } }
    );
    expect(analyticsRes.status).toBe(200);
    const analytics = (
      (await analyticsRes.json()) as {
        data: {
          errorReportCount: number;
          affectedJobCount: number;
          totalExportJobCount: number;
          denominatorStatus: string;
          errorRatePercent: number | null;
          costsByCurrency: Array<{
            currency: string;
            totalAmount: number;
            knownCostCount: number;
            unknownCostCount: number;
          }>;
          byResponsibleParty: Array<{ key: string; errorReportCount: number }>;
        };
      }
    ).data;

    expect(analytics.errorReportCount).toBe(2);
    expect(analytics.affectedJobCount).toBe(1);
    expect(analytics.totalExportJobCount).toBe(2);
    expect(analytics.denominatorStatus).toBe("COMPLETE");
    expect(analytics.errorRatePercent).toBe(50);

    // Filtering by responsible department returns only COMPANY_CUSTOMS (1), NOT EXTERNAL_CUSTOMS
    const deptAnalyticsRes = await app.request(
      `/api/error-reports/analytics?departmentId=${encodeURIComponent(dept.id)}&from=2099-04-01&to=2099-04-30`,
      { headers: { Cookie: adminCookie } }
    );
    expect(deptAnalyticsRes.status).toBe(200);
    const deptAnalytics = (
      (await deptAnalyticsRes.json()) as {
        data: { errorReportCount: number; affectedJobCount: number };
      }
    ).data;
    expect(deptAnalytics.errorReportCount).toBe(1);
    expect(deptAnalytics.affectedJobCount).toBe(1);

    const thb = analytics.costsByCurrency.find((c) => c.currency === "THB");
    const usd = analytics.costsByCurrency.find((c) => c.currency === "USD");
    expect(thb?.totalAmount).toBe(1500);
    expect(thb?.knownCostCount).toBe(1);
    expect(thb?.unknownCostCount).toBe(1);
    expect(usd?.totalAmount).toBe(50);

    expect(
      analytics.byResponsibleParty.find((p) => p.key === "COMPANY_CUSTOMS")
        ?.errorReportCount
    ).toBe(1);
    expect(
      analytics.byResponsibleParty.find((p) => p.key === "EXTERNAL_CUSTOMS")
        ?.errorReportCount
    ).toBe(1);

    // 8. Verify CSV/Excel Import Preview + Commit (leading-zero HR ID + placeholder job + deduplication)
    const importRows = [
      {
        reportedDate: "2098-01-15",
        invoiceNo: `INV-LEGACY-${SUFFIX}`,
        containerNo: `CONT${SUFFIX}`,
        documentTypeCode: decDocType.code,
        responsiblePartyType: "COMPANY_CUSTOMS",
        responsibleDepartmentCode: dept.code,
        responsibleEmployeeCode: leadingZeroHrId,
        errorSummary: "Legacy imported error",
        costTypeCode: fineCostType.code,
        costAmount: "300",
        costCurrency: "THB",
        rawData: { originalHrId: leadingZeroHrId },
      },
      {
        reportedDate: "not-a-date",
        invoiceNo: `INV-BAD-${SUFFIX}`,
        documentTypeCode: decDocType.code,
        responsiblePartyType: "COMPANY_CUSTOMS",
        errorSummary: "Invalid date row",
      },
    ];

    const previewRes = await app.request("/api/error-reports/import/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ mode: "ERROR_REPORTS", rows: importRows }),
    });
    expect(previewRes.status).toBe(200);
    const preview = (
      (await previewRes.json()) as {
        data: {
          readyCount: number;
          errorCount: number;
          rows: Array<{
            rowIndex: number;
            status: string;
            matchedEmployee?: { employeeCode: string } | null;
          }>;
        };
      }
    ).data;
    expect(preview.readyCount).toBe(1);
    expect(preview.errorCount).toBe(1);
    expect(preview.rows[0]?.matchedEmployee?.employeeCode).toBe(leadingZeroHrId);

    const commitRes = await app.request("/api/error-reports/import/commit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ mode: "ERROR_REPORTS", rows: [importRows[0]] }),
    });
    expect(commitRes.status).toBe(201);
    const commit = (
      (await commitRes.json()) as {
        data: {
          insertedCount: number;
          placeholderJobsCreated: number;
        };
      }
    ).data;
    expect(commit.insertedCount).toBe(1);
    expect(commit.placeholderJobsCreated).toBe(1);

    // Track created placeholder job & report for cleanup
    const importedListRes = await app.request(
      `/api/error-reports?search=${encodeURIComponent(`INV-LEGACY-${SUFFIX}`)}`,
      { headers: { Cookie: adminCookie } }
    );
    const importedItems = (
      (await importedListRes.json()) as {
        data: Array<{ id: string; exportJob: { id: string } }>;
      }
    ).data;
    for (const item of importedItems) {
      createdReportIds.push(item.id);
      createdJobIds.push(item.exportJob.id);
    }

    // Re-previewing same row must detect DUPLICATE
    const rePreviewRes = await app.request(
      "/api/error-reports/import/preview",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ mode: "ERROR_REPORTS", rows: [importRows[0]] }),
      }
    );
    expect(rePreviewRes.status).toBe(200);
    const rePreview = (
      (await rePreviewRes.json()) as {
        data: { readyCount: number; duplicateCount: number };
      }
    ).data;
    expect(rePreview.readyCount).toBe(0);
    expect(rePreview.duplicateCount).toBe(1);

    // 9. Denominator integrity check: 2098-01 has ONLY placeholder job -> errorRatePercent MUST be null
    const legacyAnalyticsRes = await app.request(
      `/api/error-reports/analytics?from=2098-01-01&to=2098-01-31`,
      { headers: { Cookie: adminCookie } }
    );
    expect(legacyAnalyticsRes.status).toBe(200);
    const legacyAnalytics = (
      (await legacyAnalyticsRes.json()) as {
        data: {
          errorReportCount: number;
          affectedJobCount: number;
          totalExportJobCount: number;
          placeholderJobCount: number;
          denominatorStatus: string;
          errorRatePercent: number | null;
        };
      }
    ).data;
    expect(legacyAnalytics.errorReportCount).toBe(1);
    expect(legacyAnalytics.totalExportJobCount).toBe(0);
    expect(legacyAnalytics.placeholderJobCount).toBe(1);
    expect(legacyAnalytics.denominatorStatus).toBe("MISSING_EXPORT_JOBS");
    expect(legacyAnalytics.errorRatePercent).toBeNull();

    // 10. Direct one-step Error Report creation (no exportJobId, auto-creates placeholder job & defaults reporter)
    const directRes = await app.request("/api/error-reports", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        invoiceNo: `INV-DIRECT-${SUFFIX}`,
        containerNo: `DIR${SUFFIX}`,
        reportedDate: "2026-05-01",
        responsiblePartyType: "COMPANY_CUSTOMS",
        responsibleDepartmentId: dept.id,
        documentTypeId: decDocType.id,
        errorSummary: "Direct one-step error entry",
      }),
    });
    expect(directRes.status).toBe(201);
    const directReport = (
      (await directRes.json()) as {
        data: {
          id: string;
          exportJob: { id: string; invoiceNo: string; dataCompleteness: string };
        };
      }
    ).data;
    createdReportIds.push(directReport.id);
    createdJobIds.push(directReport.exportJob.id);
    expect(directReport.exportJob.invoiceNo).toBe(`INV-DIRECT-${SUFFIX}`);
    expect(directReport.exportJob.dataCompleteness).toBe(
      "ERROR_ONLY_PLACEHOLDER"
    );

    // 11. Lookup option create + PATCH update (rename + toggle isActive)
    const createLookupRes = await app.request(
      "/api/error-reports/document-types",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          code: `TST_${SUFFIX}`,
          name: `Test Doc ${SUFFIX}`,
        }),
      }
    );
    expect(createLookupRes.status).toBe(201);
    const createdLookup = (
      (await createLookupRes.json()) as { data: { id: string } }
    ).data;

    const patchLookupRes = await app.request(
      `/api/error-reports/document-types/${createdLookup.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          name: `Test Doc Updated ${SUFFIX}`,
          isActive: false,
        }),
      }
    );
    expect(patchLookupRes.status).toBe(200);
    const patchedLookup = (
      (await patchLookupRes.json()) as {
        data: { name: string; isActive: boolean };
      }
    ).data;
    expect(patchedLookup.name).toBe(`Test Doc Updated ${SUFFIX}`);
    expect(patchedLookup.isActive).toBe(false);

    // Clean up temporary lookup row
    await db
      .delete(schema.errorDocumentTypes)
      .where(inArray(schema.errorDocumentTypes.id, [createdLookup.id]));

    // 12. Export Jobs Excel Import: 46-column raw preservation, date normalization (BE/DMY/ISO timestamp), and dedup
    const wo1 = `WO-XLS-1-${SUFFIX}`;
    const wo2 = `WO-XLS-2-${SUFFIX}`;
    const excelJobRows = [
      {
        jobCode: wo1,
        exportDate: "15/03/2569", // Buddhist Era DD/MM/YYYY -> 2026-03-15
        invoiceNo: `INV-XLS-1-${SUFFIX}`,
        containerNo: `MSKU${SUFFIX}1`,
        shipmentRef: `BL-XLS-1-${SUFFIX}`,
        operatorEmployeeCode: leadingZeroHrId,
        raw: {
          "work order status": "Completed",
          "bill status": "Billed",
          "แจ้งเกษร INSPECTION": "Y",
          "operator (Inspection)": leadingZeroHrId,
          "work order number": wo1,
          "invoice number": `INV-XLS-1-${SUFFIX}`,
          "container No.": `MSKU${SUFFIX}1`,
          "bl number/GuoLian order number": `BL-XLS-1-${SUFFIX}`,
          POD: "Shanghai",
          vessel: "EVER GIVEN",
          customer: "Test Customer Co.",
          "DATE INVOICE": "15/03/2569",
        },
      },
      {
        jobCode: wo2,
        exportDate: "2026-03-16 14:30:00", // Timestamp -> 2026-03-16
        invoiceNo: `INV-XLS-2-${SUFFIX}`,
        operatorEmployeeCode: "Unregistered Inspector", // Should warn, not block
        raw: {
          "work order number": wo2,
          "invoice number": `INV-XLS-2-${SUFFIX}`,
          "operator (Inspection)": "Unregistered Inspector",
          "DATE INVOICE": "2026-03-16 14:30:00",
        },
      },
    ];

    const jobPreviewRes = await app.request(
      "/api/error-reports/import/preview",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          mode: "EXPORT_JOBS",
          source: "IMPORT_EXCEL",
          rows: excelJobRows,
        }),
      }
    );
    expect(jobPreviewRes.status).toBe(200);
    const jobPreview = (
      (await jobPreviewRes.json()) as {
        data: {
          readyCount: number;
          errorCount: number;
          rows: Array<{
            status: string;
            warnings: string[];
            matchedEmployee?: { employeeCode: string } | null;
          }>;
        };
      }
    ).data;
    expect(jobPreview.readyCount).toBe(2);
    expect(jobPreview.errorCount).toBe(0);
    expect(jobPreview.rows[0]?.matchedEmployee?.employeeCode).toBe(
      leadingZeroHrId
    );
    expect(jobPreview.rows[1]?.warnings.length).toBeGreaterThan(0);

    const jobCommitRes = await app.request("/api/error-reports/import/commit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        mode: "EXPORT_JOBS",
        source: "IMPORT_EXCEL",
        rows: excelJobRows,
      }),
    });
    expect(jobCommitRes.status).toBe(201);
    const jobCommit = (
      (await jobCommitRes.json()) as {
        data: { insertedCount: number; skippedDuplicateCount: number };
      }
    ).data;
    expect(jobCommit.insertedCount).toBe(2);

    // Verify imported export jobs list returns normalized dates + rawImportData
    const importedJobsRes = await app.request(
      `/api/error-reports/export-jobs?search=${encodeURIComponent(`WO-XLS-1-${SUFFIX}`)}`,
      { headers: { Cookie: adminCookie } }
    );
    expect(importedJobsRes.status).toBe(200);
    const importedJobs = (
      (await importedJobsRes.json()) as {
        data: Array<{
          id: string;
          jobCode: string;
          exportDate: string;
          source: string;
          dataCompleteness: string;
          rawImportData?: Record<string, unknown> | null;
        }>;
      }
    ).data;
    expect(importedJobs.length).toBe(1);
    expect(importedJobs[0]?.exportDate).toBe("2026-03-15");
    expect(importedJobs[0]?.source).toBe("IMPORT_EXCEL");
    expect(importedJobs[0]?.dataCompleteness).toBe("COMPLETE");
    expect(importedJobs[0]?.rawImportData?.POD).toBe("Shanghai");
    createdJobIds.push(importedJobs[0]!.id);

    const importedJobs2Res = await app.request(
      `/api/error-reports/export-jobs?search=${encodeURIComponent(`WO-XLS-2-${SUFFIX}`)}`,
      { headers: { Cookie: adminCookie } }
    );
    const importedJobs2 = (
      (await importedJobs2Res.json()) as {
        data: Array<{ id: string; exportDate: string; dataCompleteness: string }>;
      }
    ).data;
    expect(importedJobs2[0]?.exportDate).toBe("2026-03-16");
    expect(importedJobs2[0]?.dataCompleteness).toBe("PARTIAL_LEGACY");
    createdJobIds.push(importedJobs2[0]!.id);

    // Re-previewing same Excel jobs with identical invoice & container must detect DUPLICATE (no update)
    const jobRePreviewRes = await app.request(
      "/api/error-reports/import/preview",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          mode: "EXPORT_JOBS",
          source: "IMPORT_EXCEL",
          rows: excelJobRows,
        }),
      }
    );
    expect(jobRePreviewRes.status).toBe(200);
    const jobRePreview = (
      (await jobRePreviewRes.json()) as {
        data: { readyCount: number; updateCount: number; duplicateCount: number };
      }
    ).data;
    expect(jobRePreview.readyCount).toBe(0);
    expect(jobRePreview.updateCount).toBe(0);
    expect(jobRePreview.duplicateCount).toBe(2);

    // Re-importing same work order numbers with changed invoiceNo (row 1) and changed containerNo (row 2) -> UPDATE
    const updatedExcelRows = [
      {
        ...excelJobRows[0]!,
        invoiceNo: `INV-XLS-1-REV-${SUFFIX}`,
        raw: {
          ...excelJobRows[0]!.raw,
          "invoice number": `INV-XLS-1-REV-${SUFFIX}`,
        },
      },
      {
        ...excelJobRows[1]!,
        containerNo: `NEWC${SUFFIX}2`,
        raw: {
          ...excelJobRows[1]!.raw,
          "container No.": `NEWC${SUFFIX}2`,
        },
      },
    ];

    const updatePreviewRes = await app.request(
      "/api/error-reports/import/preview",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          mode: "EXPORT_JOBS",
          source: "IMPORT_EXCEL",
          rows: updatedExcelRows,
        }),
      }
    );
    expect(updatePreviewRes.status).toBe(200);
    const updatePreview = (
      (await updatePreviewRes.json()) as {
        data: {
          readyCount: number;
          updateCount: number;
          duplicateCount: number;
          rows: Array<{ status: string; warnings: string[] }>;
        };
      }
    ).data;
    expect(updatePreview.readyCount).toBe(0);
    expect(updatePreview.updateCount).toBe(2);
    expect(updatePreview.duplicateCount).toBe(0);
    expect(updatePreview.rows[0]?.status).toBe("UPDATE");
    expect(updatePreview.rows[1]?.status).toBe("UPDATE");

    const updateCommitRes = await app.request(
      "/api/error-reports/import/commit",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          mode: "EXPORT_JOBS",
          source: "IMPORT_EXCEL",
          rows: updatedExcelRows,
        }),
      }
    );
    expect(updateCommitRes.status).toBe(201);
    const updateCommit = (
      (await updateCommitRes.json()) as {
        data: { insertedCount: number; updatedCount: number };
      }
    ).data;
    expect(updateCommit.insertedCount).toBe(0);
    expect(updateCommit.updatedCount).toBe(2);

    // Verify DB records reflect updated invoiceNo and containerNo
    const verifyUpdated1 = (
      (await (
        await app.request(
          `/api/error-reports/export-jobs?search=${encodeURIComponent(wo1)}`,
          { headers: { Cookie: adminCookie } }
        )
      ).json()) as { data: Array<{ invoiceNo: string }> }
    ).data;
    expect(verifyUpdated1[0]?.invoiceNo).toBe(`INV-XLS-1-REV-${SUFFIX}`);

    const verifyUpdated2 = (
      (await (
        await app.request(
          `/api/error-reports/export-jobs?search=${encodeURIComponent(wo2)}`,
          { headers: { Cookie: adminCookie } }
        )
      ).json()) as {
        data: Array<{ containerNo: string | null; dataCompleteness: string }>;
      }
    ).data;
    expect(verifyUpdated2[0]?.containerNo).toBe(`NEWC${SUFFIX}2`);
    expect(verifyUpdated2[0]?.dataCompleteness).toBe("COMPLETE");

    // 13. Bidirectional Auto-Link: Error Report logged FIRST (creates placeholder) -> Export Job uploaded LATER -> reconciles & calculates %
    const lateInv = `INV-LATE-${SUFFIX}`;
    const lateCont = `LATE${SUFFIX}`;
    const lateWo = `WO-LATE-${SUFFIX}`;

    const lateErrRes = await app.request("/api/error-reports", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        invoiceNo: lateInv,
        containerNo: lateCont,
        reportedDate: "2097-06-15",
        responsiblePartyType: "COMPANY_CUSTOMS",
        responsibleDepartmentId: dept.id,
        documentTypeId: decDocType.id,
        errorSummary: "Logged before Export Jobs Excel was uploaded",
      }),
    });
    expect(lateErrRes.status).toBe(201);
    const lateErr = (
      (await lateErrRes.json()) as {
        data: { id: string; exportJob: { id: string; dataCompleteness: string } };
      }
    ).data;
    createdReportIds.push(lateErr.id);
    expect(lateErr.exportJob.dataCompleteness).toBe("ERROR_ONLY_PLACEHOLDER");

    // Now upload the real Export Job via Excel import with matching invoice + container
    const lateJobCommitRes = await app.request(
      "/api/error-reports/import/commit",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          mode: "EXPORT_JOBS",
          source: "IMPORT_EXCEL",
          rows: [
            {
              jobCode: lateWo,
              exportDate: "2097-06-14",
              invoiceNo: lateInv,
              containerNo: lateCont,
            },
          ],
        }),
      }
    );
    expect(lateJobCommitRes.status).toBe(201);

    // Fetch the error report again — it must now point to the real Export Job (WO-LATE-...)
    const relinkedErrRes = await app.request(`/api/error-reports/${lateErr.id}`, {
      headers: { Cookie: adminCookie },
    });
    expect(relinkedErrRes.status).toBe(200);
    const relinkedErr = (
      (await relinkedErrRes.json()) as {
        data: {
          exportJob: { id: string; jobCode: string; dataCompleteness: string };
        };
      }
    ).data;
    expect(relinkedErr.exportJob.jobCode).toBe(lateWo);
    expect(relinkedErr.exportJob.dataCompleteness).toBe("COMPLETE");
    createdJobIds.push(relinkedErr.exportJob.id);

    // Analytics for 2097-06 must now have 0 placeholders and compute 100% errorRatePercent
    const lateAnalyticsRes = await app.request(
      `/api/error-reports/analytics?from=2097-06-01&to=2097-06-30`,
      { headers: { Cookie: adminCookie } }
    );
    expect(lateAnalyticsRes.status).toBe(200);
    const lateAnalytics = (
      (await lateAnalyticsRes.json()) as {
        data: {
          placeholderJobCount: number;
          denominatorStatus: string;
          errorRatePercent: number | null;
        };
      }
    ).data;
    expect(lateAnalytics.placeholderJobCount).toBe(0);
    expect(lateAnalytics.denominatorStatus).toBe("COMPLETE");
    expect(lateAnalytics.errorRatePercent).toBe(100);
  });
});
