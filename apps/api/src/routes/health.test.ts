import { describe, expect, it } from "bun:test";
import { app } from "../app";

describe("API Foundation Routes", () => {
  it("returns standard 404 envelope for unknown routes", async () => {
    const res = await app.request("/api/does-not-exist");
    expect(res.status).toBe(404);

    const body = (await res.json()) as {
      success: boolean;
      error: { code: string; message: string; requestId?: string };
    };

    expect(body.success).toBe(false);
    expect(body.error.code).toBe("NOT_FOUND");
    expect(body.error.requestId).toBeDefined();
    expect(res.headers.get("X-Request-Id")).toBeDefined();
  });

  it("responds on /api/health with standard envelope", async () => {
    const res = await app.request("/api/health");
    expect([200, 503]).toContain(res.status);

    const body = (await res.json()) as {
      success: boolean;
      data: {
        status: string;
        service: string;
        database: { status: string };
      };
    };

    expect(body.success).toBe(true);
    expect(body.data.service).toBe("employee-platform-api");
    expect(["ok", "degraded"]).toContain(body.data.status);
    expect(["connected", "disconnected"]).toContain(body.data.database.status);
  });
});
