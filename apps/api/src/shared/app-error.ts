import type { ApiErrorDetail, ErrorCode } from "@employee-platform/shared";
import type { ContentfulStatusCode } from "hono/utils/http-status";

export class AppError extends Error {
  public readonly statusCode: ContentfulStatusCode;
  public readonly code: ErrorCode;
  public readonly details?: ApiErrorDetail[];

  constructor(params: {
    statusCode: ContentfulStatusCode;
    code: ErrorCode;
    message: string;
    details?: ApiErrorDetail[];
  }) {
    super(params.message);
    this.name = "AppError";
    this.statusCode = params.statusCode;
    this.code = params.code;
    this.details = params.details;
  }
}
