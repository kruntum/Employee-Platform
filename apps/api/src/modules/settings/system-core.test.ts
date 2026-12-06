import { afterAll, describe, expect, it } from "bun:test";
import { eq, inArray } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { app } from "../../app";
import { db } from "../../lib/db";

const ADMIN_USERNAME = process.env.INITIAL_ADMIN_USERNAME ?? "admin";
const ADMIN_PASSWORD = process.env.INITIAL_ADMIN_PASSWORD ?? "Admin@123456";
const SUFFIX = String(Date.now()).slice(-6);

const createdUserIds: string[] = [];
const broadcastTitle = `Phase4 Test Announcement ${SUFFIX}`;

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
  await db
    .delete(schema.notifications)
    .where(eq(schema.notifications.title, broadcastTitle));
  if (createdUserIds.length > 0) {
    await db
      .delete(schema.auditLogs)
      .where(inArray(schema.auditLogs.resourceId, createdUserIds));
    await db
      .delete(schema.user)
      .where(inArray(schema.user.id, createdUserIds));
  }
});

describe("Phase 4 — System Core (Dashboard, Audit Logs, Notifications, Settings)", () => {
  it("supports settings CRUD, notification broadcast/read, audit log querying, and RBAC-scoped dashboard summary", async () => {
    const adminCookie = await signIn(ADMIN_USERNAME, ADMIN_PASSWORD);

    // 1. Read & update System Settings
    const initialSettingsRes = await app.request("/api/settings", {
      headers: { Cookie: adminCookie },
    });
    expect(initialSettingsRes.status).toBe(200);
    const initialSettings = (
      (await initialSettingsRes.json()) as {
        data: {
          companyName: string;
          timezone: string;
          dateFormat: "YYYY-MM-DD" | "DD/MM/YYYY" | "MM/DD/YYYY";
          notificationsEnabled: boolean;
        };
      }
    ).data;

    const updateSettingsRes = await app.request("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        companyName: `Acme Test ${SUFFIX}`,
        timezone: "Asia/Bangkok",
        dateFormat: "YYYY-MM-DD",
        notificationsEnabled: true,
      }),
    });
    expect(updateSettingsRes.status).toBe(200);
    const updatedSettings = (
      (await updateSettingsRes.json()) as { data: { companyName: string } }
    ).data;
    expect(updatedSettings.companyName).toBe(`Acme Test ${SUFFIX}`);

    // Restore original companyName so local dev stays clean
    await app.request("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        companyName: initialSettings.companyName,
        timezone: initialSettings.timezone,
        dateFormat: initialSettings.dateFormat,
        notificationsEnabled: initialSettings.notificationsEnabled,
      }),
    });

    // 2. Query Audit Logs for system_settings
    const auditRes = await app.request(
      "/api/audit-logs?resourceType=system_settings&pageSize=5",
      { headers: { Cookie: adminCookie } }
    );
    expect(auditRes.status).toBe(200);
    const auditBody = (await auditRes.json()) as {
      data: Array<{ action: string; resourceType: string }>;
      meta: { total: number };
    };
    expect(auditBody.meta.total).toBeGreaterThanOrEqual(1);
    expect(auditBody.data[0]?.action).toBe("system.settings_updated");

    // 3. Broadcast Notification -> list -> mark read -> mark all read
    const broadcastRes = await app.request("/api/notifications/broadcast", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        title: broadcastTitle,
        body: "Automated Phase 4 notification verification.",
        type: "announcement",
        link: "/profile",
      }),
    });
    expect(broadcastRes.status).toBe(201);
    const broadcastBody = (await broadcastRes.json()) as {
      data: { sentCount: number };
    };
    expect(broadcastBody.data.sentCount).toBeGreaterThanOrEqual(1);

    const notifListRes = await app.request("/api/notifications", {
      headers: { Cookie: adminCookie },
    });
    expect(notifListRes.status).toBe(200);
    const notifList = (
      (await notifListRes.json()) as {
        data: {
          unreadCount: number;
          items: Array<{ id: string; title: string; isRead: boolean }>;
        };
      }
    ).data;
    const targetNotif = notifList.items.find((n) => n.title === broadcastTitle);
    expect(targetNotif).toBeDefined();
    expect(targetNotif?.isRead).toBe(false);

    const markOneRes = await app.request(
      `/api/notifications/${targetNotif!.id}/read`,
      { method: "PATCH", headers: { Cookie: adminCookie } }
    );
    expect(markOneRes.status).toBe(200);

    const markAllRes = await app.request("/api/notifications/read-all", {
      method: "POST",
      headers: { Cookie: adminCookie },
    });
    expect(markAllRes.status).toBe(200);

    // 4. Dashboard summary for Admin includes recentAuditLogs
    const adminDashRes = await app.request("/api/dashboard/summary", {
      headers: { Cookie: adminCookie },
    });
    expect(adminDashRes.status).toBe(200);
    const adminDash = (
      (await adminDashRes.json()) as {
        data: {
          accounts: { active: number };
          recentAuditLogs: unknown[] | null;
        };
      }
    ).data;
    expect(adminDash.accounts.active).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(adminDash.recentAuditLogs)).toBe(true);

    // 5. STAFF user: dashboard omits recentAuditLogs, and /api/audit-logs + /api/settings return 403
    const staffUsername = `sys.staff.${SUFFIX}`;
    const staffPassword = "StaffPassword123!";
    const createStaffRes = await app.request("/api/admin/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        username: staffUsername,
        name: "System Core Staff",
        email: `${staffUsername}@company.local`,
        password: staffPassword,
        roleCodes: ["STAFF"],
      }),
    });
    expect(createStaffRes.status).toBe(201);
    const staffId = ((await createStaffRes.json()) as { data: { id: string } })
      .data.id;
    createdUserIds.push(staffId);

    const staffCookie = await signIn(staffUsername, staffPassword);

    const staffDashRes = await app.request("/api/dashboard/summary", {
      headers: { Cookie: staffCookie },
    });
    expect(staffDashRes.status).toBe(200);
    const staffDash = (
      (await staffDashRes.json()) as {
        data: { recentAuditLogs: unknown[] | null };
      }
    ).data;
    expect(staffDash.recentAuditLogs).toBeNull();

    const staffAuditRes = await app.request("/api/audit-logs", {
      headers: { Cookie: staffCookie },
    });
    expect(staffAuditRes.status).toBe(403);

    const staffSettingsRes = await app.request("/api/settings", {
      headers: { Cookie: staffCookie },
    });
    expect(staffSettingsRes.status).toBe(403);
  });
});
