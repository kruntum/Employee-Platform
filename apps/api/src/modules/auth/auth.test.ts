import { afterAll, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { app } from "../../app";
import { db } from "../../lib/db";

const ADMIN_USERNAME = process.env.INITIAL_ADMIN_USERNAME ?? "admin";
const ADMIN_PASSWORD = process.env.INITIAL_ADMIN_PASSWORD ?? "Admin@123456";
const TEST_STAFF_USERNAME = `test.staff.${Date.now()}`;
const TEST_STAFF_EMAIL = `${TEST_STAFF_USERNAME}@company.local`;
const TEST_STAFF_PASSWORD = "StaffPassword123!";

let createdStaffId: string | null = null;

function extractCookieHeader(res: Response): string {
  const setCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [];
  if (setCookies.length > 0) {
    return setCookies
      .map((c) => c.split(";")[0])
      .filter(Boolean)
      .join("; ");
  }
  const single = res.headers.get("set-cookie");
  return single ? single.split(";")[0] ?? "" : "";
}

afterAll(async () => {
  if (createdStaffId) {
    await db
      .delete(schema.auditLogs)
      .where(eq(schema.auditLogs.resourceId, createdStaffId));
    await db.delete(schema.user).where(eq(schema.user.id, createdStaffId));
  }
});

describe("Phase 1 — Authentication & Admin Account Provisioning", () => {
  it("blocks public self-registration (/api/auth/sign-up/email)", async () => {
    const res = await app.request("/api/auth/sign-up/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:5173",
      },
      body: JSON.stringify({
        email: "attacker@example.com",
        password: "Password123!",
        name: "Public Attacker",
        username: "attacker",
      }),
    });

    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
  });

  it("rejects unauthenticated requests to /api/me with 401", async () => {
    const res = await app.request("/api/me");
    expect(res.status).toBe(401);

    const body = (await res.json()) as {
      success: boolean;
      error: { code: string };
    };
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("supports full lifecycle: admin login, provisioning, staff login, RBAC, deactivation, last SUPER_ADMIN guard, and logout", async () => {
    // 1. Admin signs in with username + password
    const adminLoginRes = await app.request("/api/auth/sign-in/username", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:5173",
      },
      body: JSON.stringify({
        username: ADMIN_USERNAME,
        password: ADMIN_PASSWORD,
      }),
    });

    expect(adminLoginRes.status).toBe(200);
    const adminCookie = extractCookieHeader(adminLoginRes);
    expect(adminCookie.length).toBeGreaterThan(0);

    // 2. GET /api/me returns SUPER_ADMIN user & permissions
    const meRes = await app.request("/api/me", {
      headers: { Cookie: adminCookie },
    });
    expect(meRes.status).toBe(200);
    const meBody = (await meRes.json()) as {
      success: boolean;
      data: {
        user: {
          id: string;
          username: string;
          roles: Array<{ code: string }>;
          permissions: string[];
        };
      };
    };
    expect(meBody.success).toBe(true);
    expect(meBody.data.user.username).toBe(ADMIN_USERNAME.toLowerCase());
    expect(meBody.data.user.roles.some((r) => r.code === "SUPER_ADMIN")).toBe(
      true
    );

    const adminUserId = meBody.data.user.id;

    // 3. Guard: cannot deactivate the last active SUPER_ADMIN
    const deactivateAdminRes = await app.request(
      `/api/admin/accounts/${adminUserId}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({ isActive: false }),
      }
    );
    expect(deactivateAdminRes.status).toBe(409);

    // 4. Admin provisions a new STAFF account
    const createRes = await app.request("/api/admin/accounts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        username: TEST_STAFF_USERNAME,
        name: "Test Staff",
        email: TEST_STAFF_EMAIL,
        password: TEST_STAFF_PASSWORD,
        roleCodes: ["STAFF"],
      }),
    });
    expect(createRes.status).toBe(201);
    const createBody = (await createRes.json()) as {
      success: boolean;
      data: { id: string; username: string; isActive: boolean };
    };
    expect(createBody.success).toBe(true);
    expect(createBody.data.isActive).toBe(true);
    createdStaffId = createBody.data.id;

    // 5. STAFF logs in with username + password
    const staffLoginRes = await app.request("/api/auth/sign-in/username", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:5173",
      },
      body: JSON.stringify({
        username: TEST_STAFF_USERNAME,
        password: TEST_STAFF_PASSWORD,
      }),
    });
    expect(staffLoginRes.status).toBe(200);
    const staffCookie = extractCookieHeader(staffLoginRes);
    expect(staffCookie.length).toBeGreaterThan(0);

    // 6. STAFF can access /api/me but is FORBIDDEN (403) on /api/admin/accounts
    const staffMeRes = await app.request("/api/me", {
      headers: { Cookie: staffCookie },
    });
    expect(staffMeRes.status).toBe(200);

    const staffAdminRes = await app.request("/api/admin/accounts", {
      headers: { Cookie: staffCookie },
    });
    expect(staffAdminRes.status).toBe(403);

    // 7. Admin deactivates STAFF -> existing session immediately invalid & re-login blocked
    const deactivateStaffRes = await app.request(
      `/api/admin/accounts/${createdStaffId}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({ isActive: false }),
      }
    );
    expect(deactivateStaffRes.status).toBe(200);

    const staffMeAfterDeactivate = await app.request("/api/me", {
      headers: { Cookie: staffCookie },
    });
    expect([401, 403]).toContain(staffMeAfterDeactivate.status);

    const staffReloginRes = await app.request("/api/auth/sign-in/username", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:5173",
      },
      body: JSON.stringify({
        username: TEST_STAFF_USERNAME,
        password: TEST_STAFF_PASSWORD,
      }),
    });
    expect(staffReloginRes.status).toBe(403);

    // 8. Admin signs out -> session revoked
    const logoutRes = await app.request("/api/auth/sign-out", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:5173",
        Cookie: adminCookie,
      },
      body: JSON.stringify({}),
    });
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await app.request("/api/me", {
      headers: { Cookie: adminCookie },
    });
    expect(meAfterLogout.status).toBe(401);
  });
});
