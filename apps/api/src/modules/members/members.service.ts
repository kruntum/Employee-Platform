import type {
  AuthUserProfile,
  EmployeeMemberItem,
  PaginationMeta,
  RoleSummary,
} from "@employee-platform/shared";
import { ERROR_CODES } from "@employee-platform/shared";
import type {
  CreateMemberInput,
  ListMembersQuery,
  OffboardMemberInput,
  UpdateMemberInput,
} from "@employee-platform/validation";
import { and, asc, count, desc, eq, ilike, inArray, ne, or } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { auth } from "../../lib/auth";
import { db } from "../../lib/db";
import { AppError } from "../../shared/app-error";
import {
  assertCanAssignRoleCodes,
  assertCanModifyTargetUser,
} from "../../shared/rbac-guards";
import type { RequestMeta } from "../../shared/request-meta";

async function hydrateMemberRoles(
  userIds: string[]
): Promise<Map<string, RoleSummary[]>> {
  const map = new Map<string, RoleSummary[]>();
  if (userIds.length === 0) return map;

  const rows = await db
    .select({
      userId: schema.userRoles.userId,
      id: schema.roles.id,
      code: schema.roles.code,
      name: schema.roles.name,
    })
    .from(schema.userRoles)
    .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
    .where(inArray(schema.userRoles.userId, userIds));

  for (const r of rows) {
    const list = map.get(r.userId) ?? [];
    list.push({ id: r.id, code: r.code, name: r.name });
    map.set(r.userId, list);
  }
  return map;
}

