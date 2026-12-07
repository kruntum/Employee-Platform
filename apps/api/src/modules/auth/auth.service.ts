import type {
  AdminAccountItem,
  AuthUserProfile,
  PaginationMeta,
  PermissionKey,
  RoleSummary,
  UserSessionItem,
} from "@employee-platform/shared";
import { ERROR_CODES } from "@employee-platform/shared";
import type {
  CreateAccountInput,
  PaginationQuery,
  UpdateAccountInput,
} from "@employee-platform/validation";
import { and, count, desc, eq, ilike, inArray, or } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { auth } from "../../lib/auth";
import { db } from "../../lib/db";
import { AppError } from "../../shared/app-error";
import {
  assertCanAssignRoleCodes,
  assertCanModifyTargetUser,
} from "../../shared/rbac-guards";

export interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Load user profile along with assigned roles and resolved effective permissions
 * (role permissions + per-user ALLOW/DENY overrides).
 */
export async function getUserWithAccess(
  userId: string
): Promise<AuthUserProfile | null> {
  const [userRow] = await db
    .select({
      id: schema.user.id,
      username: schema.user.username,
      displayUsername: schema.user.displayUsername,
      name: schema.user.name,
      email: schema.user.email,
      image: schema.user.image,
      isActive: schema.user.isActive,
    })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .limit(1);

  if (!userRow) return null;

  const assignedRoles = await db
    .select({
      id: schema.roles.id,
      code: schema.roles.code,
      name: schema.roles.name,
    })
    .from(schema.userRoles)
    .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
    .where(eq(schema.userRoles.userId, userId));

  const roleIds = assignedRoles.map((r) => r.id);
  const permSet = new Set<PermissionKey>();

  if (roleIds.length > 0) {
    const rolePerms = await db
      .select({ key: schema.permissions.key })
      .from(schema.rolePermissions)
      .innerJoin(
        schema.permissions,
        eq(schema.rolePermissions.permissionId, schema.permissions.id)
      )
      .where(inArray(schema.rolePermissions.roleId, roleIds));

    for (const row of rolePerms) {
      permSet.add(row.key as PermissionKey);
    }
  }

  // Apply per-user ALLOW / DENY overrides (DENY takes precedence)
  const overrides = await db
    .select({
      key: schema.permissions.key,
      effect: schema.userPermissions.effect,
    })
    .from(schema.userPermissions)
    .innerJoin(
      schema.permissions,
      eq(schema.userPermissions.permissionId, schema.permissions.id)
    )
    .where(eq(schema.userPermissions.userId, userId));

  for (const ov of overrides) {
    if (ov.effect === "ALLOW") {
      permSet.add(ov.key as PermissionKey);
    }
  }
  for (const ov of overrides) {
    if (ov.effect === "DENY") {
      permSet.delete(ov.key as PermissionKey);
    }
  }

  const [empRow] = await db
    .select({
      profile: schema.employeeProfiles,
      department: {
        id: schema.departments.id,
        code: schema.departments.code,
        name: schema.departments.name,
      },
      position: {
        id: schema.positions.id,
        code: schema.positions.code,
        name: schema.positions.name,
      },
    })
    .from(schema.employeeProfiles)
    .innerJoin(
      schema.departments,
      eq(schema.employeeProfiles.departmentId, schema.departments.id)
    )
    .innerJoin(
      schema.positions,
      eq(schema.employeeProfiles.positionId, schema.positions.id)
    )
    .where(eq(schema.employeeProfiles.userId, userId))
    .limit(1);

  return {
    ...userRow,
    roles: assignedRoles,
    permissions: Array.from(permSet),
    employeeProfile: empRow
      ? {
          id: empRow.profile.id,
          employeeCode: empRow.profile.employeeCode,
          firstName: empRow.profile.firstName,
          lastName: empRow.profile.lastName,
          nickname: empRow.profile.nickname,
          phone: empRow.profile.phone,
          employmentStatus: empRow.profile.employmentStatus,
          hireDate: empRow.profile.hireDate,
          resignedAt: empRow.profile.resignedAt,
          profileImageUrl: empRow.profile.profileImageUrl,
          department: empRow.department,
          position: empRow.position,
        }
      : null,
  };
}

export async function listUserSessions(
  userId: string,
  currentSessionId: string
): Promise<UserSessionItem[]> {
  const rows = await db
    .select({
      id: schema.session.id,
      expiresAt: schema.session.expiresAt,
      createdAt: schema.session.createdAt,
      ipAddress: schema.session.ipAddress,
      userAgent: schema.session.userAgent,
    })
    .from(schema.session)
    .where(eq(schema.session.userId, userId))
    .orderBy(desc(schema.session.createdAt));

  return rows.map((row) => ({
    id: row.id,
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    ipAddress: row.ipAddress,
    userAgent: row.userAgent,
    isCurrent: row.id === currentSessionId,
  }));
}

