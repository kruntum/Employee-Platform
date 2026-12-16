import type { LeaveRequestStatus } from "@employee-platform/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../services/api";

export const leaveKeys = {
  all: ["leave"] as const,
  types: (includeInactive?: boolean) =>
    [...leaveKeys.all, "types", includeInactive] as const,
  holidays: (year?: number) => [...leaveKeys.all, "holidays", year] as const,
  blackouts: () => [...leaveKeys.all, "blackouts"] as const,
  myBalances: (year?: number) => [...leaveKeys.all, "my-balances", year] as const,
  balances: (params?: Record<string, unknown>) =>
    [...leaveKeys.all, "balances", params] as const,
  adjustments: (balanceId: string) =>
    [...leaveKeys.all, "adjustments", balanceId] as const,
  colleagues: () => [...leaveKeys.all, "colleagues"] as const,
  requests: (params?: Record<string, unknown>) =>
    [...leaveKeys.all, "requests", params] as const,
  overlay: (params: { userId: string; from: string; to: string }) =>
    [...leaveKeys.all, "overlay", params] as const,
  reportSummary: (params: Record<string, unknown>) =>
    [...leaveKeys.all, "report-summary", params] as const,
};

export function useLeaveTypesQuery(includeInactive = false) {
  return useQuery({
    queryKey: leaveKeys.types(includeInactive),
    queryFn: async () => (await apiClient.leave.listTypes(includeInactive)).data,
  });
}

export function useCompanyHolidaysQuery(year?: number) {
  return useQuery({
    queryKey: leaveKeys.holidays(year),
    queryFn: async () => (await apiClient.leave.listHolidays(year)).data,
  });
}

export function useLeaveBlackoutsQuery() {
  return useQuery({
    queryKey: leaveKeys.blackouts(),
    queryFn: async () => (await apiClient.leave.listBlackouts()).data,
  });
}

export function useMyLeaveBalancesQuery(year?: number) {
  return useQuery({
    queryKey: leaveKeys.myBalances(year),
    queryFn: async () => (await apiClient.leave.listMyBalances(year)).data,
  });
}

export function useLeaveBalancesQuery(
  params?: { year?: number; departmentId?: string; userId?: string },
  enabled = true
) {
  return useQuery({
    queryKey: leaveKeys.balances(params),
    queryFn: async () => (await apiClient.leave.listBalances(params)).data,
    enabled,
  });
}

export function useLeaveBalanceAdjustmentsQuery(
  balanceId: string | null,
  enabled = true
) {
  return useQuery({
    queryKey: leaveKeys.adjustments(balanceId ?? ""),
    queryFn: async () =>
      (await apiClient.leave.listBalanceAdjustments(balanceId!)).data,
    enabled: enabled && Boolean(balanceId),
  });
}

export function useLeaveColleaguesQuery(enabled = true) {
  return useQuery({
    queryKey: leaveKeys.colleagues(),
    queryFn: async () => (await apiClient.leave.listColleagues()).data,
    enabled,
  });
}

export function useLeaveRequestsQuery(
  params?: {
    page?: number;
    pageSize?: number;
    status?: LeaveRequestStatus;
    userId?: string;
    departmentId?: string;
    leaveTypeId?: string;
    from?: string;
    to?: string;
    scope?: "own" | "team" | "all";
  },
  enabled = true
) {
  return useQuery({
    queryKey: leaveKeys.requests(params),
    queryFn: () => apiClient.leave.listRequests(params),
    enabled,
  });
}

export function useApprovedLeaveOverlayQuery(
  params: { userId?: string; from: string; to: string },
  enabled = true
) {
  return useQuery({
    queryKey: leaveKeys.overlay({
      userId: params.userId ?? "",
      from: params.from,
      to: params.to,
    }),
    queryFn: async () =>
      (
        await apiClient.leave.getApprovedOverlay({
          userId: params.userId!,
          from: params.from,
          to: params.to,
        })
      ).data,
    enabled: enabled && Boolean(params.userId),
  });
}

export function useLeaveReportSummaryQuery(
  params: { from: string; to: string; year?: number; departmentId?: string },
  enabled = true
) {
  return useQuery({
    queryKey: leaveKeys.reportSummary(params),
    queryFn: async () => (await apiClient.leave.getReportSummary(params)).data,
    enabled: enabled && Boolean(params.from) && Boolean(params.to),
  });
}

export function usePreviewLeaveDurationMutation() {
  return useMutation({
    mutationFn: async (body: {
      leaveTypeId: string;
      durationType: "FULL_DAY" | "HALF_DAY" | "HOURLY";
      startDate: string;
      endDate: string;
      halfDayPeriod?: "MORNING" | "AFTERNOON" | null;
      startTime?: string | null;
      endTime?: string | null;
    }) => (await apiClient.leave.previewDuration(body)).data,
  });
}

export function useCreateLeaveRequestMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      body: Parameters<typeof apiClient.leave.createRequest>[0];
      attachmentFile?: File | null;
    }) => {
      const created = (await apiClient.leave.createRequest(params.body)).data;
      if (params.attachmentFile) {
        await apiClient.leave.uploadAttachment(created.id, params.attachmentFile);
      }
      return created;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: leaveKeys.all });
    },
  });
}

export function useApproveLeaveMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: { id: string; comment?: string }) =>
      (await apiClient.leave.approveRequest(params.id, params.comment)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: leaveKeys.all });
    },
  });
}

export function useRejectLeaveMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: { id: string; comment: string }) =>
      (await apiClient.leave.rejectRequest(params.id, params.comment)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: leaveKeys.all });
    },
  });
}

export function useCancelLeaveMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: { id: string; comment?: string }) =>
      (await apiClient.leave.cancelRequest(params.id, params.comment)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: leaveKeys.all });
    },
  });
}

export function useAllocateLeaveBalancesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      year: number;
      leaveTypeId: string;
      entitledDays: number;
      userIds?: string[];
      reason: string;
    }) => (await apiClient.leave.allocateBalances(body)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: leaveKeys.all });
    },
  });
}

export function useAdjustLeaveBalanceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      balanceId: string;
      deltaDays: number;
      reason: string;
    }) =>
      (
        await apiClient.leave.adjustBalance(params.balanceId, {
          deltaDays: params.deltaDays,
          reason: params.reason,
        })
      ).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: leaveKeys.all });
    },
  });
}

export function useCreateHolidayMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      holidayDate: string;
      nameTh: string;
      nameEn: string;
    }) => (await apiClient.leave.createHoliday(body)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: leaveKeys.all });
    },
  });
}

export function useDeleteHolidayMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      (await apiClient.leave.deleteHoliday(id)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: leaveKeys.all });
    },
  });
}

export function useCreateBlackoutMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      (await apiClient.leave.createBlackout(body)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: leaveKeys.all });
    },
  });
}

export function useDeleteBlackoutMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      (await apiClient.leave.deleteBlackout(id)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: leaveKeys.all });
    },
  });
}

export function useUpdateLeaveTypeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: { id: string; body: Record<string, unknown> }) =>
      (await apiClient.leave.updateType(params.id, params.body)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: leaveKeys.all });
    },
  });
}
