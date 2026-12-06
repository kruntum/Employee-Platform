import type {
  ApiSuccessResponse,
  HealthCheckData,
} from "@employee-platform/shared";
import { Hono } from "hono";
import { checkDatabaseHealth } from "../lib/db";
import { env } from "../lib/env";

const startedAt = Date.now();

export const healthRoute = new Hono();

healthRoute.get("/", async (c) => {
  const dbHealth = await checkDatabaseHealth();
  const isOk = dbHealth.connected;

  const payload: ApiSuccessResponse<HealthCheckData> = {
    success: true,
    data: {
      status: isOk ? "ok" : "degraded",
      service: "employee-platform-api",
      environment: env.NODE_ENV,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      database: {
        status: dbHealth.connected ? "connected" : "disconnected",
        ...(dbHealth.latencyMs !== undefined
          ? { latencyMs: dbHealth.latencyMs }
          : {}),
      },
    },
  };

  return c.json(payload, isOk ? 200 : 503);
});
