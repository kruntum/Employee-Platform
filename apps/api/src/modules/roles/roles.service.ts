import type {
  AuthUserProfile,
  DataScope,
  PermissionKey,
  RoleItem,
  RolePermissionAssignment,
  UserAccessDetail,
} from "@employee-platform/shared";
import { ALL_PERMISSION_KEYS, ERROR_CODES } from "@employee-platform/shared";
import type {
  CreateRoleInput,
  SetRolePermissionsInput,
  SetUserPermissionsInput,
  SetUserRolesInput,
  UpdateRoleInput,
} from "@employee-platform/validation";
import { and, asc, count, eq, inArray } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { db } from "../../lib/db";
import { AppError } from "../../shared/app-error";
import {
  assertCanAssignRoleCodes,
  assertCanModifyTargetUser,
} from "../../shared/rbac-guards";
import type { RequestMeta } from "../../shared/request-meta";
import { getUserWithAccess } from "../auth/auth.service";

const VALID_PERMISSION_SET = new Set<string>(ALL_PERMISSION_KEYS);

async function resolvePermissionsByKeys(
  keys: string[]
): Promise<Map<string, { id: string; key: string }>> {
  const uniqueKeys = Array.from(new Set(keys));
  if (uniqueKeys.length === 0) return new Map();

  for (const key of uniqueKeys) {
    if (!VALID_PERMISSION_SET.has(key)) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `Permission '${key}' is not in the system permission registry`,
      });
    }
  }

  const rows = await db
    .select({ id: schema.permissions.id, key: schema.permissions.key })
    .from(schema.permissions)
    .where(inArray(schema.permissions.key, uniqueKeys));

  if (rows.length !== uniqueKeys.length) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "One or more permissions are missing in the database registry",
    });
  }

  return new Map(rows.map((r) => [r.key, r]));
}

export async function listRoles(): Promise<RoleItem[]> {
  const roles = await db
    .select()
    .from(schema.roles)
    .orderBy(asc(schema.roles.createdAt));

  const userCounts = await db
    .select({ roleId: schema.userRoles.roleId, cnt: count() })
    .from(schema.userRoles)
    .groupBy(schema.userRoles.roleId);
  const userCountMap = new Map(userCounts.map((r) => [r.roleId, Number(r.cnt)]));

  const rpRows = await db
    .select({
      roleId: schema.rolePermissions.roleId,
      scope: schema.rolePermissions.scope,
      permissionId: schema.permissions.id,
      key: schema.permissions.key,
      module: schema.permissions.module,
      name: schema.permissions.name,
    })
    .from(schema.rolePermissions)
    .innerJoin(
      schema.permissions,
      eq(schema.rolePermissions.permissionId, schema.permissions.id)
    )
    .orderBy(asc(schema.permissions.module), asc(schema.permissions.key));

  const permsByRole = new Map<string, RolePermissionAssignment[]>();
  for (const row of rpRows) {
    const list = permsByRole.get(row.roleId) ?? [];
    list.push({
      permissionId: row.permissionId,
      key: row.key as PermissionKey,
      module: row.module,
      name: row.name,
      scope: row.scope,
    });
    permsByRole.set(row.roleId, list);
  }

  return roles.map((role) => {
    const assigned = permsByRole.get(role.id) ?? [];
    return {
      id: role.id,
      code: role.code,
      name: role.name,
      description: role.description,
      isSystem: role.isSystem,
      userCount: userCountMap.get(role.id) ?? 0,
      permissionCount: assigned.length,
      permissions: assigned,
      createdAt: role.createdAt.toISOString(),
      updatedAt: role.updatedAt.toISOString(),
    };
  });
}

