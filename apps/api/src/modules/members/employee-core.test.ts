import { afterAll, describe, expect, it } from "bun:test";
import { eq, inArray } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { app } from "../../app";
import { db } from "../../lib/db";

const ADMIN_USERNAME = process.env.INITIAL_ADMIN_USERNAME ?? "admin";
const ADMIN_PASSWORD = process.env.INITIAL_ADMIN_PASSWORD ?? "Admin@123456";
const SUFFIX = String(Date.now()).slice(-6);

const createdMemberIds: string[] = [];
const createdUserIds: string[] = [];
const createdDeptIds: string[] = [];
const createdPosIds: string[] = [];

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
  if (createdMemberIds.length > 0) {
    await db
      .delete(schema.auditLogs)
      .where(inArray(schema.auditLogs.resourceId, createdMemberIds));
    await db
      .delete(schema.employeeProfiles)
      .where(inArray(schema.employeeProfiles.id, createdMemberIds));
  }
  if (createdUserIds.length > 0) {
    await db
      .delete(schema.user)
      .where(inArray(schema.user.id, createdUserIds));
  }
  if (createdDeptIds.length > 0) {
    await db
      .delete(schema.auditLogs)
      .where(inArray(schema.auditLogs.resourceId, createdDeptIds));
    await db
      .delete(schema.departments)
      .where(inArray(schema.departments.id, createdDeptIds));
  }
  if (createdPosIds.length > 0) {
    await db
      .delete(schema.auditLogs)
      .where(inArray(schema.auditLogs.resourceId, createdPosIds));
    await db
      .delete(schema.positions)
      .where(inArray(schema.positions.id, createdPosIds));
  }
});

