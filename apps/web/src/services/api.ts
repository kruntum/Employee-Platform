import { createApiClient } from "@employee-platform/api-client";

/**
 * Same-origin API client:
 * - Development: Vite proxies /api/* to Bun + Hono API
 * - Production: Caddy routes /api/* to Bun + Hono API on the same domain
 */
export const apiClient = createApiClient({
  baseUrl: "",
});
