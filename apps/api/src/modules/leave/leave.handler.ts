import { ERROR_CODES, PERMISSIONS } from "@employee-platform/shared";
import {
  adjustLeaveBalanceSchema,
  allocateLeaveBalanceSchema,
  approveLeaveRequestSchema,
  cancelLeaveRequestSchema,
  createBlackoutPeriodSchema,
  createHolidaySchema,
  createLeaveRequestSchema,
  createLeaveTypeSchema,
  listLeaveRequestsQuerySchema,
  previewLeaveDurationSchema,
  rejectLeaveRequestSchema,
  updateBlackoutPeriodSchema,
  updateHolidaySchema,
  updateLeaveTypeSchema,
} from "@employee-platform/validation";
import type { Context } from "hono";
import type { AuthVariables } from "../../middleware/auth";
import { AppError } from "../../shared/app-error";
import { extractRequestMeta } from "../../shared/request-meta";
import { getBangkokWorkDate } from "../attendance/geofence";
import {
  adjustLeaveBalance,
  allocateLeaveBalances,
  approveLeaveRequest,
  cancelLeaveRequest,
  createBlackoutPeriod,
  createCompanyHoliday,
  createLeaveRequest,
  createLeaveType,
  deleteBlackoutPeriod,
  deleteCompanyHoliday,
  getApprovedLeaveOverlay,
  getAuthorizedLeaveAttachment,
  getLeaveReportSummary,
  getLeaveRequestById,
  getPayrollMasterReport,
  listActiveColleagues,
  listBalanceAdjustments,
  listBlackoutPeriods,
  listCompanyHolidays,
  listLeaveBalances,
  listLeaveRequests,
  listLeaveTypes,
  previewLeaveDuration,
  rejectLeaveRequest,
  updateBlackoutPeriod,
  updateCompanyHoliday,
  updateLeaveType,
  uploadLeaveAttachment,
} from "./leave.service";

type AuthContext = Context<{ Variables: AuthVariables }>;

export async function listTypesHandler(c: AuthContext) {
  const includeInactive = c.req.query("includeInactive") === "true";
  const data = await listLeaveTypes(includeInactive);
  return c.json({ success: true, data }, 200);
}

export async function createTypeHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const body = createLeaveTypeSchema.parse(await c.req.json());
  const data = await createLeaveType(body, authUser.id, extractRequestMeta(c));
  return c.json({ success: true, data }, 201);
}

export async function updateTypeHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const id = c.req.param("id") ?? "";
  const body = updateLeaveTypeSchema.parse(await c.req.json());
  const data = await updateLeaveType(
    id,
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  return c.json({ success: true, data }, 200);
}

export async function listHolidaysHandler(c: AuthContext) {
  const rawYear = c.req.query("year");
  const year = rawYear ? Number(rawYear) : undefined;
  const data = await listCompanyHolidays(
    year && Number.isFinite(year) ? year : undefined
  );
  return c.json({ success: true, data }, 200);
}

export async function createHolidayHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const body = createHolidaySchema.parse(await c.req.json());
  const data = await createCompanyHoliday(
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  return c.json({ success: true, data }, 201);
}

export async function updateHolidayHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const id = c.req.param("id") ?? "";
  const body = updateHolidaySchema.parse(await c.req.json());
  const data = await updateCompanyHoliday(
    id,
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  return c.json({ success: true, data }, 200);
}

export async function deleteHolidayHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const id = c.req.param("id") ?? "";
  const data = await deleteCompanyHoliday(
    id,
    authUser.id,
    extractRequestMeta(c)
  );
  return c.json({ success: true, data }, 200);
}

export async function listBlackoutsHandler(c: AuthContext) {
  const data = await listBlackoutPeriods();
  return c.json({ success: true, data }, 200);
}

export async function createBlackoutHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const body = createBlackoutPeriodSchema.parse(await c.req.json());
  const data = await createBlackoutPeriod(
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  return c.json({ success: true, data }, 201);
}

export async function updateBlackoutHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const id = c.req.param("id") ?? "";
  const body = updateBlackoutPeriodSchema.parse(await c.req.json());
  const data = await updateBlackoutPeriod(
    id,
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  return c.json({ success: true, data }, 200);
}

export async function deleteBlackoutHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const id = c.req.param("id") ?? "";
  const data = await deleteBlackoutPeriod(
    id,
    authUser.id,
    extractRequestMeta(c)
  );
  return c.json({ success: true, data }, 200);
}

export async function listMyBalancesHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const rawYear = c.req.query("year");
  const year =
    rawYear && Number.isFinite(Number(rawYear))
      ? Number(rawYear)
      : Number(getBangkokWorkDate().slice(0, 4));
  const data = await listLeaveBalances({ year, userId: authUser.id });
  return c.json({ success: true, data }, 200);
}

export async function listBalancesHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const rawYear = c.req.query("year");
  const year =
    rawYear && Number.isFinite(Number(rawYear))
      ? Number(rawYear)
      : Number(getBangkokWorkDate().slice(0, 4));
  const departmentId = c.req.query("departmentId") || undefined;
  const userId = c.req.query("userId") || undefined;

  const isSuperAdmin = authUser.roles.some((r) => r.code === "SUPER_ADMIN");
  const canViewAll =
    isSuperAdmin || authUser.permissions.includes(PERMISSIONS.LEAVE_VIEW_ALL);

  if (!canViewAll) {
    const ownDept = authUser.employeeProfile?.department?.id;
    const data = await listLeaveBalances({
      year,
      departmentId: ownDept ?? undefined,
      userId: ownDept ? userId : authUser.id,
    });
    return c.json({ success: true, data }, 200);
  }

  const data = await listLeaveBalances({ year, departmentId, userId });
  return c.json({ success: true, data }, 200);
}

