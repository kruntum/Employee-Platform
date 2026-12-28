import { ERROR_CODES } from "@employee-platform/shared";
import {
  createFieldJobTypeSchema,
  fieldCheckInFieldsSchema,
  fieldRouteGeometrySchema,
  forceEndFieldJobSchema,
  listFieldJobsQuerySchema,
  updateFieldJobTypeSchema,
} from "@employee-platform/validation";
import type { Context } from "hono";
import type { AuthVariables } from "../../middleware/auth";
import { AppError } from "../../shared/app-error";
import { extractRequestMeta } from "../../shared/request-meta";
import {
  addFieldCheckpoint,
  createFieldJobType,
  deleteFieldJobType,
  endFieldJob,
  fetchFieldRouteGeometry,
  forceEndFieldJob,
  getActiveFieldJob,
  getAuthorizedFieldEvidenceObject,
  listFieldJobs,
  listFieldJobTypes,
  startFieldJob,
  updateFieldJobType,
} from "./field-tracker.service";

type AuthContext = Context<{ Variables: AuthVariables }>;

async function parseMultipartCheckIn(c: AuthContext) {
  const formData = await c.req.formData();
  const photo = formData.get("photo");
  if (!(photo instanceof File)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.INVALID_IMAGE,
      message: "กรุณาถ่ายภาพหลักฐานก่อนบันทึก (photo file is required)",
    });
  }

  const headerIdemKey = c.req.header("Idempotency-Key");
  const rawJobTypeId = formData.get("jobTypeId");
  const rawFields = {
    latitude: formData.get("latitude"),
    longitude: formData.get("longitude"),
    accuracyMeters: formData.get("accuracyMeters"),
    idempotencyKey:
      headerIdemKey ??
      (typeof formData.get("idempotencyKey") === "string"
        ? formData.get("idempotencyKey")
        : ""),
    note: typeof formData.get("note") === "string" ? formData.get("note") : "",
    jobTypeId:
      typeof rawJobTypeId === "string" && rawJobTypeId.trim().length > 0
        ? rawJobTypeId.trim()
        : null,
  };

  const fields = fieldCheckInFieldsSchema.parse(rawFields);
  const photoBytes = new Uint8Array(await photo.arrayBuffer());
  return { fields, photoBytes };
}

export async function listJobTypesHandler(c: AuthContext) {
  const includeInactive = c.req.query("includeInactive") === "true";
  const data = await listFieldJobTypes(includeInactive);
  return c.json({ success: true, data }, 200);
}

export async function createJobTypeHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const body = createFieldJobTypeSchema.parse(await c.req.json());
  const data = await createFieldJobType({
    actorUserId: authUser.id,
    input: body,
    reqMeta: extractRequestMeta(c),
  });
  return c.json({ success: true, data }, 201);
}

export async function updateJobTypeHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const id = c.req.param("id") ?? "";
  const body = updateFieldJobTypeSchema.parse(await c.req.json());
  const data = await updateFieldJobType({
    actorUserId: authUser.id,
    id,
    input: body,
    reqMeta: extractRequestMeta(c),
  });
  return c.json({ success: true, data }, 200);
}

export async function deleteJobTypeHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const id = c.req.param("id") ?? "";
  const data = await deleteFieldJobType({
    actorUserId: authUser.id,
    id,
    reqMeta: extractRequestMeta(c),
  });
  return c.json({ success: true, data }, 200);
}

export async function getActiveJobHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const data = await getActiveFieldJob(authUser.id);
  return c.json({ success: true, data }, 200);
}

export async function listJobsHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const query = listFieldJobsQuerySchema.parse(c.req.query());
  const data = await listFieldJobs({ authUser, query });
  return c.json({ success: true, data }, 200);
}

export async function startJobHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const { fields, photoBytes } = await parseMultipartCheckIn(c);
  const result = await startFieldJob({
    userId: authUser.id,
    fields,
    photoBytes,
    reqMeta: extractRequestMeta(c),
  });
  return c.json(
    { success: true, data: result },
    result.idempotentReplay ? 200 : 201
  );
}

export async function addCheckpointHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const jobId = c.req.param("id") ?? "";
  const { fields, photoBytes } = await parseMultipartCheckIn(c);
  const result = await addFieldCheckpoint({
    userId: authUser.id,
    jobId,
    fields,
    photoBytes,
    reqMeta: extractRequestMeta(c),
  });
  return c.json(
    { success: true, data: result },
    result.idempotentReplay ? 200 : 201
  );
}

export async function endJobHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const jobId = c.req.param("id") ?? "";
  const { fields, photoBytes } = await parseMultipartCheckIn(c);
  const result = await endFieldJob({
    userId: authUser.id,
    jobId,
    fields,
    photoBytes,
    reqMeta: extractRequestMeta(c),
  });
  return c.json(
    { success: true, data: result },
    result.idempotentReplay ? 200 : 201
  );
}

export async function forceEndJobHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const jobId = c.req.param("id") ?? "";
  const body = forceEndFieldJobSchema.parse(await c.req.json());
  const data = await forceEndFieldJob({
    authUser,
    jobId,
    input: body,
    reqMeta: extractRequestMeta(c),
  });
  return c.json({ success: true, data }, 200);
}

export async function getEvidenceContentHandler(c: AuthContext) {
  const authUser = c.get("authUser");
  const storageObjectId = c.req.param("storageObjectId") ?? "";
  const file = await getAuthorizedFieldEvidenceObject({
    authUser,
    storageObjectId,
  });

  const bodyBuffer = file.body.buffer.slice(
    file.body.byteOffset,
    file.body.byteOffset + file.body.byteLength
  ) as ArrayBuffer;

  return new Response(bodyBuffer, {
    status: 200,
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(file.byteSize),
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      ETag: `"${file.sha256}"`,
    },
  });
}

export async function routeGeometryHandler(c: AuthContext) {
  const body = fieldRouteGeometrySchema.parse(await c.req.json());
  const data = await fetchFieldRouteGeometry(body);
  return c.json({ success: true, data }, 200);
}