export async function revokeUserSession(
  userId: string,
  sessionId: string
): Promise<boolean> {
  const deleted = await db
    .delete(schema.session)
    .where(
      and(eq(schema.session.id, sessionId), eq(schema.session.userId, userId))
    )
    .returning({ id: schema.session.id });

  return deleted.length > 0;
}

export async function listAdminAccounts(
  query: PaginationQuery
): Promise<{ items: AdminAccountItem[]; meta: PaginationMeta }> {
  const offset = (query.page - 1) * query.pageSize;
  const searchPattern = query.search ? `%${query.search}%` : null;

  const whereClause = searchPattern
    ? or(
        ilike(schema.user.username, searchPattern),
        ilike(schema.user.name, searchPattern),
        ilike(schema.user.email, searchPattern)
      )
    : undefined;

  const [countRow] = await db
    .select({ total: count() })
    .from(schema.user)
    .where(whereClause);

  const total = Number(countRow?.total ?? 0);

  const users = await db
    .select({
      id: schema.user.id,
      username: schema.user.username,
      displayUsername: schema.user.displayUsername,
      name: schema.user.name,
      email: schema.user.email,
      isActive: schema.user.isActive,
      createdAt: schema.user.createdAt,
      updatedAt: schema.user.updatedAt,
    })
    .from(schema.user)
    .where(whereClause)
    .orderBy(desc(schema.user.createdAt))
    .limit(query.pageSize)
    .offset(offset);

  const userIds = users.map((u) => u.id);
  const rolesByUserId = new Map<string, RoleSummary[]>();

  if (userIds.length > 0) {
    const roleRows = await db
      .select({
        userId: schema.userRoles.userId,
        id: schema.roles.id,
        code: schema.roles.code,
        name: schema.roles.name,
      })
      .from(schema.userRoles)
      .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
      .where(inArray(schema.userRoles.userId, userIds));

    for (const r of roleRows) {
      const list = rolesByUserId.get(r.userId) ?? [];
      list.push({ id: r.id, code: r.code, name: r.name });
      rolesByUserId.set(r.userId, list);
    }
  }

  return {
    items: users.map((u) => ({
      id: u.id,
      username: u.username,
      displayUsername: u.displayUsername,
      name: u.name,
      email: u.email,
      isActive: u.isActive,
      roles: rolesByUserId.get(u.id) ?? [],
      createdAt: u.createdAt.toISOString(),
      updatedAt: u.updatedAt.toISOString(),
    })),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function provisionAccount(
  input: CreateAccountInput,
  actor: AuthUserProfile,
  reqMeta: RequestMeta
): Promise<AdminAccountItem> {
  assertCanAssignRoleCodes(actor, input.roleCodes);
  const actorUserId = actor.id;
  const normalizedUsername = input.username.toLowerCase();
  const normalizedEmail = input.email.toLowerCase();

  // Check for existing username or email
  const existing = await db
    .select({
      username: schema.user.username,
      email: schema.user.email,
    })
    .from(schema.user)
    .where(
      or(
        eq(schema.user.username, normalizedUsername),
        eq(schema.user.email, normalizedEmail)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    const dup = existing[0];
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message:
        dup?.username === normalizedUsername
          ? "Username is already in use"
          : "Email is already in use",
    });
  }

  // Validate requested role codes exist
  const roleRows = await db
    .select({
      id: schema.roles.id,
      code: schema.roles.code,
      name: schema.roles.name,
    })
    .from(schema.roles)
    .where(inArray(schema.roles.code, input.roleCodes));

  if (roleRows.length !== input.roleCodes.length) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "One or more specified roles do not exist",
    });
  }

  // Hash password using Better Auth's exact password hasher
  const ctx = await auth.$context;
  const hashedPassword = await ctx.password.hash(input.password);
  const newUserId = crypto.randomUUID();
  const newAccountId = crypto.randomUUID();

  const createdUser = await db.transaction(async (tx) => {
    const [insertedUser] = await tx
      .insert(schema.user)
      .values({
        id: newUserId,
        name: input.name,
        email: normalizedEmail,
        emailVerified: true,
        username: normalizedUsername,
        displayUsername: input.username,
        isActive: true,
      })
      .returning();

    if (!insertedUser) {
      throw new AppError({
        statusCode: 500,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: "Failed to create user account",
      });
    }

    await tx.insert(schema.account).values({
      id: newAccountId,
      accountId: newUserId,
      providerId: "credential",
      userId: newUserId,
      password: hashedPassword,
    });

    for (const role of roleRows) {
      await tx.insert(schema.userRoles).values({
        userId: newUserId,
        roleId: role.id,
        assignedBy: actorUserId,
      });
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "account.created",
      resourceType: "user",
      resourceId: newUserId,
      summary: `Provisioned account '${normalizedUsername}' with roles: ${roleRows.map((r) => r.code).join(", ")}`,
      metadata: {
        username: normalizedUsername,
        roleCodes: roleRows.map((r) => r.code),
      },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });

    return insertedUser;
  });

  return {
    id: createdUser.id,
    username: createdUser.username,
    displayUsername: createdUser.displayUsername,
    name: createdUser.name,
    email: createdUser.email,
    isActive: createdUser.isActive,
    roles: roleRows,
    createdAt: createdUser.createdAt.toISOString(),
    updatedAt: createdUser.updatedAt.toISOString(),
  };
}

