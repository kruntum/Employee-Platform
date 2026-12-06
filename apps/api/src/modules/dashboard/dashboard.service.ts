import type {
  AuthUserProfile,
  DashboardSummaryData,
} from "@employee-platform/shared";
import { PERMISSIONS } from "@employee-platform/shared";
import { and, asc, count, eq, gt } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { db } from "../../lib/db";
import { listAuditLogs } from "../audit-logs/audit-logs.service";
import { getSystemSettings } from "../settings/settings.service";

export async function getDashboardSummary(
  authUser: AuthUserProfile
): Promise<DashboardSummaryData> {
  const settings = await getSystemSettings();

  // Employee counts by employment status
  const empByStatus = await db
    .select({
      status: schema.employeeProfiles.employmentStatus,
      cnt: count(),
    })
    .from(schema.employeeProfiles)
    .groupBy(schema.employeeProfiles.employmentStatus);

  let empTotal = 0;
  let empActive = 0;
  let empProbation = 0;
  let empOnLeave = 0;
  let empOffboarded = 0;

  for (const row of empByStatus) {
    const n = Number(row.cnt);
    empTotal += n;
    if (row.status === "ACTIVE") empActive += n;
    else if (row.status === "PROBATION") empProbation += n;
    else if (row.status === "ON_LEAVE") empOnLeave += n;
    else if (row.status === "RESIGNED" || row.status === "TERMINATED")
      empOffboarded += n;
  }

  // Departments & breakdown
  const deptRows = await db
    .select()
    .from(schema.departments)
    .orderBy(asc(schema.departments.name));

  const empByDept = await db
    .select({
      departmentId: schema.employeeProfiles.departmentId,
      cnt: count(),
    })
    .from(schema.employeeProfiles)
    .groupBy(schema.employeeProfiles.departmentId);
  const deptCountMap = new Map(
    empByDept.map((r) => [r.departmentId, Number(r.cnt)])
  );

  // Positions
  const posRows = await db
    .select({ isActive: schema.positions.isActive })
    .from(schema.positions);

  // Accounts & active sessions
  const userRows = await db
    .select({ isActive: schema.user.isActive })
    .from(schema.user);
  const [activeSessionsRow] = await db
    .select({ cnt: count() })
    .from(schema.session)
    .where(gt(schema.session.expiresAt, new Date()));

  // Roles count
  const [rolesCountRow] = await db
    .select({ cnt: count() })
    .from(schema.roles);

  // Current user's unread notifications
  const [unreadRow] = await db
    .select({ cnt: count() })
    .from(schema.notifications)
    .where(
      and(
        eq(schema.notifications.recipientUserId, authUser.id),
        eq(schema.notifications.isRead, false)
      )
    );

  // Recent audit logs only if user has audit_log.view (or SUPER_ADMIN)
  const canViewAudit =
    authUser.roles.some((r) => r.code === "SUPER_ADMIN") ||
    authUser.permissions.includes(PERMISSIONS.AUDIT_LOG_VIEW);

  const recentAuditLogs = canViewAudit
    ? (
        await listAuditLogs({
          page: 1,
          pageSize: 8,
          sortOrder: "desc",
        })
      ).items
    : null;

  return {
    companyName: settings.companyName,
    employees: {
      total: empTotal,
      active: empActive,
      probation: empProbation,
      onLeave: empOnLeave,
      offboarded: empOffboarded,
    },
    departments: {
      total: deptRows.length,
      active: deptRows.filter((d) => d.isActive).length,
      breakdown: deptRows.map((d) => ({
        id: d.id,
        code: d.code,
        name: d.name,
        employeeCount: deptCountMap.get(d.id) ?? 0,
      })),
    },
    positions: {
      total: posRows.length,
      active: posRows.filter((p) => p.isActive).length,
    },
    accounts: {
      total: userRows.length,
      active: userRows.filter((u) => u.isActive).length,
      activeSessions: Number(activeSessionsRow?.cnt ?? 0),
    },
    roles: {
      total: Number(rolesCountRow?.cnt ?? 0),
    },
    unreadNotifications: Number(unreadRow?.cnt ?? 0),
    recentAuditLogs,
  };
}
