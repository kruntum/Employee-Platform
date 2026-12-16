import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import postgres from "postgres";

/**
 * Exports clean master, org, RBAC, accounts, sites/geofences, leave policies/quotas,
 * system settings, error lookup options, and export_jobs into a local JSON snapshot
 * for Production seeding (drizzle/seed/prod-snapshot.json — gitignored).
 */
async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }

  const outPath = resolve(
    process.env.PROD_SNAPSHOT_PATH ?? "drizzle/seed/prod-snapshot.json"
  );
  const sql = postgres(databaseUrl, { max: 1 });

  try {
    const tableOrder = [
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

    const snapshot: {
      exportedAt: string;
      tables: Record<string, unknown[]>;
    } = {
      exportedAt: new Date().toISOString(),
      tables: {},
    };

    for (const table of tableOrder) {
      const rows = await sql.unsafe(`SELECT * FROM "${table}"`);
      snapshot.tables[table] = rows;
      console.log(`Exported ${table}: ${rows.length} rows`);
    }

    writeFileSync(outPath, JSON.stringify(snapshot, null, 2), "utf8");
    console.log(`\nSaved production seed snapshot -> ${outPath}`);
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error("Export failed:", err);
  process.exit(1);
});
