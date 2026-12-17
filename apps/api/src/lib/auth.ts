import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { username } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import * as schema from "../../../../drizzle/schema";
import { db } from "./db";
import { env } from "./env";

export const auth = betterAuth({
  appName: "Employee Platform",
  baseURL: env.BETTER_AUTH_URL,
  basePath: "/api/auth",
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: env.trustedOriginsList,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  user: {
    additionalFields: {
      isActive: {
        type: "boolean",
        required: false,
        defaultValue: true,
        input: false,
      },
    },
  },
  session: {
    expiresIn: env.SESSION_EXPIRES_IN_SECONDS, // Default: 30 days persistent session
    updateAge: env.SESSION_UPDATE_AGE_SECONDS, // Refresh active sessions every 24h
  },
  databaseHooks: {
    session: {
      create: {
        before: async (sessionData) => {
          const [foundUser] = await db
            .select({ isActive: schema.user.isActive })
            .from(schema.user)
            .where(eq(schema.user.id, sessionData.userId))
            .limit(1);

          if (!foundUser || !foundUser.isActive) {
            throw new APIError("FORBIDDEN", {
              message: "Account is deactivated. Please contact an administrator.",
            });
          }

          return { data: sessionData };
        },
      },
    },
  },
  rateLimit: {
    enabled: env.NODE_ENV !== "test",
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/username": {
        window: 60,
        max: 10,
      },
      "/sign-in/email": {
        window: 60,
        max: 10,
      },
    },
  },
  advanced: {
    useSecureCookies: env.isProduction,
    cookiePrefix: "emp_platform",
    ipAddress: {
      ipAddressHeaders: ["cf-connecting-ip", "x-real-ip", "x-forwarded-for"],
    },
  },
  plugins: [
    username({
      minUsernameLength: 2,
      maxUsernameLength: 30,
      usernameValidator: (u) => /^[a-zA-Z0-9._-]+$/.test(u),
    }),
  ],
});

export type AuthInstance = typeof auth;
export type AuthSession = typeof auth.$Infer.Session;

