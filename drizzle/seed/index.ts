import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import {
  PERMISSION_REGISTRY,
  PERMISSIONS,
  type PermissionKey,
  type SystemRoleCode,
} from "../../packages/shared/src";
import * as schema from "../schema";

const DEFAULT_ROLES: Array<{
  code: SystemRoleCode;
  name: string;
  description: string;
  permissionKeys: readonly PermissionKey[];
}> = [
  {
    code: "SUPER_ADMIN",
    name: "Super Administrator",
    description: "Full unrestricted access to all modules and system settings",
    permissionKeys: PERMISSION_REGISTRY.map((p) => p.key),
  },
  {
    code: "ADMIN",
    name: "Administrator",
    description: "Manage employees, departments, positions, and roles",
    permissionKeys: [
      PERMISSIONS.MEMBER_VIEW,
      PERMISSIONS.MEMBER_CREATE,
      PERMISSIONS.MEMBER_UPDATE,
      PERMISSIONS.MEMBER_DELETE,
      PERMISSIONS.DEPARTMENT_VIEW,
      PERMISSIONS.DEPARTMENT_MANAGE,
      PERMISSIONS.POSITION_VIEW,
      PERMISSIONS.POSITION_MANAGE,
      PERMISSIONS.ROLE_VIEW,
      PERMISSIONS.ROLE_MANAGE,
      PERMISSIONS.PERMISSION_VIEW,
      PERMISSIONS.AUDIT_LOG_VIEW,
    ],
  },
  {
    code: "MANAGER",
    name: "Manager",
    description: "View team members and manage evaluations and incidents",
    permissionKeys: [
      PERMISSIONS.MEMBER_VIEW,
      PERMISSIONS.DEPARTMENT_VIEW,
      PERMISSIONS.POSITION_VIEW,
      PERMISSIONS.EVALUATION_VIEW,
      PERMISSIONS.EVALUATION_CREATE,
      PERMISSIONS.ERROR_RECORD_VIEW,
      PERMISSIONS.ERROR_RECORD_CREATE,
      PERMISSIONS.ATTENDANCE_VIEW,
      PERMISSIONS.ATTENDANCE_CHECKIN,
      PERMISSIONS.ATTENDANCE_CHECKOUT,
    ],
  },
  {
    code: "STAFF",
    name: "Staff",
    description: "Standard employee self-service access",
    permissionKeys: [
      PERMISSIONS.ATTENDANCE_VIEW,
      PERMISSIONS.ATTENDANCE_CHECKIN,
      PERMISSIONS.ATTENDANCE_CHECKOUT,
    ],
  },
];

async function seed() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL environment variable is required to seed.");
  }

  const client = postgres(databaseUrl, { max: 1 });
  const db = drizzle(client, { schema });

  try {
    console.log("Seeding permissions registry and default system roles...");

    await db.transaction(async (tx) => {
      // 1. Upsert all developer-defined permissions
      for (const perm of PERMISSION_REGISTRY) {
        await tx
          .insert(schema.permissions)
          .values({
            key: perm.key,
            module: perm.module,
            name: perm.name,
            description: perm.description,
            defaultScope: perm.defaultScope,
          })
          .onConflictDoUpdate({
            target: schema.permissions.key,
            set: {
              module: perm.module,
              name: perm.name,
              description: perm.description,
              defaultScope: perm.defaultScope,
            },
          });
      }

      const allPerms = await tx.select().from(schema.permissions);
      const permByKey = new Map(allPerms.map((p) => [p.key, p]));

      // 2. Upsert default system roles & role_permissions
      for (const roleDef of DEFAULT_ROLES) {
        const [roleRow] = await tx
          .insert(schema.roles)
          .values({
            code: roleDef.code,
            name: roleDef.name,
            description: roleDef.description,
            isSystem: true,
          })
          .onConflictDoUpdate({
            target: schema.roles.code,
            set: {
              name: roleDef.name,
              description: roleDef.description,
              isSystem: true,
            },
          })
          .returning();

        if (!roleRow) {
          throw new Error(`Failed to upsert role: ${roleDef.code}`);
        }

        for (const permKey of roleDef.permissionKeys) {
          const permRow = permByKey.get(permKey);
          if (!permRow) continue;

          await tx
            .insert(schema.rolePermissions)
            .values({
              roleId: roleRow.id,
              permissionId: permRow.id,
              scope: permRow.defaultScope,
            })
            .onConflictDoNothing();
        }
      }
    });

    console.log(
      `Seed complete: ${PERMISSION_REGISTRY.length} permissions, ${DEFAULT_ROLES.length} system roles.`
    );
  } finally {
    await client.end();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
