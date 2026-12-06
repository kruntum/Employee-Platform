import type { PaginationMeta, PositionItem } from "@employee-platform/shared";
import { ERROR_CODES } from "@employee-platform/shared";
import type {
  CreatePositionInput,
  ListPositionsQuery,
  UpdatePositionInput,
} from "@employee-platform/validation";
import { and, asc, count, desc, eq, ilike, ne, or } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { db } from "../../lib/db";
import { AppError } from "../../shared/app-error";
import type { RequestMeta } from "../../shared/request-meta";

export async function listPositions(
  query: ListPositionsQuery
): Promise<{ items: PositionItem[]; meta: PaginationMeta }> {
  const offset = (query.page - 1) * query.pageSize;
  const conditions = [];

  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(
      or(
        ilike(schema.positions.code, pattern),
        ilike(schema.positions.name, pattern)
      )
    );
  }
  if (query.isActive !== undefined) {
    conditions.push(eq(schema.positions.isActive, query.isActive));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ total: count() })
    .from(schema.positions)
    .where(whereClause);
  const total = Number(countRow?.total ?? 0);

  const orderCol =
    query.sortBy === "code"
      ? schema.positions.code
      : query.sortBy === "name"
        ? schema.positions.name
        : schema.positions.createdAt;
  const orderExpr = query.sortOrder === "asc" ? asc(orderCol) : desc(orderCol);

  const rows = await db
    .select()
    .from(schema.positions)
    .where(whereClause)
    .orderBy(orderExpr)
    .limit(query.pageSize)
    .offset(offset);

  const empCounts = await db
    .select({
      positionId: schema.employeeProfiles.positionId,
      cnt: count(),
    })
    .from(schema.employeeProfiles)
    .groupBy(schema.employeeProfiles.positionId);

  const countMap = new Map(empCounts.map((r) => [r.positionId, Number(r.cnt)]));

  return {
    items: rows.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      description: p.description,
      isActive: p.isActive,
      employeeCount: countMap.get(p.id) ?? 0,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    })),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function getPositionById(id: string): Promise<PositionItem> {
  const [pos] = await db
    .select()
    .from(schema.positions)
    .where(eq(schema.positions.id, id))
    .limit(1);

  if (!pos) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Position not found",
    });
  }

  const [empCountRow] = await db
    .select({ cnt: count() })
    .from(schema.employeeProfiles)
    .where(eq(schema.employeeProfiles.positionId, id));

  return {
    id: pos.id,
    code: pos.code,
    name: pos.name,
    description: pos.description,
    isActive: pos.isActive,
    employeeCount: Number(empCountRow?.cnt ?? 0),
    createdAt: pos.createdAt.toISOString(),
    updatedAt: pos.updatedAt.toISOString(),
  };
}

export async function createPosition(
  input: CreatePositionInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<PositionItem> {
  const code = input.code.toUpperCase();

  const [dup] = await db
    .select({ code: schema.positions.code, name: schema.positions.name })
    .from(schema.positions)
    .where(
      or(eq(schema.positions.code, code), eq(schema.positions.name, input.name))
    )
    .limit(1);

  if (dup) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message:
        dup.code === code
          ? "Position code already exists"
          : "Position name already exists",
    });
  }

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(schema.positions)
      .values({
        code,
        name: input.name,
        description: input.description ?? null,
        isActive: input.isActive ?? true,
      })
      .returning();

    if (!row) {
      throw new AppError({
        statusCode: 500,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: "Failed to create position",
      });
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "position.created",
      resourceType: "position",
      resourceId: row.id,
      summary: `Created position '${row.code} — ${row.name}'`,
      metadata: { code: row.code, name: row.name },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });

    return row;
  });

  return {
    id: created.id,
    code: created.code,
    name: created.name,
    description: created.description,
    isActive: created.isActive,
    employeeCount: 0,
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
  };
}

export async function updatePosition(
  id: string,
  input: UpdatePositionInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<PositionItem> {
  const [existing] = await db
    .select()
    .from(schema.positions)
    .where(eq(schema.positions.id, id))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Position not found",
    });
  }

  const nextCode = input.code ? input.code.toUpperCase() : undefined;

  if (nextCode || input.name) {
    const dupConditions = [];
    if (nextCode) dupConditions.push(eq(schema.positions.code, nextCode));
    if (input.name) dupConditions.push(eq(schema.positions.name, input.name));

    const [dup] = await db
      .select({ id: schema.positions.id, code: schema.positions.code })
      .from(schema.positions)
      .where(and(ne(schema.positions.id, id), or(...dupConditions)))
      .limit(1);

    if (dup) {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message:
          dup.code === nextCode
            ? "Position code already exists"
            : "Position name already exists",
      });
    }
  }

  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(schema.positions)
      .set({
        ...(nextCode !== undefined ? { code: nextCode } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      })
      .where(eq(schema.positions.id, id))
      .returning();

    if (!row) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "Position not found",
      });
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "position.updated",
      resourceType: "position",
      resourceId: row.id,
      summary: `Updated position '${row.code} — ${row.name}'`,
      metadata: { updatedFields: Object.keys(input) },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });

    return row;
  });

  const [empCountRow] = await db
    .select({ cnt: count() })
    .from(schema.employeeProfiles)
    .where(eq(schema.employeeProfiles.positionId, id));

  return {
    id: updated.id,
    code: updated.code,
    name: updated.name,
    description: updated.description,
    isActive: updated.isActive,
    employeeCount: Number(empCountRow?.cnt ?? 0),
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}

export async function deletePosition(
  id: string,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<void> {
  const [existing] = await db
    .select()
    .from(schema.positions)
    .where(eq(schema.positions.id, id))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Position not found",
    });
  }

  const [empCountRow] = await db
    .select({ cnt: count() })
    .from(schema.employeeProfiles)
    .where(eq(schema.employeeProfiles.positionId, id));

  if (Number(empCountRow?.cnt ?? 0) > 0) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message:
        "Cannot delete position with assigned employees. Archive it (set inactive) or reassign employees first.",
    });
  }

  await db.transaction(async (tx) => {
    await tx.delete(schema.positions).where(eq(schema.positions.id, id));

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "position.deleted",
      resourceType: "position",
      resourceId: id,
      summary: `Deleted position '${existing.code} — ${existing.name}'`,
      metadata: { code: existing.code, name: existing.name },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  });
}
