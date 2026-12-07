import type { AuthUserProfile } from "@employee-platform/shared";
import { ERROR_CODES } from "@employee-platform/shared";
import { and, eq } from "drizzle-orm";
import * as schema from "../../../../drizzle/schema";
import { db } from "../lib/db";
import { AppError } from "./app-error";

export function isActorSuperAdmin(actor: AuthUserProfile): boolean {
  return actor.roles.some((r) => r.code === "SUPER_ADMIN");
}

export async function isUserSuperAdmin(userId: string): Promise<boolean> {
  const rows = await db
    .select({ userId: schema.userRoles.userId })
    .from(schema.userRoles)
    .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
    .where(
      and(
        eq(schema.userRoles.userId, userId),
        eq(schema.roles.code, "SUPER_ADMIN")
      )
    )
    .limit(1);

  return rows.length > 0;
}

/**
 * Only a SUPER_ADMIN may assign the SUPER_ADMIN role.
 */
export function assertCanAssignRoleCodes(
  actor: AuthUserProfile,
  roleCodes: readonly string[]
): void {
  const includesSuperAdmin = roleCodes.some(
    (code) => code.toUpperCase() === "SUPER_ADMIN"
  );
  if (includesSuperAdmin && !isActorSuperAdmin(actor)) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "Only SUPER_ADMIN may assign the SUPER_ADMIN role",
    });
  }
}

/**
 * Only a SUPER_ADMIN may modify, deactivate, reset password, revoke sessions,
 * or change roles/permissions of a SUPER_ADMIN account.
 */
export async function assertCanModifyTargetUser(
  actor: AuthUserProfile,
  targetUserId: string
): Promise<void> {
  if (isActorSuperAdmin(actor)) return;

  const targetIsSuperAdmin = await isUserSuperAdmin(targetUserId);
  if (targetIsSuperAdmin) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "Only SUPER_ADMIN may modify a SUPER_ADMIN account",
    });
  }
}