export async function getRoleById(id: string): Promise<RoleItem> {
  const [role] = await db
    .select()
    .from(schema.roles)
    .where(eq(schema.roles.id, id))
    .limit(1);

  if (!role) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Role not found",
    });
  }

  const [userCountRow] = await db
    .select({ cnt: count() })
    .from(schema.userRoles)
    .where(eq(schema.userRoles.roleId, id));

  const rpRows = await db
    .select({
      scope: schema.rolePermissions.scope,
      permissionId: schema.permissions.id,
      key: schema.permissions.key,
      module: schema.permissions.module,
      name: schema.permissions.name,
    })
    .from(schema.rolePermissions)
    .innerJoin(
      schema.permissions,
      eq(schema.rolePermissions.permissionId, schema.permissions.id)
    )
    .where(eq(schema.rolePermissions.roleId, id))
    .orderBy(asc(schema.permissions.module), asc(schema.permissions.key));

  return {
    id: role.id,
    code: role.code,
    name: role.name,
    description: role.description,
    isSystem: role.isSystem,
    userCount: Number(userCountRow?.cnt ?? 0),
    permissionCount: rpRows.length,
    permissions: rpRows.map((r) => ({
      permissionId: r.permissionId,
      key: r.key as PermissionKey,
      module: r.module,
      name: r.name,
      scope: r.scope,
    })),
    createdAt: role.createdAt.toISOString(),
    updatedAt: role.updatedAt.toISOString(),
  };
}

export async function createRole(
  input: CreateRoleInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<RoleItem> {
  const code = input.code.toUpperCase();

  const [dup] = await db
    .select({ id: schema.roles.id })
    .from(schema.roles)
    .where(eq(schema.roles.code, code))
    .limit(1);

  if (dup) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message: "Role code already exists",
    });
  }

  const permMap = await resolvePermissionsByKeys(
    input.permissions.map((p) => p.permissionKey)
  );

  const createdId = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(schema.roles)
      .values({
        code,
        name: input.name,
        description: input.description ?? null,
        isSystem: false,
      })
      .returning({ id: schema.roles.id });

    if (!inserted) {
      throw new AppError({
        statusCode: 500,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: "Failed to create role",
      });
    }

    const deduped = new Map<string, DataScope>();
    for (const p of input.permissions) {
      deduped.set(p.permissionKey, p.scope);
    }

    for (const [key, scope] of deduped.entries()) {
      const permRow = permMap.get(key);
      if (!permRow) continue;
      await tx.insert(schema.rolePermissions).values({
        roleId: inserted.id,
        permissionId: permRow.id,
        scope,
      });
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "role.created",
      resourceType: "role",
      resourceId: inserted.id,
      summary: `Created role '${code}' (${input.name}) with ${deduped.size} permission(s)`,
      metadata: {
        code,
        name: input.name,
        permissionKeys: Array.from(deduped.keys()),
      },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });

    return inserted.id;
  });

  return getRoleById(createdId);
}

export async function updateRole(
  id: string,
  input: UpdateRoleInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<RoleItem> {
  const [existing] = await db
    .select()
    .from(schema.roles)
    .where(eq(schema.roles.id, id))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Role not found",
    });
  }

  await db.transaction(async (tx) => {
    await tx
      .update(schema.roles)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
      })
      .where(eq(schema.roles.id, id));

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "role.updated",
      resourceType: "role",
      resourceId: id,
      summary: `Updated role '${existing.code}'`,
      metadata: { updatedFields: Object.keys(input) },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  });

  return getRoleById(id);
}

export async function deleteRole(
  id: string,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<void> {
  const [existing] = await db
    .select()
    .from(schema.roles)
    .where(eq(schema.roles.id, id))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Role not found",
    });
  }

  if (existing.isSystem) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message: "System roles cannot be deleted",
    });
  }

  const [assignedCount] = await db
    .select({ cnt: count() })
    .from(schema.userRoles)
    .where(eq(schema.userRoles.roleId, id));

  if (Number(assignedCount?.cnt ?? 0) > 0) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message: "Cannot delete role while users are assigned to it",
    });
  }

  await db.transaction(async (tx) => {
    await tx.delete(schema.roles).where(eq(schema.roles.id, id));

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "role.deleted",
      resourceType: "role",
      resourceId: id,
      summary: `Deleted custom role '${existing.code}'`,
      metadata: { code: existing.code, name: existing.name },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  });
}

