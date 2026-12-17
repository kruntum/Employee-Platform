import type { Context } from "hono";

export interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

export function extractRequestMeta(c: Context): RequestMeta {
  return {
    ipAddress:
      c.req.header("cf-connecting-ip")?.trim() ||
      c.req.header("x-real-ip")?.trim() ||
      c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
      undefined,
    userAgent: c.req.header("user-agent") ?? undefined,
  };
}