export async function updateAdminAccount(
  targetUserId: string,
  input: UpdateAccountInput,
  actor: AuthUserProfile,
  reqMeta: RequestMeta
): Promise<AdminAccountItem> {
  await assertCanModifyTargetUser(actor, targetUserId);
  const actorUserId = actor.id;
  const [targetUser] = await db
    .select()
    .from(schema.user)
    .where(eq(schema.user.id, targetUserId))
    .limit(1);

  if (!targetUser) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Account not found",
    });
  }

  // Guard: never allow deactivating the last active SUPER_ADMIN
  if (input.isActive === false && targetUser.isActive) {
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
        message: "Cannot deactivate the last active SUPER_ADMIN account",
      });
    }
  }

  const normalizedUsername = input.username?.toLowerCase();
  const normalizedEmail = input.email?.toLowerCase();

  if (normalizedUsername && normalizedUsername !== targetUser.username) {
    const [dup] = await db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.username, normalizedUsername))
      .limit(1);
    if (dup) {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message: "Username is already in use",
      });
    }
  }

  if (normalizedEmail && normalizedEmail !== targetUser.email) {
    const [dup] = await db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.email, normalizedEmail))
      .limit(1);
    if (dup) {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message: "Email is already in use",
      });
    }
  }

  let hashedPassword: string | undefined;
  if (input.password) {
    const ctx = await auth.$context;
    hashedPassword = await ctx.password.hash(input.password);
  }

  const updated = await db.transaction(async (tx) => {
    const [updatedUser] = await tx
      .update(schema.user)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(normalizedEmail !== undefined ? { email: normalizedEmail } : {}),
        ...(normalizedUsername !== undefined
          ? {
              username: normalizedUsername,
              displayUsername: input.username,
            }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      })
      .where(eq(schema.user.id, targetUserId))
      .returning();

    if (!updatedUser) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "Account not found",
      });
    }

    if (hashedPassword) {
      await tx
        .update(schema.account)
        .set({ password: hashedPassword })
        .where(
          and(
            eq(schema.account.userId, targetUserId),
            eq(schema.account.providerId, "credential")
          )
        );
    }

    // Immediately revoke all active sessions if account is deactivated or password is reset
    if (input.isActive === false || hashedPassword) {
      await tx
        .delete(schema.session)
        .where(eq(schema.session.userId, targetUserId));
    }

    const action =
      input.isActive === false
        ? "account.deactivated"
        : input.isActive === true && !targetUser.isActive
          ? "account.reactivated"
          : "account.updated";

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action,
      resourceType: "user",
      resourceId: targetUserId,
      summary: `Updated account '${updatedUser.username ?? updatedUser.email}' (${action})`,
      metadata: {
        updatedFields: Object.keys(input).filter((k) => k !== "password"),
        passwordReset: Boolean(hashedPassword),
      },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });

    return updatedUser;
  });

  const roleRows = await db
    .select({
      id: schema.roles.id,
      code: schema.roles.code,
      name: schema.roles.name,
    })
    .from(schema.userRoles)
    .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
    .where(eq(schema.userRoles.userId, targetUserId));

  return {
    id: updated.id,
    username: updated.username,
    displayUsername: updated.displayUsername,
    name: updated.name,
    email: updated.email,
    isActive: updated.isActive,
    roles: roleRows,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}

export async function revokeAllSessionsForUser(
  targetUserId: string,
  actor: AuthUserProfile,
  reqMeta: RequestMeta
): Promise<number> {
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
      message: "Account not found",
    });
  }

  return db.transaction(async (tx) => {
    const deleted = await tx
      .delete(schema.session)
      .where(eq(schema.session.userId, targetUserId))
      .returning({ id: schema.session.id });

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "account.sessions_revoked",
      resourceType: "user",
      resourceId: targetUserId,
      summary: `Revoked ${deleted.length} session(s) for '${targetUser.username ?? targetUser.id}'`,
      metadata: { revokedCount: deleted.length },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });

    return deleted.length;
  });
}
