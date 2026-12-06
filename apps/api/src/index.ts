import { app } from "./app";
import { closeDatabase } from "./lib/db";
import { env } from "./lib/env";

const server = Bun.serve({
  port: env.API_PORT,
  fetch: app.fetch,
});

console.log(
  `[employee-platform-api] listening on http://0.0.0.0:${server.port} (${env.NODE_ENV})`
);

async function shutdown(signal: string) {
  console.log(`[employee-platform-api] received ${signal}, shutting down...`);
  server.stop();
  await closeDatabase();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
