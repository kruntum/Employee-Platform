import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../../../../drizzle/schema";
import { env } from "./env";

export const pgClient = postgres(env.DATABASE_URL, {
  max: env.isProduction ? 15 : 5,
  idle_timeout: 20,
  connect_timeout: 5,
});

export const db = drizzle(pgClient, { schema });

export async function checkDatabaseHealth(): Promise<{
  connected: boolean;
  latencyMs?: number;
}> {
  const start = performance.now();
  try {
    await pgClient`SELECT 1`;
    return {
      connected: true,
      latencyMs: Math.round(performance.now() - start),
    };
  } catch {
    return { connected: false };
  }
}

export async function closeDatabase(): Promise<void> {
  await pgClient.end({ timeout: 5 });
}
