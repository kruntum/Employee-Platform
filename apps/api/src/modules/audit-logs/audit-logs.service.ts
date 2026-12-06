import type { AuditLogItem, PaginationMeta } from "@employee-platform/shared";
import type { ListAuditLogsQuery } from "@employee-platform/validation";
import { and, count, desc, eq, gte, ilike, lte, or } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { db } from "../../lib/db";

export async function listAuditLogs(
  query: ListAuditLogsQuery
): Promise<{ items: AuditLogItem[]; meta: PaginationMeta }> {
  const offset = (query.page - 1) * query.pageSize;
  const conditions = [];

  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(
      or(
        ilike(schema.auditLogs.action, pattern),
        ilike(schema.auditLogs.summary, pattern),
        ilike(schema.auditLogs.resourceType, pattern),
        ilike(schema.user.username, pattern),
        ilike(schema.user.name, pattern)
      )
    );
  }
  if (query.action) {
    conditions.push(eq(schema.auditLogs.action, query.action));
  }
  if (query.resourceType) {
    conditions.push(eq(schema.auditLogs.resourceType, query.resourceType));
  }
  if (query.actorUserId) {
    conditions.push(eq(schema.auditLogs.actorUserId, query.actorUserId));
  }
  if (query.from) {
    conditions.push(
      gte(schema.auditLogs.createdAt, new Date(`${query.from}T00:00:00.000Z`))
    );
  }
  if (query.to) {
    conditions.push(
      lte(schema.auditLogs.createdAt, new Date(`${query.to}T23:59:59.999Z`))
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ total: count() })
    .from(schema.auditLogs)
    .leftJoin(schema.user, eq(schema.auditLogs.actorUserId, schema.user.id))
    .where(whereClause);

  const total = Number(countRow?.total ?? 0);

  const rows = await db
    .select({
      log: schema.auditLogs,
      actor: {
        id: schema.user.id,
        username: schema.user.username,
        name: schema.user.name,
      },
    })
    .from(schema.auditLogs)
    .leftJoin(schema.user, eq(schema.auditLogs.actorUserId, schema.user.id))
    .where(whereClause)
    .orderBy(desc(schema.auditLogs.createdAt))
    .limit(query.pageSize)
    .offset(offset);

  return {
    items: rows.map((row) => ({
      id: row.log.id,
      actor: row.actor?.id ? row.actor : null,
      action: row.log.action,
      resourceType: row.log.resourceType,
      resourceId: row.log.resourceId,
      summary: row.log.summary,
      metadata: row.log.metadata ?? null,
      ipAddress: row.log.ipAddress,
      userAgent: row.log.userAgent,
      createdAt: row.log.createdAt.toISOString(),
    })),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}
