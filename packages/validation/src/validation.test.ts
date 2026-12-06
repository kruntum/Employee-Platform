import { describe, expect, it } from "bun:test";
import {
  broadcastNotificationSchema,
  createAccountSchema,
  createDepartmentSchema,
  createMemberSchema,
  createRoleSchema,
  listAuditLogsQuerySchema,
  offboardMemberSchema,
  passwordSchema,
  updateSystemSettingsSchema,
  usernameSchema,
} from "./index";

describe("Validation Schemas — Unit Tests", () => {
  it("validates usernames and rejects invalid characters or short lengths", () => {
    expect(usernameSchema.safeParse("somchai.k").success).toBe(true);
    expect(usernameSchema.safeParse("user_01-dev").success).toBe(true);
    expect(usernameSchema.safeParse("ab").success).toBe(false);
    expect(usernameSchema.safeParse("bad user!").success).toBe(false);
  });

  it("enforces minimum password length", () => {
    expect(passwordSchema.safeParse("Str0ngPass!").success).toBe(true);
    expect(passwordSchema.safeParse("short").success).toBe(false);
  });

  it("validates account provisioning and defaults roleCodes to STAFF", () => {
    const parsed = createAccountSchema.parse({
      username: "new.user",
      name: "New User",
      email: "new.user@company.local",
      password: "Password123!",
    });
    expect(parsed.roleCodes).toEqual(["STAFF"]);
  });

  it("validates department code pattern and defaults isActive to true", () => {
    const parsed = createDepartmentSchema.parse({
      code: "ENG-01",
      name: "Engineering",
    });
    expect(parsed.isActive).toBe(true);
    expect(
      createDepartmentSchema.safeParse({ code: "BAD CODE!", name: "Test" })
        .success
    ).toBe(false);
  });

  it("validates member creation and offboarding date format (YYYY-MM-DD)", () => {
    const validUuid = "11111111-1111-4111-8111-111111111111";
    const member = createMemberSchema.safeParse({
      employeeCode: "EMP-001",
      firstName: "Somchai",
      lastName: "Jaidee",
      username: "somchai",
      email: "somchai@company.local",
      password: "Password123!",
      departmentId: validUuid,
      positionId: validUuid,
      hireDate: "2026-01-15",
    });
    expect(member.success).toBe(true);

    const badDate = offboardMemberSchema.safeParse({
      employmentStatus: "RESIGNED",
      resignedAt: "15/01/2026",
      disableLogin: true,
    });
    expect(badDate.success).toBe(false);
  });

  it("validates RBAC role codes and system settings", () => {
    expect(
      createRoleSchema.safeParse({ code: "HR_LEAD", name: "HR Lead" }).success
    ).toBe(true);
    expect(
      createRoleSchema.safeParse({ code: "hr-bad!", name: "Bad" }).success
    ).toBe(false);

    expect(
      updateSystemSettingsSchema.safeParse({
        companyName: "Acme Co., Ltd.",
        timezone: "Asia/Bangkok",
        dateFormat: "YYYY-MM-DD",
        notificationsEnabled: true,
      }).success
    ).toBe(true);

    expect(
      broadcastNotificationSchema.safeParse({
        title: "Notice",
        body: "System update at 22:00",
      }).success
    ).toBe(true);

    expect(
      listAuditLogsQuerySchema.safeParse({
        from: "2026-01-01",
        to: "2026-12-31",
      }).success
    ).toBe(true);
  });
});
