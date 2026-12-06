import { describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@employee-platform/shared";
import { Hono } from "hono";
import { z } from "zod";
import { errorHandler, notFoundHandler } from "./error-handler";
import { requestIdMiddleware } from "./request-id";
import { AppError } from "../shared/app-error";

describe("Centralized Error Handler — Unit Tests", () => {
  const testApp = new Hono<{ Variables: { requestId: string } }>();
  testApp.use("*", requestIdMiddleware);
  testApp.get("/app-error", () => {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message: "Duplicate record",
    });
  });
  testApp.get("/zod-error", () => {
    z.object({ email: z.string().email() }).parse({ email: "invalid" });
    return new Response("ok");
  });
  testApp.get("/unexpected", () => {
    throw new Error("SELECT * FROM secret_table WHERE password='leaked'");
  });
  testApp.notFound(notFoundHandler);
  testApp.onError(errorHandler);

  it("formats AppError into standard envelope with requestId", async () => {
    const res = await testApp.request("/app-error");
    expect(res.status).toBe(409);
    const body = (await res.json()) as {
      success: boolean;
      error: { code: string; message: string; requestId?: string };
    };
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("CONFLICT");
    expect(body.error.message).toBe("Duplicate record");
    expect(body.error.requestId).toBeDefined();
  });

  it("formats ZodError into 400 VALIDATION_ERROR with field details", async () => {
    const res = await testApp.request("/zod-error");
    expect(res.status).toBe(400);
    const body = (await res.json()) as {
      success: boolean;
      error: {
        code: string;
        details?: Array<{ field?: string; message: string }>;
      };
    };
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details?.[0]?.field).toBe("email");
  });

  it("masks unexpected internal errors without leaking sensitive details", async () => {
    const res = await testApp.request("/unexpected");
    expect(res.status).toBe(500);
    const raw = await res.text();
    expect(raw).not.toContain("secret_table");
    expect(raw).not.toContain("leaked");
    const body = JSON.parse(raw) as {
      success: boolean;
      error: { code: string; message: string };
    };
    expect(body.error.code).toBe("INTERNAL_ERROR");
  });
});
