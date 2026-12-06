import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required")
    .default(
      "postgresql://emp_user:change-me-strong-db-password@localhost:5432/employee_platform"
    ),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters")
    .default("development-only-secret-change-in-production-32chars"),
  BETTER_AUTH_URL: z
    .string()
    .url("BETTER_AUTH_URL must be a valid URL")
    .default("http://localhost:5173"),
  TRUSTED_ORIGINS: z
    .string()
    .default("http://localhost:5173,http://localhost:3000"),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
});

function parseEnv() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error(
      "Invalid environment configuration:",
      parsed.error.flatten().fieldErrors
    );
    throw new Error("Invalid environment variables");
  }

  if (
    parsed.data.NODE_ENV === "production" &&
    parsed.data.BETTER_AUTH_SECRET.includes("development-only")
  ) {
    throw new Error(
      "BETTER_AUTH_SECRET must be explicitly set to a strong secret in production"
    );
  }

  return {
    ...parsed.data,
    isProduction: parsed.data.NODE_ENV === "production",
    trustedOriginsList: parsed.data.TRUSTED_ORIGINS.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    corsOriginsList: parsed.data.CORS_ORIGIN.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  };
}

export const env = parseEnv();
export type AppEnv = typeof env;
