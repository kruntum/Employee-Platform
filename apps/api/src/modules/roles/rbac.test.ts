import { afterAll, describe, expect, it } from "bun:test";
import { inArray } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { app } from "../../app";
import { db } from "../../lib/db";

const ADMIN_USERNAME = process.env.INITIAL_ADMIN_USERNAME ?? "admin";
const ADMIN_PASSWORD = process.env.INITIAL_ADMIN_PASSWORD ?? "Admin@123456";
const SUFFIX = String(Date.now()).slice(-6);

const createdUserIds: string[] = [];
const createdRoleIds: string[] = [];

function extractCookie(res: Response): string {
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
  return single ? (single.split(";")[0] ?? "") : "";
}

async function signIn(username: string, password: string): Promise<string> {
  const res = await app.request("/api/auth/sign-in/username", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "http://localhost:5173",
    },
    body: JSON.stringify({ username, password }),
  });
  expect(res.status).toBe(200);
  return extractCookie(res);
}

afterAll(async () => {
  const resourceIds = [...createdUserIds, ...createdRoleIds];
  if (resourceIds.length > 0) {
    await db
      .delete(schema.auditLogs)
      .where(inArray(schema.auditLogs.resourceId, resourceIds));
  }
  if (createdUserIds.length > 0) {
    await db
      .delete(schema.user)
      .where(inArray(schema.user.id, createdUserIds));
  }
  if (createdRoleIds.length > 0) {
    await db
      .delete(schema.roles)
      .where(inArray(schema.roles.id, createdRoleIds));
  }
});

describe("Phase 3 — RBAC (Roles, Permission Registry, Overrides & Guards)", () => {
  it("enforces permission registry, custom role lifecycle, per-user ALLOW/DENY overrides, and last SUPER_ADMIN protection", async () => {
    const adminCookie = await signIn(ADMIN_USERNAME, ADMIN_PASSWORD);

    // 1. Permission registry returns all 22 developer-defined permissions
    const permsRes = await app.request("/api/permissions", {
      headers: { Cookie: adminCookie },
    });
    expect(permsRes.status).toBe(200);
    const permsBody = (await permsRes.json()) as {
      data: Array<{ key: string }>;
    };
    expect(permsBody.data.length).toBeGreaterThanOrEqual(22);

    // 2. List system roles
    const rolesRes = await app.request("/api/roles", {
      headers: { Cookie: adminCookie },
    });
    expect(rolesRes.status).toBe(200);
    const rolesBody = (await rolesRes.json()) as {
      data: Array<{ id: string; code: string; isSystem: boolean }>;
    };
    const superAdminRole = rolesBody.data.find((r) => r.code === "SUPER_ADMIN");
    const staffRole = rolesBody.data.find((r) => r.code === "STAFF");
    expect(superAdminRole).toBeDefined();
    expect(staffRole).toBeDefined();

    // 3. Guards: cannot delete system role, cannot modify SUPER_ADMIN permissions, cannot assign unknown permission
    const delSystemRes = await app.request(`/api/roles/${staffRole!.id}`, {
      method: "DELETE",
      headers: { Cookie: adminCookie },
    });
    expect(delSystemRes.status).toBe(409);

    const modSuperRes = await app.request(
      `/api/roles/${superAdminRole!.id}/permissions`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ permissions: [] }),
      }
    );
    expect(modSuperRes.status).toBe(409);

    const badPermRoleRes = await app.request("/api/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        code: `BAD_${SUFFIX}`,
        name: "Invalid Perm Role",
        permissions: [{ permissionKey: "fake.permission", scope: "all" }],
      }),
    });
    expect(badPermRoleRes.status).toBe(400);

    // 4. Create custom role with department.view
    const customRoleRes = await app.request("/api/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        code: `AUDITOR_${SUFFIX}`,
        name: `Auditor ${SUFFIX}`,
        description: "Read-only department auditor",
        permissions: [{ permissionKey: "department.view", scope: "all" }],
      }),
    });
    expect(customRoleRes.status).toBe(201);
    const customRole = (
      (await customRoleRes.json()) as { data: { id: string; code: string } }
    ).data;
    createdRoleIds.push(customRole.id);

    // 5. Provision test STAFF user -> cannot access /api/departments (403)
    const testUsername = `rbac.${SUFFIX}`;
    const testPassword = "RbacPassword123!";
    const createAccRes = await app.request("/api/admin/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        username: testUsername,
        name: "RBAC Test User",
        email: `${testUsername}@company.local`,
        password: testPassword,
        roleCodes: ["STAFF"],
      }),
    });
    expect(createAccRes.status).toBe(201);
    const testUserId = ((await createAccRes.json()) as { data: { id: string } })
      .data.id;
    createdUserIds.push(testUserId);

    const userCookie = await signIn(testUsername, testPassword);
    const deptForbidden = await app.request("/api/departments", {
      headers: { Cookie: userCookie },
    });
    expect(deptForbidden.status).toBe(403);

    // 6. Assign custom AUDITOR role -> user can now access /api/departments (200)
    const assignRoleRes = await app.request(
      `/api/roles/users/${testUserId}/roles`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ roleIds: [staffRole!.id, customRole.id] }),
      }
    );
    expect(assignRoleRes.status).toBe(200);

    const deptAllowed = await app.request("/api/departments", {
      headers: { Cookie: userCookie },
    });
    expect(deptAllowed.status).toBe(200);

    // 7. Per-user overrides: DENY department.view + ALLOW position.view
    const overrideRes = await app.request(
      `/api/roles/users/${testUserId}/permissions`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          overrides: [
            { permissionKey: "department.view", effect: "DENY", scope: "all" },
            { permissionKey: "position.view", effect: "ALLOW", scope: "all" },
          ],
        }),
      }
    );
    expect(overrideRes.status).toBe(200);

    const deptDeniedByOverride = await app.request("/api/departments", {
      headers: { Cookie: userCookie },
    });
    expect(deptDeniedByOverride.status).toBe(403);

    const posAllowedByOverride = await app.request("/api/positions", {
      headers: { Cookie: userCookie },
    });
    expect(posAllowedByOverride.status).toBe(200);

    // 8. Guard: cannot remove SUPER_ADMIN from last active SUPER_ADMIN
    const adminMeRes = await app.request("/api/me", {
      headers: { Cookie: adminCookie },
    });
    const adminUserId = (
      (await adminMeRes.json()) as { data: { user: { id: string } } }
    ).data.user.id;

    const stripSuperAdminRes = await app.request(
      `/api/roles/users/${adminUserId}/roles`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ roleIds: [staffRole!.id] }),
      }
    );
    expect(stripSuperAdminRes.status).toBe(409);

    // 9. Guard: cannot delete custom role while user is assigned -> unassign -> delete succeeds
    const delBusyRole = await app.request(`/api/roles/${customRole.id}`, {
      method: "DELETE",
      headers: { Cookie: adminCookie },
    });
    expect(delBusyRole.status).toBe(409);

    const unassignRes = await app.request(
      `/api/roles/users/${testUserId}/roles`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ roleIds: [staffRole!.id] }),
      }
    );
    expect(unassignRes.status).toBe(200);

    const delCustomRole = await app.request(`/api/roles/${customRole.id}`, {
      method: "DELETE",
      headers: { Cookie: adminCookie },
    });
    expect(delCustomRole.status).toBe(200);
  });
});
