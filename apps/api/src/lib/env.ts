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
  SESSION_EXPIRES_IN_SECONDS: z.coerce
    .number()
    .int()
    .min(3600)
    .max(60 * 60 * 24 * 90)
    .default(60 * 60 * 24 * 30), // 30 days
  SESSION_UPDATE_AGE_SECONDS: z.coerce
    .number()
    .int()
    .min(300)
    .max(60 * 60 * 24 * 7)
    .default(60 * 60 * 24), // 24 hours
  MINIO_ENDPOINT: z
    .string()
    .url("MINIO_ENDPOINT must be a valid URL")
    .default("http://127.0.0.1:9000"),
  MINIO_REGION: z.string().min(1).default("ap-southeast-1"),
  MINIO_ACCESS_KEY: z.string().min(1).default("emp_minio_dev"),
  MINIO_SECRET_KEY: z
    .string()
    .min(8)
    .default("change-me-strong-minio-password"),
  MINIO_BUCKET: z.string().min(1).default("employee-private"),
  ATTENDANCE_RETENTION_DAYS: z.coerce
    .number()
    .int()
    .min(30)
    .max(3650)
    .default(365),
  ORS_API_KEY: z.string().trim().optional(),
  ORS_API_BASE_URL: z
    .string()
    .trim()
    .url()
    .default("https://api.openrouteservice.org/v2/directions/driving-car/geojson"),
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

  if (
    parsed.data.NODE_ENV === "production" &&
    (parsed.data.MINIO_ACCESS_KEY === "emp_minio_dev" ||
      parsed.data.MINIO_SECRET_KEY.includes("change-me"))
  ) {
    throw new Error(
      "MINIO_ACCESS_KEY and MINIO_SECRET_KEY must be explicitly set to strong credentials in production"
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