export async function listBalanceAdjustmentsHandler(c: AuthContext) {
  const id = c.req.param("id") ?? "";
  const data = await listBalanceAdjustments(id);
  return c.json({ success: true, data }, 200);
}

export async function allocateBalancesHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const body = allocateLeaveBalanceSchema.parse(await c.req.json());
  const data = await allocateLeaveBalances(
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  return c.json({ success: true, data }, 200);
}

export async function adjustBalanceHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const id = c.req.param("id") ?? "";
  const body = adjustLeaveBalanceSchema.parse(await c.req.json());
  const data = await adjustLeaveBalance(
    id,
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  return c.json({ success: true, data }, 200);
}

export async function listColleaguesHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const data = await listActiveColleagues(authUser.id);
  return c.json({ success: true, data }, 200);
}

export async function previewDurationHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const body = previewLeaveDurationSchema.parse(await c.req.json());
  const data = await previewLeaveDuration(authUser, body);
  return c.json({ success: true, data }, 200);
}

export async function listRequestsHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const query = listLeaveRequestsQuerySchema.parse(c.req.query());
  const result = await listLeaveRequests({ actor: authUser, query });
  return c.json({ success: true, data: result.data, meta: result.meta }, 200);
}

export async function getRequestHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const id = c.req.param("id") ?? "";
  const data = await getLeaveRequestById(id, authUser);
  return c.json({ success: true, data }, 200);
}

export async function createRequestHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const body = createLeaveRequestSchema.parse(await c.req.json());
  const data = await createLeaveRequest(authUser, body, extractRequestMeta(c));
  return c.json({ success: true, data }, 201);
}

export async function approveRequestHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const id = c.req.param("id") ?? "";
  const body = approveLeaveRequestSchema.parse(await c.req.json().catch(() => ({})));
  const data = await approveLeaveRequest(
    id,
    authUser,
    body.comment ?? null,
    extractRequestMeta(c)
  );
  return c.json({ success: true, data }, 200);
}

export async function rejectRequestHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const id = c.req.param("id") ?? "";
  const body = rejectLeaveRequestSchema.parse(await c.req.json());
  const data = await rejectLeaveRequest(
    id,
    authUser,
    body.comment,
    extractRequestMeta(c)
  );
  return c.json({ success: true, data }, 200);
}

export async function cancelRequestHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const id = c.req.param("id") ?? "";
  const body = cancelLeaveRequestSchema.parse(await c.req.json().catch(() => ({})));
  const data = await cancelLeaveRequest(
    id,
    authUser,
    body.comment ?? null,
    extractRequestMeta(c)
  );
  return c.json({ success: true, data }, 200);
}

export async function uploadAttachmentHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const id = c.req.param("id") ?? "";
  const formData = await c.req.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "กรุณาเลือกไฟล์แนบ (PDF, JPEG, PNG หรือ WebP)",
    });
  }

  const fileBytes = new Uint8Array(await file.arrayBuffer());
  const data = await uploadLeaveAttachment({
    requestId: id,
    actor: authUser,
    originalFileName: file.name || "attachment",
    fileBytes,
  });

  return c.json({ success: true, data }, 201);
}

export async function getAttachmentHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const attachmentId = c.req.param("attachmentId") ?? "";
  const file = await getAuthorizedLeaveAttachment(attachmentId, authUser);

  return new Response(new Uint8Array(file.body), {
    status: 200,
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(file.byteSize),
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `inline; filename="${encodeURIComponent(file.originalFileName)}"`,
      ETag: `"${file.sha256}"`,
    },
  });
}

export async function getApprovedOverlayHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const userId = c.req.query("userId") || authUser.id;
  const from = c.req.query("from") || "";
  const to = c.req.query("to") || "";

  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "from and to must be YYYY-MM-DD",
    });
  }

  const isSuperAdmin = authUser.roles.some((r) => r.code === "SUPER_ADMIN");
  const canViewAll =
    isSuperAdmin ||
    authUser.permissions.includes(PERMISSIONS.LEAVE_VIEW_ALL) ||
    authUser.permissions.includes(PERMISSIONS.ATTENDANCE_MANAGE);

  if (userId !== authUser.id && !canViewAll) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "Forbidden",
    });
  }

  const data = await getApprovedLeaveOverlay({ userId, from, to });
  return c.json({ success: true, data }, 200);
}

export async function getLeaveReportSummaryHandler(c: AuthContext) {
  const from = c.req.query("from") || "";
  const to = c.req.query("to") || "";
  const rawYear = c.req.query("year");
  const departmentId = c.req.query("departmentId") || undefined;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "from and to must be YYYY-MM-DD",
    });
  }

  const year =
    rawYear && Number.isFinite(Number(rawYear))
      ? Number(rawYear)
      : Number(to.slice(0, 4));

  const data = await getLeaveReportSummary({ from, to, year, departmentId });
  return c.json({ success: true, data }, 200);
}

export async function getPayrollMasterReportHandler(c: AuthContext) {
  const from = c.req.query("from") || "";
  const to = c.req.query("to") || "";
  const departmentId = c.req.query("departmentId") || undefined;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "from and to must be YYYY-MM-DD",
    });
  }

  const data = await getPayrollMasterReport({ from, to, departmentId });
  return c.json({ success: true, data }, 200);
}
