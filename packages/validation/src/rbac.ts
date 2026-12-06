import { DATA_SCOPES } from "@employee-platform/shared";
import { z } from "zod";
import { uuidSchema } from "./common";

export const dataScopeSchema = z.enum(DATA_SCOPES);
export const permissionEffectSchema = z.enum(["ALLOW", "DENY"]);

export const rolePermissionInputSchema = z.object({
  permissionKey: z.string().trim().min(1).max(100),
  scope: dataScopeSchema.default("all"),
});

export const createRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Role code must be at least 2 characters")
    .max(64)
    .regex(
      /^[A-Za-z0-9_]+$/,
      "Role code may only contain letters, numbers, and underscores"
    ),
  name: z.string().trim().min(2, "Role name is required").max(120),
  description: z.string().trim().max(500).nullable().optional(),
  permissions: z.array(rolePermissionInputSchema).optional().default([]),
});
export type CreateRoleInput = z.infer<typeof createRoleSchema>;

export const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
});
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;

export const setRolePermissionsSchema = z.object({
  permissions: z.array(rolePermissionInputSchema),
});
export type SetRolePermissionsInput = z.infer<typeof setRolePermissionsSchema>;

export const setUserRolesSchema = z.object({
  roleIds: z.array(uuidSchema).min(1, "User must have at least one role"),
});
export type SetUserRolesInput = z.infer<typeof setUserRolesSchema>;

export const userPermissionOverrideInputSchema = z.object({
  permissionKey: z.string().trim().min(1).max(100),
  effect: permissionEffectSchema.default("ALLOW"),
  scope: dataScopeSchema.default("all"),
});

export const setUserPermissionsSchema = z.object({
  overrides: z.array(userPermissionOverrideInputSchema),
});
export type SetUserPermissionsInput = z.infer<typeof setUserPermissionsSchema>;