async function assertNotLastActiveSuperAdmin(targetUserId: string) {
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

export async function listMembers(
  query: ListMembersQuery
): Promise<{ items: EmployeeMemberItem[]; meta: PaginationMeta }> {
  const offset = (query.page - 1) * query.pageSize;
  const conditions = [];

  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(
      or(
        ilike(schema.employeeProfiles.employeeCode, pattern),
        ilike(schema.employeeProfiles.firstName, pattern),
        ilike(schema.employeeProfiles.lastName, pattern),
        ilike(schema.employeeProfiles.nickname, pattern),
        ilike(schema.employeeProfiles.email, pattern),
        ilike(schema.user.username, pattern)
      )
    );
  }
  if (query.departmentId) {
    conditions.push(eq(schema.employeeProfiles.departmentId, query.departmentId));
  }
  if (query.positionId) {
    conditions.push(eq(schema.employeeProfiles.positionId, query.positionId));
  }
  if (query.employmentStatus) {
    conditions.push(
      eq(schema.employeeProfiles.employmentStatus, query.employmentStatus)
    );
  }
  if (query.isActive !== undefined) {
    conditions.push(eq(schema.user.isActive, query.isActive));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ total: count() })
    .from(schema.employeeProfiles)
    .innerJoin(schema.user, eq(schema.employeeProfiles.userId, schema.user.id))
    .where(whereClause);

  const total = Number(countRow?.total ?? 0);

  const orderCol =
    query.sortBy === "employeeCode"
      ? schema.employeeProfiles.employeeCode
      : query.sortBy === "firstName"
        ? schema.employeeProfiles.firstName
        : query.sortBy === "hireDate"
          ? schema.employeeProfiles.hireDate
          : schema.employeeProfiles.createdAt;
  const orderExpr = query.sortOrder === "asc" ? asc(orderCol) : desc(orderCol);

  const rows = await db
    .select({
      profile: schema.employeeProfiles,
      user: {
        id: schema.user.id,
        username: schema.user.username,
        displayUsername: schema.user.displayUsername,
        isActive: schema.user.isActive,
      },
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
    .innerJoin(schema.user, eq(schema.employeeProfiles.userId, schema.user.id))
    .innerJoin(
      schema.departments,
      eq(schema.employeeProfiles.departmentId, schema.departments.id)
    )
    .innerJoin(
      schema.positions,
      eq(schema.employeeProfiles.positionId, schema.positions.id)
    )
    .where(whereClause)
    .orderBy(orderExpr)
    .limit(query.pageSize)
    .offset(offset);

  const roleMap = await hydrateMemberRoles(rows.map((r) => r.user.id));

  return {
    items: rows.map((row) => ({
      id: row.profile.id,
      userId: row.profile.userId,
      employeeCode: row.profile.employeeCode,
      firstName: row.profile.firstName,
      lastName: row.profile.lastName,
      nickname: row.profile.nickname,
      username: row.user.username,
      displayUsername: row.user.displayUsername,
      email: row.profile.email,
      phone: row.profile.phone,
      department: row.department,
      position: row.position,
      employmentStatus: row.profile.employmentStatus,
      workScheduleMode:
        row.profile.workScheduleMode === "FLEXIBLE" ? "FLEXIBLE" : "STANDARD",
      hireDate: row.profile.hireDate,
      resignedAt: row.profile.resignedAt,
      profileImageUrl: row.profile.profileImageUrl,
      isActive: row.user.isActive,
      roles: roleMap.get(row.user.id) ?? [],
      createdAt: row.profile.createdAt.toISOString(),
      updatedAt: row.profile.updatedAt.toISOString(),
    })),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function getMemberById(id: string): Promise<EmployeeMemberItem> {
  const [row] = await db
    .select({
      profile: schema.employeeProfiles,
      user: {
        id: schema.user.id,
        username: schema.user.username,
        displayUsername: schema.user.displayUsername,
        isActive: schema.user.isActive,
      },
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
    .innerJoin(schema.user, eq(schema.employeeProfiles.userId, schema.user.id))
    .innerJoin(
      schema.departments,
      eq(schema.employeeProfiles.departmentId, schema.departments.id)
    )
    .innerJoin(
      schema.positions,
      eq(schema.employeeProfiles.positionId, schema.positions.id)
    )
    .where(eq(schema.employeeProfiles.id, id))
    .limit(1);

  if (!row) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Employee not found",
    });
  }

  const roleMap = await hydrateMemberRoles([row.user.id]);

  return {
    id: row.profile.id,
    userId: row.profile.userId,
    employeeCode: row.profile.employeeCode,
    firstName: row.profile.firstName,
    lastName: row.profile.lastName,
    nickname: row.profile.nickname,
    username: row.user.username,
    displayUsername: row.user.displayUsername,
    email: row.profile.email,
    phone: row.profile.phone,
    department: row.department,
    position: row.position,
    employmentStatus: row.profile.employmentStatus,
    workScheduleMode:
      row.profile.workScheduleMode === "FLEXIBLE" ? "FLEXIBLE" : "STANDARD",
    hireDate: row.profile.hireDate,
    resignedAt: row.profile.resignedAt,
    profileImageUrl: row.profile.profileImageUrl,
    isActive: row.user.isActive,
    roles: roleMap.get(row.user.id) ?? [],
    createdAt: row.profile.createdAt.toISOString(),
    updatedAt: row.profile.updatedAt.toISOString(),
  };
}

export async function createMember(
  input: CreateMemberInput,
  actor: AuthUserProfile,
  reqMeta: RequestMeta
): Promise<EmployeeMemberItem> {
  assertCanAssignRoleCodes(actor, input.roleCodes);
  const actorUserId = actor.id;
  const normalizedCode = input.employeeCode.toUpperCase();
  const normalizedUsername = input.username.toLowerCase();
  const normalizedEmail = input.email.toLowerCase();
  const fullName = `${input.firstName} ${input.lastName}`.trim();

  // Verify department & position exist
  const [dept] = await db
    .select()
    .from(schema.departments)
    .where(eq(schema.departments.id, input.departmentId))
    .limit(1);
  if (!dept) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Selected department does not exist",
    });
  }

  const [pos] = await db
    .select()
    .from(schema.positions)
    .where(eq(schema.positions.id, input.positionId))
    .limit(1);
  if (!pos) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Selected position does not exist",
    });
  }

  // Verify roles exist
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

  // Check duplicates across user & employee_profiles
  const [dupUser] = await db
    .select({ username: schema.user.username, email: schema.user.email })
    .from(schema.user)
    .where(
      or(
        eq(schema.user.username, normalizedUsername),
        eq(schema.user.email, normalizedEmail)
      )
    )
    .limit(1);

  if (dupUser) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message:
        dupUser.username === normalizedUsername
          ? "Username is already in use"
          : "Email is already in use",
    });
  }

  const [dupProfile] = await db
    .select({
      employeeCode: schema.employeeProfiles.employeeCode,
      email: schema.employeeProfiles.email,
    })
    .from(schema.employeeProfiles)
    .where(
      or(
        eq(schema.employeeProfiles.employeeCode, normalizedCode),
        eq(schema.employeeProfiles.email, normalizedEmail)
      )
    )
    .limit(1);

  if (dupProfile) {
    throw new AppError({
      statusCode: 409,
      code: ERROR_CODES.CONFLICT,
      message:
        dupProfile.employeeCode === normalizedCode
          ? "Employee code already exists"
          : "Email is already in use",
    });
  }

  const ctx = await auth.$context;
  const hashedPassword = await ctx.password.hash(input.password);
  const newUserId = crypto.randomUUID();
  const newAccountId = crypto.randomUUID();

  const createdProfile = await db.transaction(async (tx) => {
    await tx.insert(schema.user).values({
      id: newUserId,
      name: fullName,
      email: normalizedEmail,
      emailVerified: true,
      username: normalizedUsername,
      displayUsername: input.username,
      image: input.profileImageUrl ?? null,
      isActive: true,
    });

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

    const [profile] = await tx
      .insert(schema.employeeProfiles)
      .values({
        userId: newUserId,
        employeeCode: normalizedCode,
        firstName: input.firstName,
        lastName: input.lastName,
        nickname: input.nickname ?? null,
        email: normalizedEmail,
        phone: input.phone ?? null,
        departmentId: input.departmentId,
        positionId: input.positionId,
        employmentStatus: input.employmentStatus,
        workScheduleMode: input.workScheduleMode ?? "STANDARD",
        hireDate: input.hireDate,
        profileImageUrl: input.profileImageUrl ?? null,
      })
      .returning();

    if (!profile) {
      throw new AppError({
        statusCode: 500,
        code: ERROR_CODES.INTERNAL_ERROR,
        message: "Failed to create employee profile",
      });
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "member.created",
      resourceType: "employee_profile",
      resourceId: profile.id,
      summary: `Created employee '${normalizedCode}' (${fullName}) in ${dept.code}`,
      metadata: {
        employeeCode: normalizedCode,
        username: normalizedUsername,
        departmentId: dept.id,
        positionId: pos.id,
        roleCodes: roleRows.map((r) => r.code),
      },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });

    return profile;
  });

  return getMemberById(createdProfile.id);
}

