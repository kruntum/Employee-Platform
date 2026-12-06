import type { Context, Next } from "hono";

export async function requestIdMiddleware(c: Context, next: Next) {
  const incomingId = c.req.header("x-request-id");
  const requestId =
    incomingId && incomingId.length <= 64 ? incomingId : crypto.randomUUID();

  c.set("requestId", requestId);
  c.header("X-Request-Id", requestId);
  await next();
}
