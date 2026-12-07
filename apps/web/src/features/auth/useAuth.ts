import { ApiClientError } from "@employee-platform/api-client";
import type { PermissionKey } from "@employee-platform/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../services/api";
import { authClient } from "../../services/auth-client";

export const AUTH_ME_QUERY_KEY = ["auth", "me"] as const;
export const MY_SESSIONS_QUERY_KEY = ["auth", "sessions"] as const;
export const ADMIN_ACCOUNTS_QUERY_KEY = ["admin", "accounts"] as const;

export function useCurrentUserQuery() {
  return useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: async () => {
      try {
        const res = await apiClient.me.get();
        return res.data;
      } catch (err) {
        if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 60_000,
  });
}

export function useHasPermission(permission: PermissionKey): boolean {
  const { data } = useCurrentUserQuery();
  if (!data) return false;
  if (data.user.roles.some((r) => r.code === "SUPER_ADMIN")) return true;
  return data.user.permissions.includes(permission);
}

export function useLoginMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      username: string;
      password: string;
      rememberMe?: boolean;
    }) => {
      const result = await authClient.signIn.username({
        username: input.username.trim(),
        password: input.password,
        rememberMe: input.rememberMe ?? true,
      });

      if (result.error) {
        throw new Error(
          result.error.message || "Invalid username or password"
        );
      }

      return result.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      await authClient.signOut();
    },
    onSettled: () => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
      queryClient.removeQueries({ queryKey: MY_SESSIONS_QUERY_KEY });
      queryClient.removeQueries({ queryKey: ADMIN_ACCOUNTS_QUERY_KEY });
    },
  });
}

export function useMySessionsQuery() {
  return useQuery({
    queryKey: MY_SESSIONS_QUERY_KEY,
    queryFn: async () => {
      const res = await apiClient.me.listSessions();
      return res.data;
    },
  });
}

export function useRevokeMySessionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (sessionId: string) => {
      const res = await apiClient.me.revokeSession(sessionId);
      return res.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: MY_SESSIONS_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
    },
  });
}

export function useAdminAccountsQuery(params: {
  page: number;
  pageSize: number;
  search?: string;
}) {
  return useQuery({
    queryKey: [...ADMIN_ACCOUNTS_QUERY_KEY, params],
    queryFn: () => apiClient.adminAccounts.list(params),
  });
}

export function useCreateAccountMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: {
      username: string;
      name: string;
      email: string;
      password: string;
      roleCodes: string[];
    }) => apiClient.adminAccounts.create(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ADMIN_ACCOUNTS_QUERY_KEY,
      });
    },
  });
}

export function useUpdateAccountMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: {
        username?: string;
        name?: string;
        email?: string;
        isActive?: boolean;
        password?: string;
      };
    }) => apiClient.adminAccounts.update(id, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ADMIN_ACCOUNTS_QUERY_KEY,
      });
      await queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
    },
  });
}

export function useRevokeAccountSessionsMutation() {
  return useMutation({
    mutationFn: (id: string) => apiClient.adminAccounts.revokeSessions(id),
  });
}

export function useChangePasswordMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      currentPassword: string;
      newPassword: string;
      revokeOtherSessions?: boolean;
    }) => {
      const result = await authClient.changePassword({
        currentPassword: input.currentPassword,
        newPassword: input.newPassword,
        revokeOtherSessions: input.revokeOtherSessions ?? true,
      });

      if (result.error) {
        throw new Error(
          result.error.message || "Failed to change password"
        );
      }

      return result.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: MY_SESSIONS_QUERY_KEY });
    },
  });
}
