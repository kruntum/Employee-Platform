import type { ApiErrorResponse } from "@employee-platform/shared";
import { ERROR_CODES } from "@employee-platform/shared";
import type { Context } from "hono";
import { ZodError } from "zod";
import { AppError } from "../shared/app-error";

export function errorHandler(err: Error, c: Context) {
  const requestId = c.get("requestId") as string | undefined;

  if (err instanceof AppError) {
    const body: ApiErrorResponse = {
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
        ...(requestId ? { requestId } : {}),
      },
    };
    return c.json(body, err.statusCode);
  }

  if (err instanceof ZodError) {
    const body: ApiErrorResponse = {
      success: false,
      error: {
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Request validation failed",
        details: err.issues.map((issue) => ({
          field: issue.path.join(".") || undefined,
          message: issue.message,
        })),
        ...(requestId ? { requestId } : {}),
      },
    };
    return c.json(body, 400);
  }

  // Never log raw secrets or expose stack traces to clients
  console.error(
    JSON.stringify({
      level: "error",
      requestId,
      method: c.req.method,
      path: c.req.path,
      errorName: err.name,
      message: err.message,
    })
  );

  const body: ApiErrorResponse = {
    success: false,
    error: {
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "An unexpected internal error occurred",
      ...(requestId ? { requestId } : {}),
    },
  };

  return c.json(body, 500);
}

export function notFoundHandler(c: Context) {
  const requestId = c.get("requestId") as string | undefined;
  const body: ApiErrorResponse = {
    success: false,
    error: {
      code: ERROR_CODES.NOT_FOUND,
      message: `Route ${c.req.method} ${c.req.path} not found`,
      ...(requestId ? { requestId } : {}),
    },
  };
  return c.json(body, 404);
}