describe("Phase 2 — Employee Core (Departments, Positions, Employees)", () => {
  it("supports full CRUD, RBAC enforcement, delete guards, /api/me profile sync, and offboarding without data loss", async () => {
    const adminCookie = await signIn(ADMIN_USERNAME, ADMIN_PASSWORD);

    // 1. Create Department & verify duplicate conflict
    const deptRes = await app.request("/api/departments", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        code: `ENG_${SUFFIX}`,
        name: `Engineering ${SUFFIX}`,
        description: "Software engineering team",
      }),
    });
    expect(deptRes.status).toBe(201);
    const dept = ((await deptRes.json()) as { data: { id: string; code: string } })
      .data;
    createdDeptIds.push(dept.id);

    const dupDeptRes = await app.request("/api/departments", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        code: `ENG_${SUFFIX}`,
        name: `Engineering Other ${SUFFIX}`,
      }),
    });
    expect(dupDeptRes.status).toBe(409);

    // 2. Create Position
    const posRes = await app.request("/api/positions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        code: `SWE_${SUFFIX}`,
        name: `Software Engineer ${SUFFIX}`,
      }),
    });
    expect(posRes.status).toBe(201);
    const pos = ((await posRes.json()) as { data: { id: string; code: string } })
      .data;
    createdPosIds.push(pos.id);

    // 3. Create Employee (atomic: user + account + user_roles + employee_profiles)
    const empUsername = `emp.${SUFFIX}`;
    const empPassword = "EmployeePass123!";
    const empRes = await app.request("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        employeeCode: `EMP-${SUFFIX}`,
        firstName: "Nattapong",
        lastName: "Dev",
        nickname: "Nat",
        username: empUsername,
        email: `${empUsername}@company.local`,
        phone: "089-111-2222",
        password: empPassword,
        departmentId: dept.id,
        positionId: pos.id,
        employmentStatus: "ACTIVE",
        hireDate: "2026-01-15",
        roleCodes: ["STAFF"],
      }),
    });
    expect(empRes.status).toBe(201);
    const emp = (
      (await empRes.json()) as {
        data: {
          id: string;
          userId: string;
          employeeCode: string;
          department: { id: string };
          position: { id: string };
        };
      }
    ).data;
    createdMemberIds.push(emp.id);
    createdUserIds.push(emp.userId);
    expect(emp.employeeCode).toBe(`EMP-${SUFFIX}`);
    expect(emp.department.id).toBe(dept.id);
    expect(emp.position.id).toBe(pos.id);

    // 4. Delete guard: cannot delete department or position with assigned employee
    const delDeptRes = await app.request(`/api/departments/${dept.id}`, {
      method: "DELETE",
      headers: { Cookie: adminCookie },
    });
    expect(delDeptRes.status).toBe(409);

    const delPosRes = await app.request(`/api/positions/${pos.id}`, {
      method: "DELETE",
      headers: { Cookie: adminCookie },
    });
    expect(delPosRes.status).toBe(409);

    // 5. Filter members by departmentId & employmentStatus
    const listRes = await app.request(
      `/api/members?departmentId=${dept.id}&employmentStatus=ACTIVE`,
      { headers: { Cookie: adminCookie } }
    );
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as {
      data: Array<{ id: string }>;
      meta: { total: number };
    };
    expect(listBody.meta.total).toBe(1);
    expect(listBody.data[0]?.id).toBe(emp.id);

    // 6. New employee signs in -> /api/me includes linked employeeProfile; STAFF blocked from creating departments
    const empCookie = await signIn(empUsername, empPassword);
    const empMeRes = await app.request("/api/me", {
      headers: { Cookie: empCookie },
    });
    expect(empMeRes.status).toBe(200);
    const empMe = (
      (await empMeRes.json()) as {
        data: {
          user: {
            employeeProfile: {
              employeeCode: string;
              department: { id: string };
            } | null;
          };
        };
      }
    ).data;
    expect(empMe.user.employeeProfile?.employeeCode).toBe(`EMP-${SUFFIX}`);
    expect(empMe.user.employeeProfile?.department.id).toBe(dept.id);

    const staffCreateDept = await app.request("/api/departments", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: empCookie },
      body: JSON.stringify({ code: "HACK", name: "Unauthorized Dept" }),
    });
    expect(staffCreateDept.status).toBe(403);

    // 7. Update employee profile & verify sync to user.name
    const updateRes = await app.request(`/api/members/${emp.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        firstName: "Nattapong",
        lastName: "Senior",
        phone: "089-999-8888",
      }),
    });
    expect(updateRes.status).toBe(200);

    const [updatedUserRow] = await db
      .select({ name: schema.user.name })
      .from(schema.user)
      .where(eq(schema.user.id, emp.userId))
      .limit(1);
    expect(updatedUserRow?.name).toBe("Nattapong Senior");

    // 8. Offboard employee -> history preserved, login disabled, session revoked
    const offboardRes = await app.request(`/api/members/${emp.id}/offboard`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        employmentStatus: "RESIGNED",
        resignedAt: "2026-12-01",
        disableLogin: true,
        reason: "Personal relocation",
      }),
    });
    expect(offboardRes.status).toBe(200);
    const offboarded = (
      (await offboardRes.json()) as {
        data: {
          employmentStatus: string;
          resignedAt: string;
          isActive: boolean;
        };
      }
    ).data;
    expect(offboarded.employmentStatus).toBe("RESIGNED");
    expect(offboarded.resignedAt).toBe("2026-12-01");
    expect(offboarded.isActive).toBe(false);

    // History still readable by Admin
    const getAfterOffboard = await app.request(`/api/members/${emp.id}`, {
      headers: { Cookie: adminCookie },
    });
    expect(getAfterOffboard.status).toBe(200);

    // Employee's old session is immediately invalid
    const empMeAfterOffboard = await app.request("/api/me", {
      headers: { Cookie: empCookie },
    });
    expect([401, 403]).toContain(empMeAfterOffboard.status);

    // Employee cannot sign in again
    const reloginRes = await app.request("/api/auth/sign-in/username", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:5173",
      },
      body: JSON.stringify({ username: empUsername, password: empPassword }),
    });
    expect(reloginRes.status).toBe(403);
  });
});