export async function updateMember(
  id: string,
  input: UpdateMemberInput,
  actor: AuthUserProfile,
  reqMeta: RequestMeta
): Promise<EmployeeMemberItem> {
  const actorUserId = actor.id;
  const [existing] = await db
    .select({
      profile: schema.employeeProfiles,
      user: schema.user,
    })
    .from(schema.employeeProfiles)
    .innerJoin(schema.user, eq(schema.employeeProfiles.userId, schema.user.id))
    .where(eq(schema.employeeProfiles.id, id))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Employee not found",
    });
  }

  await assertCanModifyTargetUser(actor, existing.user.id);

  if (input.isActive === false && existing.user.isActive) {
    await assertNotLastActiveSuperAdmin(existing.user.id);
  }

  if (input.departmentId) {
    const [dept] = await db
      .select({ id: schema.departments.id })
      .from(schema.departments)
      .where(eq(schema.departments.id, input.departmentId))
      .limit(1);
    if (!dept) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Selected department does not exist",
      });
    }
  }

  if (input.positionId) {
    const [pos] = await db
      .select({ id: schema.positions.id })
      .from(schema.positions)
      .where(eq(schema.positions.id, input.positionId))
      .limit(1);
    if (!pos) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Selected position does not exist",
      });
    }
  }

  const nextCode = input.employeeCode?.toUpperCase();
  const nextUsername = input.username?.toLowerCase();
  const nextEmail = input.email?.toLowerCase();

  if (nextCode && nextCode !== existing.profile.employeeCode) {
    const [dup] = await db
      .select({ id: schema.employeeProfiles.id })
      .from(schema.employeeProfiles)
      .where(
        and(
          ne(schema.employeeProfiles.id, id),
          eq(schema.employeeProfiles.employeeCode, nextCode)
        )
      )
      .limit(1);
    if (dup) {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message: "Employee code already exists",
      });
    }
  }

  if (nextUsername && nextUsername !== existing.user.username) {
    const [dup] = await db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(
        and(
          ne(schema.user.id, existing.user.id),
          eq(schema.user.username, nextUsername)
        )
      )
      .limit(1);
    if (dup) {
      throw new AppError({
        statusCode: 409,
        code: ERROR_CODES.CONFLICT,
        message: "Username is already in use",
      });
    }
  }

  if (nextEmail && nextEmail !== existing.user.email) {
    const [dup] = await db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(
        and(
          ne(schema.user.id, existing.user.id),
          eq(schema.user.email, nextEmail)
        )
      )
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

  const nextFirstName = input.firstName ?? existing.profile.firstName;
  const nextLastName = input.lastName ?? existing.profile.lastName;
  const nextFullName = `${nextFirstName} ${nextLastName}`.trim();

  await db.transaction(async (tx) => {
    await tx
      .update(schema.employeeProfiles)
      .set({
        ...(nextCode !== undefined ? { employeeCode: nextCode } : {}),
        ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
        ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
        ...(input.nickname !== undefined ? { nickname: input.nickname } : {}),
        ...(nextEmail !== undefined ? { email: nextEmail } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.departmentId !== undefined
          ? { departmentId: input.departmentId }
          : {}),
        ...(input.positionId !== undefined
          ? { positionId: input.positionId }
          : {}),
        ...(input.employmentStatus !== undefined
          ? { employmentStatus: input.employmentStatus }
          : {}),
        ...(input.workScheduleMode !== undefined
          ? { workScheduleMode: input.workScheduleMode }
          : {}),
        ...(input.hireDate !== undefined ? { hireDate: input.hireDate } : {}),
        ...(input.resignedAt !== undefined
          ? { resignedAt: input.resignedAt }
          : {}),
        ...(input.profileImageUrl !== undefined
          ? { profileImageUrl: input.profileImageUrl }
          : {}),
      })
      .where(eq(schema.employeeProfiles.id, id));

    await tx
      .update(schema.user)
      .set({
        name: nextFullName,
        ...(nextEmail !== undefined ? { email: nextEmail } : {}),
        ...(nextUsername !== undefined
          ? { username: nextUsername, displayUsername: input.username }
          : {}),
        ...(input.profileImageUrl !== undefined
          ? { image: input.profileImageUrl }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      })
      .where(eq(schema.user.id, existing.user.id));

    if (hashedPassword) {
      await tx
        .update(schema.account)
        .set({ password: hashedPassword })
        .where(
          and(
            eq(schema.account.userId, existing.user.id),
            eq(schema.account.providerId, "credential")
          )
        );
    }

    if (input.isActive === false || hashedPassword) {
      await tx
        .delete(schema.session)
        .where(eq(schema.session.userId, existing.user.id));
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "member.updated",
      resourceType: "employee_profile",
      resourceId: id,
      summary: `Updated employee '${nextCode ?? existing.profile.employeeCode}'`,
      metadata: {
        updatedFields: Object.keys(input).filter((k) => k !== "password"),
        passwordReset: Boolean(hashedPassword),
      },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  });

  return getMemberById(id);
}

/**
 * Offboards an employee without deleting their employment history.
 * Updates employmentStatus + resignedAt and optionally disables login & revokes sessions.
 */
export async function offboardMember(
  id: string,
  input: OffboardMemberInput,
  actor: AuthUserProfile,
  reqMeta: RequestMeta
): Promise<EmployeeMemberItem> {
  const actorUserId = actor.id;
  const [existing] = await db
    .select({
      profile: schema.employeeProfiles,
      user: schema.user,
    })
    .from(schema.employeeProfiles)
    .innerJoin(schema.user, eq(schema.employeeProfiles.userId, schema.user.id))
    .where(eq(schema.employeeProfiles.id, id))
    .limit(1);

  if (!existing) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Employee not found",
    });
  }

  await assertCanModifyTargetUser(actor, existing.user.id);

  if (input.disableLogin && existing.user.isActive) {
    await assertNotLastActiveSuperAdmin(existing.user.id);
  }

  await db.transaction(async (tx) => {
    await tx
      .update(schema.employeeProfiles)
      .set({
        employmentStatus: input.employmentStatus,
        resignedAt: input.resignedAt,
      })
      .where(eq(schema.employeeProfiles.id, id));

    if (input.disableLogin) {
      await tx
        .update(schema.user)
        .set({ isActive: false })
        .where(eq(schema.user.id, existing.user.id));

      await tx
        .delete(schema.session)
        .where(eq(schema.session.userId, existing.user.id));
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "member.offboarded",
      resourceType: "employee_profile",
      resourceId: id,
      summary: `Offboarded employee '${existing.profile.employeeCode}' as ${input.employmentStatus}`,
      metadata: {
        employmentStatus: input.employmentStatus,
        resignedAt: input.resignedAt,
        disableLogin: input.disableLogin,
        reason: input.reason ?? null,
      },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  });

  return getMemberById(id);
}
