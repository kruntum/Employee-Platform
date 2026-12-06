import { usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

/**
 * Better Auth React client with Username plugin.
 * Uses same-origin /api/auth so HttpOnly cookies work seamlessly in dev & prod.
 */
export const authClient = createAuthClient({
  baseURL: typeof window !== "undefined" ? window.location.origin : "",
  plugins: [usernameClient()],
});
