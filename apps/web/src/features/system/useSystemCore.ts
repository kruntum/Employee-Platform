import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../services/api";

export const DASHBOARD_QUERY_KEY = ["system", "dashboard"] as const;
export const AUDIT_LOGS_QUERY_KEY = ["system", "audit-logs"] as const;
export const NOTIFICATIONS_QUERY_KEY = ["system", "notifications"] as const;
export const SETTINGS_QUERY_KEY = ["system", "settings"] as const;

export function useDashboardSummaryQuery() {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEY,
    queryFn: async () => {
      const res = await apiClient.dashboard.summary();
      return res.data;
    },
  });
}

export function useAuditLogsQuery(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  resourceType?: string;
  from?: string;
  to?: string;
}) {
  return useQuery({
    queryKey: [...AUDIT_LOGS_QUERY_KEY, params],
    queryFn: () => apiClient.auditLogs.list(params),
  });
}

export function useNotificationsQuery(limit = 20) {
  return useQuery({
    queryKey: [...NOTIFICATIONS_QUERY_KEY, limit],
    queryFn: async () => {
      const res = await apiClient.notifications.list(limit);
      return res.data;
    },
    refetchInterval: 60_000,
  });
}

export function useMarkNotificationReadMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.notifications.markRead(id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
      await qc.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEY });
    },
  });
}

export function useMarkAllNotificationsReadMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.notifications.markAllRead(),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
      await qc.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEY });
    },
  });
}

export function useBroadcastNotificationMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: apiClient.notifications.broadcast,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
      await qc.invalidateQueries({ queryKey: AUDIT_LOGS_QUERY_KEY });
      await qc.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEY });
    },
  });
}

export function useSystemSettingsQuery() {
  return useQuery({
    queryKey: SETTINGS_QUERY_KEY,
    queryFn: async () => {
      const res = await apiClient.settings.get();
      return res.data;
    },
  });
}

export function useUpdateSystemSettingsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: apiClient.settings.update,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: SETTINGS_QUERY_KEY });
      await qc.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEY });
      await qc.invalidateQueries({ queryKey: AUDIT_LOGS_QUERY_KEY });
    },
  });
}
