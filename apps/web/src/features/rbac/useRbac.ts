import type { DataScope, PermissionEffect } from "@employee-platform/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../services/api";
import {
  ADMIN_ACCOUNTS_QUERY_KEY,
  AUTH_ME_QUERY_KEY,
} from "../auth/useAuth";
import { MEMBERS_QUERY_KEY } from "../organization/useOrganization";

export const PERMISSIONS_QUERY_KEY = ["rbac", "permissions"] as const;
export const ROLES_QUERY_KEY = ["rbac", "roles"] as const;
export const USER_ACCESS_QUERY_KEY = ["rbac", "user-access"] as const;

export function usePermissionsQuery() {
  return useQuery({
    queryKey: PERMISSIONS_QUERY_KEY,
    queryFn: async () => {
      const res = await apiClient.permissions.list();
      return res.data;
    },
    staleTime: 5 * 60_000,
  });
}

export function useRolesQuery() {
  return useQuery({
    queryKey: ROLES_QUERY_KEY,
    queryFn: async () => {
      const res = await apiClient.roles.list();
      return res.data;
    },
  });
}

export function useCreateRoleMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: apiClient.roles.create,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ROLES_QUERY_KEY });
    },
  });
}

export function useUpdateRoleMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: { name?: string; description?: string | null };
    }) => apiClient.roles.update(id, body),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ROLES_QUERY_KEY });
    },
  });
}

export function useDeleteRoleMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.roles.delete(id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ROLES_QUERY_KEY });
    },
  });
}

export function useSetRolePermissionsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      permissions,
    }: {
      id: string;
      permissions: Array<{ permissionKey: string; scope: DataScope }>;
    }) => apiClient.roles.setPermissions(id, permissions),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ROLES_QUERY_KEY });
      await qc.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
      await qc.invalidateQueries({ queryKey: USER_ACCESS_QUERY_KEY });
    },
  });
}

export function useUserAccessQuery(userId: string | null) {
  return useQuery({
    queryKey: [...USER_ACCESS_QUERY_KEY, userId],
    queryFn: async () => {
      if (!userId) throw new Error("User ID required");
      const res = await apiClient.roles.getUserAccess(userId);
      return res.data;
    },
    enabled: Boolean(userId),
  });
}

export function useSetUserRolesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, roleIds }: { userId: string; roleIds: string[] }) =>
      apiClient.roles.setUserRoles(userId, roleIds),
    onSuccess: async (_, vars) => {
      await qc.invalidateQueries({
        queryKey: [...USER_ACCESS_QUERY_KEY, vars.userId],
      });
      await qc.invalidateQueries({ queryKey: ROLES_QUERY_KEY });
      await qc.invalidateQueries({ queryKey: ADMIN_ACCOUNTS_QUERY_KEY });
      await qc.invalidateQueries({ queryKey: MEMBERS_QUERY_KEY });
      await qc.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
    },
  });
}

export function useSetUserPermissionsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      userId,
      overrides,
    }: {
      userId: string;
      overrides: Array<{
        permissionKey: string;
        effect: PermissionEffect;
        scope: DataScope;
      }>;
    }) => apiClient.roles.setUserPermissions(userId, overrides),
    onSuccess: async (_, vars) => {
      await qc.invalidateQueries({
        queryKey: [...USER_ACCESS_QUERY_KEY, vars.userId],
      });
      await qc.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
    },
  });
}