export async function setRolePermissions(
  roleId: string,
  input: SetRolePermissionsInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<RoleItem> {
  const [role] = await db
    .select()
    .from(schema.roles)
    .where(eq(schema.roles.id, roleId))
    .limit(1);

  if (!role) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Role not found",
    });
  }

  if (role.code === "SUPER_ADMIN") {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message:
        "SUPER_ADMIN always retains full permissions and cannot be modified",
    });
  }

  const permMap = await resolvePermissionsByKeys(
    input.permissions.map((p) => p.permissionKey)
  );

  const deduped = new Map<string, DataScope>();
  for (const item of input.permissions) {
    deduped.set(item.permissionKey, item.scope);
  }

  await db.transaction(async (tx) => {
    await tx
      .delete(schema.rolePermissions)
      .where(eq(schema.rolePermissions.roleId, roleId));

    for (const [key, scope] of deduped.entries()) {
      const permRow = permMap.get(key);
      if (!permRow) continue;
      await tx.insert(schema.rolePermissions).values({
        roleId,
        permissionId: permRow.id,
        scope,
      });
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "role.permissions_updated",
      resourceType: "role",
      resourceId: roleId,
      summary: `Updated permissions for role '${role.code}' (${deduped.size} permissions)`,
      metadata: {
        roleCode: role.code,
        permissions: Array.from(deduped.entries()).map(([key, scope]) => ({
          key,
          scope,
        })),
      },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  });

  return getRoleById(roleId);
}

export async function getUserAccessDetail(
  userId: string
): Promise<UserAccessDetail> {
  const userWithAccess = await getUserWithAccess(userId);
  if (!userWithAccess) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "User not found",
    });
  }

  const overrides = await db
    .select({
      permissionId: schema.permissions.id,
      key: schema.permissions.key,
      module: schema.permissions.module,
      name: schema.permissions.name,
      effect: schema.userPermissions.effect,
      scope: schema.userPermissions.scope,
    })
    .from(schema.userPermissions)
    .innerJoin(
      schema.permissions,
      eq(schema.userPermissions.permissionId, schema.permissions.id)
    )
    .where(eq(schema.userPermissions.userId, userId))
    .orderBy(asc(schema.permissions.module), asc(schema.permissions.key));

  return {
    userId: userWithAccess.id,
    username: userWithAccess.username,
    name: userWithAccess.name,
    isActive: userWithAccess.isActive,
    roles: userWithAccess.roles,
    overrides: overrides.map((o) => ({
      permissionId: o.permissionId,
      key: o.key as PermissionKey,
      module: o.module,
      name: o.name,
      effect: o.effect,
      scope: o.scope,
    })),
    effectivePermissions: userWithAccess.permissions,
  };
}

