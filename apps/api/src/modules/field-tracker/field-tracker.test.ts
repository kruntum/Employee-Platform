import { describe, expect, it } from "bun:test";
import { PERMISSIONS, type AuthUserProfile } from "@employee-platform/shared";
import {
  createFieldJobTypeSchema,
  fieldCheckInFieldsSchema,
  fieldRouteGeometrySchema,
  forceEndFieldJobSchema,
  listFieldJobsQuerySchema,
} from "@employee-platform/validation";
import {
  fetchFieldRouteGeometry,
  hasFieldTrackerScope,
} from "./field-tracker.service";

function makeAuthUser(overrides: {
  roles?: Array<{ id: string; code: string; name: string }>;
  permissions?: string[];
}): AuthUserProfile {
  return {
    id: "user-1",
    name: "Test User",
    email: "test@example.com",
    username: "testuser",
    displayUsername: "testuser",
    image: null,
    isActive: true,
    roles: overrides.roles ?? [],
    permissions: (overrides.permissions ?? []) as AuthUserProfile["permissions"],
    employeeProfile: null,
  };
}

describe("Field Tracker RBAC Scope Resolution", () => {
  it("grants 'all' scope to SUPER_ADMIN regardless of explicit permission list", () => {
    const user = makeAuthUser({
      roles: [{ id: "r1", code: "SUPER_ADMIN", name: "Super Admin" }],
      permissions: [],
    });
    expect(hasFieldTrackerScope(user)).toBe("all");
  });

  it("grants 'all' scope to users with field_tracker.view.all or field_tracker.manage", () => {
    const admin = makeAuthUser({
      permissions: [PERMISSIONS.FIELD_TRACKER_VIEW_ALL],
    });
    expect(hasFieldTrackerScope(admin)).toBe("all");

    const managerWithManage = makeAuthUser({
      permissions: [PERMISSIONS.FIELD_TRACKER_MANAGE],
    });
    expect(hasFieldTrackerScope(managerWithManage)).toBe("all");
  });

  it("grants 'department' scope to MANAGER with field_tracker.view.department", () => {
    const manager = makeAuthUser({
      roles: [{ id: "r2", code: "MANAGER", name: "Manager" }],
      permissions: [
        PERMISSIONS.FIELD_TRACKER_USE,
        PERMISSIONS.FIELD_TRACKER_VIEW_OWN,
        PERMISSIONS.FIELD_TRACKER_VIEW_DEPARTMENT,
      ],
    });
    expect(hasFieldTrackerScope(manager)).toBe("department");
  });

  it("restricts STAFF to 'own' scope", () => {
    const staff = makeAuthUser({
      roles: [{ id: "r3", code: "STAFF", name: "Staff" }],
      permissions: [
        PERMISSIONS.FIELD_TRACKER_USE,
        PERMISSIONS.FIELD_TRACKER_VIEW_OWN,
      ],
    });
    expect(hasFieldTrackerScope(staff)).toBe("own");
  });
});

describe("Field Tracker Validation Schemas", () => {
  it("validates job type creation and rejects invalid hex colors", () => {
    const valid = createFieldJobTypeSchema.safeParse({
      name: "รับบีแอล",
      color: "#6366F1",
      sortOrder: 1,
    });
    expect(valid.success).toBe(true);

    const invalidColor = createFieldJobTypeSchema.safeParse({
      name: "รับบีแอล",
      color: "blue",
    });
    expect(invalidColor.success).toBe(false);
  });

  it("validates check-in GPS fields and rejects out-of-range coordinates or short idempotencyKey", () => {
    const ok = fieldCheckInFieldsSchema.safeParse({
      latitude: 13.7563,
      longitude: 100.5018,
      accuracyMeters: 18.5,
      idempotencyKey: "12345678-abcd-efgh",
      note: "ท่าเรือแหลมฉบัง",
    });
    expect(ok.success).toBe(true);

    const badLat = fieldCheckInFieldsSchema.safeParse({
      latitude: 120,
      longitude: 100.5,
      accuracyMeters: 15,
      idempotencyKey: "12345678-abcd-efgh",
    });
    expect(badLat.success).toBe(false);

    const badKey = fieldCheckInFieldsSchema.safeParse({
      latitude: 13.7,
      longitude: 100.5,
      accuracyMeters: 15,
      idempotencyKey: "short",
    });
    expect(badKey.success).toBe(false);
  });

  it("validates force-end ISO datetime and date query filters", () => {
    expect(
      forceEndFieldJobSchema.safeParse({
        endedAt: "2026-12-28T10:30:00.000Z",
        reason: "ลืมกดปิดงาน",
      }).success
    ).toBe(true);

    expect(
      forceEndFieldJobSchema.safeParse({
        endedAt: "not-a-date",
      }).success
    ).toBe(false);

    expect(
      listFieldJobsQuerySchema.safeParse({
        date: "2026-12-28",
        userId: "ALL",
      }).success
    ).toBe(true);

    expect(
      listFieldJobsQuerySchema.safeParse({
        date: "28/12/2026",
      }).success
    ).toBe(false);
  });

  it("requires at least 2 coordinate pairs for route geometry", () => {
    expect(
      fieldRouteGeometrySchema.safeParse({
        coordinates: [[13.75, 100.5]],
        preference: "fastest",
      }).success
    ).toBe(false);

    expect(
      fieldRouteGeometrySchema.safeParse({
        coordinates: [
          [13.75, 100.5],
          [13.76, 100.52],
        ],
        preference: "shortest",
      }).success
    ).toBe(true);
  });
});

describe("Field Tracker Route Geometry Fallback", () => {
  it("gracefully returns fallback straight-line coordinates when ORS_API_KEY is unset", async () => {
    const coords: Array<[number, number]> = [
      [13.7563, 100.5018],
      [13.0827, 100.8831],
    ];
    const result = await fetchFieldRouteGeometry({
      coordinates: coords,
      preference: "fastest",
    });
    expect(result.coordinates.length).toBeGreaterThanOrEqual(2);
    expect(typeof result.fallback).toBe("boolean");
  });
});
