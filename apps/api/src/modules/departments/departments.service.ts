import type { DepartmentItem, PaginationMeta } from "@employee-platform/shared";
import { ERROR_CODES } from "@employee-platform/shared";
import type {
  CreateDepartmentInput,
  ListDepartmentsQuery,
  UpdateDepartmentInput,
} from "@employee-platform/validation";
import { and, asc, count, desc, eq, ilike, ne, or } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { db } from "../../lib/db";
import { AppError } from "../../shared/app-error";
import type { RequestMeta } from "../../shared/request-meta";

export async function listDepartments(
  query: ListDepartmentsQuery
): Promise<{ items: DepartmentItem[]; meta: PaginationMeta }> {
  const offset = (query.page - 1) * query.pageSize;
  const conditions = [];

  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(
      or(
        ilike(schema.departments.code, pattern),
        ilike(schema.departments.name, pattern)
      )
    );
  }
  if (query.isActive !== undefined) {
    conditions.push(eq(schema.departments.isActive, query.isActive));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ total: count() })
    .from(schema.departments)
    .where(whereClause);
  const total = Number(countRow?.total ?? 0);

  const orderCol =
    query.sortBy === "code"
      ? schema.departments.code
      : query.sortBy === "name"
        ? schema.departments.name
        : schema.departments.createdAt;
  const orderExpr = query.sortOrder === "asc" ? asc(orderCol) : desc(orderCol);

  const rows = await db
    .select()
    .from(schema.departments)
    .where(whereClause)
    .orderBy(orderExpr)
    .limit(query.pageSize)
    .offset(offset);

  const empCounts = await db
    .select({
      departmentId: schema.employeeProfiles.departmentId,
      cnt: count(),
    })
    .from(schema.employeeProfiles)
    .groupBy(schema.employeeProfiles.departmentId);

  const countMap = new Map(empCounts.map((r) => [r.departmentId, Number(r.cnt)]));

  return {
    items: rows.map((d) => ({
      id: d.id,
      code: d.code,
      name: d.name,
      description: d.description,
      isActive: d.isActive,
      employeeCount: countMap.get(d.id) ?? 0,
      createdAt: d.createdAt.toISOString(),
      updatedAt: d.updatedAt.toISOString(),
    })),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function getDepartmentById(id: string): Promise<DepartmentItem> {
  const [dept] = await db
    .select()
    .from(schema.departments)
    .where(eq(schema.departments.id, id))
    .limit(1);

  if (!dept) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Department not found",
    });
  }

  const [empCountRow] = await db
    .select({ cnt: count() })
    .from(schema.employeeProfiles)
    .where(eq(schema.employeeProfiles.departmentId, id));

  return {
    id: dept.id,
    code: dept.code,
    name: dept.name,
    description: dept.description,
    isActive: dept.isActive,
    employeeCount: Number(empCountRow?.cnt ?? 0),
    createdAt: dept.createdAt.toISOString(),
    updatedAt: dept.updatedAt.toISOString(),
  };
}

export async function createDepartment(
  input: CreateDepartmentInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<DepartmentItem> {
  const code = input.code.toUpperCase();

  const [dup] = await db
    .select({ code: schema.departments.code, name: schema.departments.name })
    .from(schema.departments)
    .where(
      or(eq(schema.departments.code, code), eq(schema.departments.name, input.name))
    )
    .limit(1);

  if (dup) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message:
        dup.code === code
          ? "Department code already exists"
          : "Department name already exists",
    });
  }

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(schema.departments)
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
        message: "Failed to create department",
      });
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "department.created",
      resourceType: "department",
      resourceId: row.id,
      summary: `Created department '${row.code} — ${row.name}'`,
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

export async function updateDepartment(
  id: string,
  input: UpdateDepartmentInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<DepartmentItem> {
  const [existing] = await db
    .select()
    .from(schema.departments)
    .where(eq(schema.departments.id, id))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Department not found",
    });
  }

  const nextCode = input.code ? input.code.toUpperCase() : undefined;

  if (nextCode || input.name) {
    const dupConditions = [];
    if (nextCode) dupConditions.push(eq(schema.departments.code, nextCode));
    if (input.name) dupConditions.push(eq(schema.departments.name, input.name));

    const [dup] = await db
      .select({ id: schema.departments.id, code: schema.departments.code })
      .from(schema.departments)
      .where(and(ne(schema.departments.id, id), or(...dupConditions)))
      .limit(1);

    if (dup) {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message:
          dup.code === nextCode
            ? "Department code already exists"
            : "Department name already exists",
      });
    }
  }

  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(schema.departments)
      .set({
        ...(nextCode !== undefined ? { code: nextCode } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      })
      .where(eq(schema.departments.id, id))
      .returning();

    if (!row) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "Department not found",
      });
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "department.updated",
      resourceType: "department",
      resourceId: row.id,
      summary: `Updated department '${row.code} — ${row.name}'`,
      metadata: { updatedFields: Object.keys(input) },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });

    return row;
  });

  const [empCountRow] = await db
    .select({ cnt: count() })
    .from(schema.employeeProfiles)
    .where(eq(schema.employeeProfiles.departmentId, id));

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

export async function deleteDepartment(
  id: string,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<void> {
  const [existing] = await db
    .select()
    .from(schema.departments)
    .where(eq(schema.departments.id, id))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Department not found",
    });
  }

  const [empCountRow] = await db
    .select({ cnt: count() })
    .from(schema.employeeProfiles)
    .where(eq(schema.employeeProfiles.departmentId, id));

  if (Number(empCountRow?.cnt ?? 0) > 0) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message:
        "Cannot delete department with assigned employees. Archive it (set inactive) or reassign employees first.",
    });
  }

  await db.transaction(async (tx) => {
    await tx.delete(schema.departments).where(eq(schema.departments.id, id));

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "department.deleted",
      resourceType: "department",
      resourceId: id,
      summary: `Deleted department '${existing.code} — ${existing.name}'`,
      metadata: { code: existing.code, name: existing.name },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  });
}