export async function setUserRoles(
  targetUserId: string,
  input: SetUserRolesInput,
  actor: AuthUserProfile,
  reqMeta: RequestMeta
): Promise<UserAccessDetail> {
  await assertCanModifyTargetUser(actor, targetUserId);
  const actorUserId = actor.id;
  const [targetUser] = await db
    .select({
      id: schema.user.id,
      username: schema.user.username,
      isActive: schema.user.isActive,
    })
    .from(schema.user)
    .where(eq(schema.user.id, targetUserId))
    .limit(1);

  if (!targetUser) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "User not found",
    });
  }

  const uniqueRoleIds = Array.from(new Set(input.roleIds));
  const nextRoles = await db
    .select({ id: schema.roles.id, code: schema.roles.code })
    .from(schema.roles)
    .where(inArray(schema.roles.id, uniqueRoleIds));

  if (nextRoles.length !== uniqueRoleIds.length) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "One or more selected roles do not exist",
    });
  }

  assertCanAssignRoleCodes(
    actor,
    nextRoles.map((r) => r.code)
  );

  // Guard: prevent removing SUPER_ADMIN from the last active SUPER_ADMIN
  const nextHasSuperAdmin = nextRoles.some((r) => r.code === "SUPER_ADMIN");
  if (!nextHasSuperAdmin && targetUser.isActive) {
    const activeSuperAdmins = await db
      .select({ userId: schema.userRoles.userId })
      .from(schema.userRoles)
      .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
      .innerJoin(schema.user, eq(schema.userRoles.userId, schema.user.id))
      .where(
        and(eq(schema.roles.code, "SUPER_ADMIN"), eq(schema.user.isActive, true))
      );

    const isTargetSuperAdmin = activeSuperAdmins.some(
      (row) => row.userId === targetUserId
    );
    if (isTargetSuperAdmin && activeSuperAdmins.length <= 1) {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message: "Cannot remove SUPER_ADMIN role from the last active SUPER_ADMIN",
      });
    }
  }

  const prevRoles = await db
    .select({ code: schema.roles.code })
    .from(schema.userRoles)
    .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
    .where(eq(schema.userRoles.userId, targetUserId));

  await db.transaction(async (tx) => {
    await tx
      .delete(schema.userRoles)
      .where(eq(schema.userRoles.userId, targetUserId));

    for (const role of nextRoles) {
      await tx.insert(schema.userRoles).values({
        userId: targetUserId,
        roleId: role.id,
        assignedBy: actorUserId,
      });
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "user.roles_updated",
      resourceType: "user",
      resourceId: targetUserId,
      summary: `Updated roles for '${targetUser.username ?? targetUserId}' to [${nextRoles.map((r) => r.code).join(", ")}]`,
      metadata: {
        previousRoles: prevRoles.map((r) => r.code),
        nextRoles: nextRoles.map((r) => r.code),
      },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  });

  return getUserAccessDetail(targetUserId);
}

export async function setUserPermissionOverrides(
  targetUserId: string,
  input: SetUserPermissionsInput,
  actor: AuthUserProfile,
  reqMeta: RequestMeta
): Promise<UserAccessDetail> {
  await assertCanModifyTargetUser(actor, targetUserId);
  const actorUserId = actor.id;
  const [targetUser] = await db
    .select({ id: schema.user.id, username: schema.user.username })
    .from(schema.user)
    .where(eq(schema.user.id, targetUserId))
    .limit(1);

  if (!targetUser) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "User not found",
    });
  }

  const permMap = await resolvePermissionsByKeys(
    input.overrides.map((o) => o.permissionKey)
  );

  const deduped = new Map<
    string,
    { effect: "ALLOW" | "DENY"; scope: DataScope }
  >();
  for (const ov of input.overrides) {
    deduped.set(ov.permissionKey, { effect: ov.effect, scope: ov.scope });
  }

  await db.transaction(async (tx) => {
    await tx
      .delete(schema.userPermissions)
      .where(eq(schema.userPermissions.userId, targetUserId));

    for (const [key, cfg] of deduped.entries()) {
      const permRow = permMap.get(key);
      if (!permRow) continue;
      await tx.insert(schema.userPermissions).values({
        userId: targetUserId,
        permissionId: permRow.id,
        effect: cfg.effect,
        scope: cfg.scope,
        assignedBy: actorUserId,
      });
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "user.permissions_updated",
      resourceType: "user",
      resourceId: targetUserId,
      summary: `Updated per-user permission overrides for '${targetUser.username ?? targetUserId}' (${deduped.size} override(s))`,
      metadata: {
        overrides: Array.from(deduped.entries()).map(([key, cfg]) => ({
          key,
          ...cfg,
        })),
      },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  });

  return getUserAccessDetail(targetUserId);
}
