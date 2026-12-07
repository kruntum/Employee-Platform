import { afterAll, describe, expect, it } from "bun:test";
import { inArray } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { app } from "../../app";
import { db } from "../../lib/db";

const ADMIN_USERNAME = process.env.INITIAL_ADMIN_USERNAME ?? "admin";
const ADMIN_PASSWORD = process.env.INITIAL_ADMIN_PASSWORD ?? "Admin@123456";
const SUFFIX = String(Date.now()).slice(-6);

const createdUserIds: string[] = [];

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
  if (createdUserIds.length > 0) {
    await db
      .delete(schema.auditLogs)
      .where(inArray(schema.auditLogs.resourceId, createdUserIds));
    await db
      .delete(schema.user)
      .where(inArray(schema.user.id, createdUserIds));
  }
});

describe("Security Hardening — Privilege Escalation, CSRF Origin & URL Validation", () => {
  it("prevents ADMIN from escalating to SUPER_ADMIN or modifying SUPER_ADMIN accounts, blocks cross-origin mutations, and rejects unsafe URLs", async () => {
    const superCookie = await signIn(ADMIN_USERNAME, ADMIN_PASSWORD);

    // Get SUPER_ADMIN user ID & SUPER_ADMIN role ID
    const superMeRes = await app.request("/api/me", {
      headers: { Cookie: superCookie },
    });
    const superUserId = (
      (await superMeRes.json()) as { data: { user: { id: string } } }
    ).data.user.id;

    const rolesRes = await app.request("/api/roles", {
      headers: { Cookie: superCookie },
    });
    const roles = (
      (await rolesRes.json()) as { data: Array<{ id: string; code: string }> }
    ).data;
    const superRole = roles.find((r) => r.code === "SUPER_ADMIN")!;

    // 1. Provision a regular ADMIN user
    const regularAdminUsername = `sec.admin.${SUFFIX}`;
    const regularAdminPassword = "AdminPassword123!";
    const createRes = await app.request("/api/admin/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: superCookie },
      body: JSON.stringify({
        username: regularAdminUsername,
        name: "Regular Admin",
        email: `${regularAdminUsername}@company.local`,
        password: regularAdminPassword,
        roleCodes: ["ADMIN"],
      }),
    });
    expect(createRes.status).toBe(201);
    const regularAdminId = (
      (await createRes.json()) as { data: { id: string } }
    ).data.id;
    createdUserIds.push(regularAdminId);

    const adminCookie = await signIn(
      regularAdminUsername,
      regularAdminPassword
    );

    // 2. ADMIN cannot provision a new SUPER_ADMIN account (403)
    const escalateProvision = await app.request("/api/admin/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        username: `evil.super.${SUFFIX}`,
        name: "Escalated Super",
        email: `evil.super.${SUFFIX}@company.local`,
        password: "Password123!",
        roleCodes: ["SUPER_ADMIN"],
      }),
    });
    expect(escalateProvision.status).toBe(403);

    // 3. ADMIN cannot assign SUPER_ADMIN role to themselves (403)
    const escalateSelf = await app.request(
      `/api/roles/users/${regularAdminId}/roles`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ roleIds: [superRole.id] }),
      }
    );
    expect(escalateSelf.status).toBe(403);

    // 4. ADMIN cannot reset password or revoke sessions of a SUPER_ADMIN (403)
    const hijackSuper = await app.request(`/api/admin/accounts/${superUserId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ password: "HijackedPassword123!" }),
    });
    expect(hijackSuper.status).toBe(403);

    const revokeSuper = await app.request(
      `/api/admin/accounts/${superUserId}/revoke-sessions`,
      { method: "POST", headers: { Cookie: adminCookie } }
    );
    expect(revokeSuper.status).toBe(403);

    // 5. CSRF Origin check blocks cross-origin state-changing requests (403)
    const csrfRes = await app.request("/api/departments", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://evil-attacker.example.com",
        Cookie: superCookie,
      },
      body: JSON.stringify({ code: "CSRF", name: "Blocked" }),
    });
    expect(csrfRes.status).toBe(403);

    // 6. Reject open-redirect / external URLs in notification broadcast (400)
    const badNotifLink = await app.request("/api/notifications/broadcast", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: superCookie },
      body: JSON.stringify({
        title: "Phishing",
        body: "Click here",
        link: "https://evil.example.com/phish",
      }),
    });
    expect(badNotifLink.status).toBe(400);

    const protocolRelativeLink = await app.request(
      "/api/notifications/broadcast",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: superCookie },
        body: JSON.stringify({
          title: "Phishing",
          body: "Click here",
          link: "//evil.example.com/phish",
        }),
      }
    );
    expect(protocolRelativeLink.status).toBe(400);
  });
});
