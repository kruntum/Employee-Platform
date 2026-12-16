import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import postgres from "postgres";

interface ProdSnapshot {
  exportedAt: string;
  tables: Record<string, Array<Record<string, unknown>>>;
}

const INSERT_ORDER = [
  "permissions",
  "roles",
  "role_permissions",
  "departments",
  "positions",
  "user",
  "account",
  "user_roles",
  "user_permissions",
  "employee_profiles",
  "company_sites",
  "site_geofences",
  "leave_types",
  "company_holidays",
  "leave_blackout_periods",
  "leave_balances",
  "error_document_types",
  "error_cost_types",
  "export_jobs",
  "system_settings",
] as const;

/**
 * Idempotent production seeder.
 * Reads drizzle/seed/prod-snapshot.json (or PROD_SNAPSHOT_PATH) and inserts all master,
 * org, RBAC, account, site/geofence, leave policy/quota, and export_jobs rows safely.
 *
 * Usage:
 *   bun run db:migrate
 *   bun run db:seed:prod
 */
async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }

  const snapshotPath = resolve(
    process.env.PROD_SNAPSHOT_PATH ?? "drizzle/seed/prod-snapshot.json"
  );
  if (!existsSync(snapshotPath)) {
    throw new Error(
      `Snapshot file not found at ${snapshotPath}. Copy prod-snapshot.json to the server or set PROD_SNAPSHOT_PATH.`
    );
  }

  const raw = readFileSync(snapshotPath, "utf8");
  const snapshot = JSON.parse(raw) as ProdSnapshot;
  console.log(
    `Loading production snapshot (exportedAt: ${snapshot.exportedAt}) from ${snapshotPath}`
  );

  const sql = postgres(databaseUrl, { max: 1 });

  try {
    await sql.begin(async (tx) => {
      const BATCH_SIZE = 250;

      for (const table of INSERT_ORDER) {
        const rows = snapshot.tables[table] ?? [];
        if (rows.length === 0) {
          console.log(`  - ${table}: 0 rows (skipped)`);
          continue;
        }

        if (table === "system_settings") {
          for (const r of rows) {
            await tx`
              INSERT INTO "system_settings" ("key", "value", "description", "updated_by", "updated_at")
              VALUES (
                ${String(r.key)},
                ${tx.json((r.value ?? null) as postgres.JSONValue)},
                ${(r.description as string | null) ?? null},
                ${(r.updated_by as string | null) ?? null},
                ${(r.updated_at as string | null) ?? new Date().toISOString()}
              )
              ON CONFLICT ("key") DO NOTHING
            `;
          }
          console.log(`  ✓ ${table}: ${rows.length} rows seeded`);
          continue;
        }

        for (let i = 0; i < rows.length; i += BATCH_SIZE) {
          const batch = rows.slice(i, i + BATCH_SIZE);
          await tx`
            INSERT INTO ${tx(table)} ${tx(batch)}
            ON CONFLICT DO NOTHING
          `;
        }
        console.log(`  ✓ ${table}: ${rows.length} rows seeded`);
      }
    });

    console.log("\nProduction seed completed successfully!");
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error("Production seed failed:", err);
  process.exit(1);
});
