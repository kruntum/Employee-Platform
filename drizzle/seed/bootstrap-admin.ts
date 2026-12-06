import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { auth } from "../../apps/api/src/lib/auth";
import * as schema from "../schema";

/**
 * Idempotent initial SUPER_ADMIN bootstrap script.
 * Safe to run on fresh deployments; does nothing if a SUPER_ADMIN already exists.
 */
async function bootstrapAdmin() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }

  const isProd = process.env.NODE_ENV === "production";
  const username = (process.env.INITIAL_ADMIN_USERNAME ?? "admin")
    .trim()
    .toLowerCase();
  const password =
    process.env.INITIAL_ADMIN_PASSWORD ??
    (isProd ? "" : "Admin@123456");
  const email = (
    process.env.INITIAL_ADMIN_EMAIL ?? "admin@company.local"
  )
    .trim()
    .toLowerCase();
  const name = (process.env.INITIAL_ADMIN_NAME ?? "System Administrator").trim();

  if (!password || password.length < 8) {
    throw new Error(
      "INITIAL_ADMIN_PASSWORD must be set (min 8 chars) before running bootstrap-admin in production."
    );
  }

  const client = postgres(databaseUrl, { max: 1 });
  const db = drizzle(client, { schema });

  try {
    const [superAdminRole] = await db
      .select()
      .from(schema.roles)
      .where(eq(schema.roles.code, "SUPER_ADMIN"))
      .limit(1);

    if (!superAdminRole) {
      throw new Error(
        "SUPER_ADMIN role not found. Run 'bun run db:seed' before bootstrapping the initial admin."
      );
    }

    const existingSuperAdmins = await db
      .select({ userId: schema.userRoles.userId })
      .from(schema.userRoles)
      .where(eq(schema.userRoles.roleId, superAdminRole.id))
      .limit(1);

    if (existingSuperAdmins.length > 0) {
      console.log("SUPER_ADMIN already exists. Skipping bootstrap.");
      return;
    }

    const ctx = await auth.$context;
    const hashedPassword = await ctx.password.hash(password);
    const userId = crypto.randomUUID();
    const accountId = crypto.randomUUID();

    await db.transaction(async (tx) => {
      await tx.insert(schema.user).values({
        id: userId,
        name,
        email,
        emailVerified: true,
        username,
        displayUsername: username,
        isActive: true,
      });

      await tx.insert(schema.account).values({
        id: accountId,
        accountId: userId,
        providerId: "credential",
        userId,
        password: hashedPassword,
      });

      await tx.insert(schema.userRoles).values({
        userId,
        roleId: superAdminRole.id,
        assignedBy: userId,
      });

      await tx.insert(schema.auditLogs).values({
        actorUserId: userId,
        action: "system.bootstrap_admin",
        resourceType: "user",
        resourceId: userId,
        summary: `Bootstrapped initial SUPER_ADMIN account '${username}'`,
        metadata: { username },
      });
    });

    console.log(
      `Initial SUPER_ADMIN bootstrapped successfully (username: '${username}').`
    );
  } finally {
    await client.end();
  }
}

bootstrapAdmin().catch((err) => {
  console.error("Bootstrap admin failed:", err);
  process.exit(1);
});
