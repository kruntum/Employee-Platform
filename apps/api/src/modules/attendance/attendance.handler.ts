import type { AttendanceEventType } from "@employee-platform/shared";
import { ERROR_CODES } from "@employee-platform/shared";
import {
  attendanceHistoryQuerySchema,
  attendanceSubmitFieldsSchema,
  createCompanySiteSchema,
  createSiteGeofenceSchema,
  paginationQuerySchema,
  updateCompanySiteSchema,
  updateSiteGeofenceSchema,
} from "@employee-platform/validation";
import type { Context } from "hono";
import type { AuthVariables } from "../../middleware/auth";
import { AppError } from "../../shared/app-error";
import { extractRequestMeta } from "../../shared/request-meta";
import {
  createCompanySite,
  createSiteGeofence,
  getTodayAttendance,
  listAttendanceRecords,
  listCompanySitesWithGeofences,
  listValidationEvents,
  submitAttendanceEvent,
  updateCompanySite,
  updateSiteGeofence,
} from "./attendance.service";

type AuthContext = Context<{ Variables: AuthVariables }>;

export async function getTodayHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const data = await getTodayAttendance(authUser.id);
  return c.json({ success: true, data }, 200);
}

async function handleSubmitAttendance(
  c: AuthContext,
  eventType: AttendanceEventType
) {
  const authUser = c.get("authUser");
  const formData = await c.req.formData();

  const photo = formData.get("photo");
  if (!(photo instanceof File)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.INVALID_IMAGE,
      message: "กรุณาถ่ายภาพยืนยันตัวตนก่อนลงเวลา (photo file is required)",
    });
  }

  const headerIdemKey = c.req.header("Idempotency-Key");
  const rawFields = {
    latitude: formData.get("latitude"),
    longitude: formData.get("longitude"),
    accuracyMeters: formData.get("accuracyMeters"),
    idempotencyKey:
      headerIdemKey ??
      (typeof formData.get("idempotencyKey") === "string"
        ? formData.get("idempotencyKey")
        : ""),
  };

  const fields = attendanceSubmitFieldsSchema.parse(rawFields);
  const photoBytes = new Uint8Array(await photo.arrayBuffer());

  const result = await submitAttendanceEvent({
    userId: authUser.id,
    eventType,
    fields,
    photoBytes,
    reqMeta: extractRequestMeta(c),
  });

  return c.json(
    { success: true, data: result },
    result.idempotentReplay ? 200 : 201
  );
}

export async function checkInHandler(c: AuthContext) {
  return handleSubmitAttendance(c, "CHECK_IN");
}

export async function checkOutHandler(c: AuthContext) {
  return handleSubmitAttendance(c, "CHECK_OUT");
}

export async function listMyAttendanceHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const query = attendanceHistoryQuerySchema.parse(c.req.query());
  const result = await listAttendanceRecords({
    query,
    restrictToUserId: authUser.id,
  });
  return c.json({ success: true, data: result.data, meta: result.meta }, 200);
}

export async function listAdminAttendanceHandler(c: AuthContext) {
  const query = attendanceHistoryQuerySchema.parse(c.req.query());
  const result = await listAttendanceRecords({ query });
  return c.json({ success: true, data: result.data, meta: result.meta }, 200);
}

export async function listValidationEventsHandler(c: AuthContext) {
  const query = paginationQuerySchema.parse(c.req.query());
  const result = await listValidationEvents({
    page: query.page,
    pageSize: query.pageSize,
  });
  return c.json({ success: true, data: result.data, meta: result.meta }, 200);
}

export async function listSitesHandler(c: AuthContext) {
  const data = await listCompanySitesWithGeofences();
  return c.json({ success: true, data }, 200);
}

export async function createSiteHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const body = createCompanySiteSchema.parse(await c.req.json());
  const data = await createCompanySite(
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  return c.json({ success: true, data }, 201);
}

export async function updateSiteHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const id = c.req.param("id") ?? "";
  const body = updateCompanySiteSchema.parse(await c.req.json());
  const data = await updateCompanySite(
    id,
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  return c.json({ success: true, data }, 200);
}

export async function createGeofenceHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const body = createSiteGeofenceSchema.parse(await c.req.json());
  const data = await createSiteGeofence(
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  return c.json({ success: true, data }, 201);
}

export async function updateGeofenceHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const id = c.req.param("id") ?? "";
  const body = updateSiteGeofenceSchema.parse(await c.req.json());
  const data = await updateSiteGeofence(
    id,
    body,
    authUser.id,
    extractRequestMeta(c)
  );
  return c.json({ success: true, data }, 200);
}
