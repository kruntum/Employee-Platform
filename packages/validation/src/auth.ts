import { z } from "zod";
import { passwordSchema, usernameSchema } from "./common";

export const loginSchema = z.object({
  username: usernameSchema,
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean().optional().default(true),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const createAccountSchema = z.object({
  username: usernameSchema,
  name: z.string().trim().min(1, "Full name is required").max(120),
  email: z.string().trim().email("Invalid email address").max(255),
  password: passwordSchema,
  roleCodes: z
    .array(z.string().trim().min(1).max(64))
    .min(1, "At least one role is required")
    .default(["STAFF"]),
});

export type CreateAccountInput = z.infer<typeof createAccountSchema>;

export const updateAccountSchema = z.object({
  username: usernameSchema.optional(),
  name: z.string().trim().min(1).max(120).optional(),
  email: z.string().trim().email("Invalid email address").max(255).optional(),
  isActive: z.boolean().optional(),
  password: passwordSchema.optional(),
});

export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
