import type {
  AttendanceCorrectionStatus,
  AttendanceCorrectionType,
  OtPolicyConfig,
} from "@employee-platform/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient as api } from "../../services/api";

export const attendanceKeys = {
  all: ["attendance"] as const,
  today: () => [...attendanceKeys.all, "today"] as const,
  myHistory: (params?: { page?: number; pageSize?: number; from?: string; to?: string }) =>
    [...attendanceKeys.all, "me", params] as const,
  adminRecords: (params?: Record<string, unknown>) =>
    [...attendanceKeys.all, "admin-records", params] as const,
  validationEvents: (params?: { page?: number; pageSize?: number }) =>
    [...attendanceKeys.all, "validation-events", params] as const,
  sites: () => [...attendanceKeys.all, "sites"] as const,
  siteOptions: () => [...attendanceKeys.all, "site-options"] as const,
  myCorrections: (params?: Record<string, unknown>) =>
    [...attendanceKeys.all, "corrections-me", params] as const,
  allCorrections: (params?: Record<string, unknown>) =>
    [...attendanceKeys.all, "corrections-all", params] as const,
  otPolicy: () => [...attendanceKeys.all, "ot-policy"] as const,
};

export function useTodayAttendanceQuery(enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.today(),
    queryFn: async () => (await api.attendance.getToday()).data,
    enabled,
    staleTime: 15_000,
  });
}

export function useMyAttendanceHistoryQuery(params?: {
  page?: number;
  pageSize?: number;
  from?: string;
  to?: string;
}) {
  return useQuery({
    queryKey: attendanceKeys.myHistory(params),
    queryFn: () => api.attendance.listMyHistory(params),
  });
}

export function useCheckInMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      latitude: number;
      longitude: number;
      accuracyMeters: number;
      photo: File;
      idempotencyKey: string;
    }) => {
      const fd = new FormData();
      fd.append("latitude", String(params.latitude));
      fd.append("longitude", String(params.longitude));
      fd.append("accuracyMeters", String(params.accuracyMeters));
      fd.append("idempotencyKey", params.idempotencyKey);
      fd.append("photo", params.photo);
      return (await api.attendance.checkIn(fd, params.idempotencyKey)).data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}

export function useCheckOutMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      latitude: number;
      longitude: number;
      accuracyMeters: number;
      photo: File;
      idempotencyKey: string;
    }) => {
      const fd = new FormData();
      fd.append("latitude", String(params.latitude));
      fd.append("longitude", String(params.longitude));
      fd.append("accuracyMeters", String(params.accuracyMeters));
      fd.append("idempotencyKey", params.idempotencyKey);
      fd.append("photo", params.photo);
      return (await api.attendance.checkOut(fd, params.idempotencyKey)).data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}

export function useAdminAttendanceRecordsQuery(
  params?: {
    page?: number;
    pageSize?: number;
    from?: string;
    to?: string;
    siteId?: string;
    userId?: string;
    search?: string;
  },
  enabled = true
) {
  return useQuery({
    queryKey: attendanceKeys.adminRecords(params),
    queryFn: () => api.attendance.listAll(params),
    enabled,
  });
}

export function useValidationEventsQuery(params?: {
  page?: number;
  pageSize?: number;
}) {
  return useQuery({
    queryKey: attendanceKeys.validationEvents(params),
    queryFn: () => api.attendance.listValidationEvents(params),
  });
}

export function useCompanySitesQuery(enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.sites(),
    queryFn: async () => (await api.attendance.listSites()).data,
    enabled,
  });
}

export function useCreateSiteMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      code: string;
      nameTh: string;
      nameEn: string;
      address?: string | null;
      isActive?: boolean;
    }) => (await api.attendance.createSite(body)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.sites() });
    },
  });
}

export function useUpdateSiteMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      id: string;
      body: {
        nameTh?: string;
        nameEn?: string;
        address?: string | null;
        isActive?: boolean;
      };
    }) => (await api.attendance.updateSite(params.id, params.body)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.sites() });
    },
  });
}

export function useCreateGeofenceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      siteId: string;
      name: string;
      latitude: number;
      longitude: number;
      radiusMeters: number;
      priority?: number;
      isActive?: boolean;
    }) => (await api.attendance.createGeofence(body)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.sites() });
    },
  });
}

export function useUpdateGeofenceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      id: string;
      body: {
        name?: string;
        latitude?: number;
        longitude?: number;
        radiusMeters?: number;
        priority?: number;
        isActive?: boolean;
      };
    }) => (await api.attendance.updateGeofence(params.id, params.body)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.sites() });
    },
  });
}

export function useSiteOptionsQuery(enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.siteOptions(),
    queryFn: async () => (await api.attendance.listSiteOptions()).data,
    enabled,
    staleTime: 60_000,
  });
}

export function useMyCorrectionsQuery(params?: {
  page?: number;
  pageSize?: number;
  status?: AttendanceCorrectionStatus;
}) {
  return useQuery({
    queryKey: attendanceKeys.myCorrections(params),
    queryFn: () => api.attendance.listMyCorrections(params),
  });
}

export function useAllCorrectionsQuery(
  params?: {
    page?: number;
    pageSize?: number;
    status?: AttendanceCorrectionStatus;
    userId?: string;
    from?: string;
    to?: string;
  },
  enabled = true
) {
  return useQuery({
    queryKey: attendanceKeys.allCorrections(params),
    queryFn: () => api.attendance.listAllCorrections(params),
    enabled,
  });
}

export function useCreateCorrectionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      workDate: string;
      correctionType: AttendanceCorrectionType;
      requestedCheckInTime?: string | null;
      requestedCheckOutTime?: string | null;
      requestedSiteId?: string | null;
      reason: string;
    }) => (await api.attendance.createCorrection(body)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}

export function useCancelCorrectionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      (await api.attendance.cancelCorrection(id)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}

export function useApproveCorrectionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: { id: string; comment?: string }) =>
      (await api.attendance.approveCorrection(params.id, { comment: params.comment }))
        .data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}

export function useRejectCorrectionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: { id: string; comment: string }) =>
      (await api.attendance.rejectCorrection(params.id, { comment: params.comment }))
        .data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}

export function useOtPolicyQuery(enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.otPolicy(),
    queryFn: async () => (await api.attendance.getOtPolicy()).data,
    enabled,
    staleTime: 60_000,
  });
}

export function useUpdateOtPolicyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: OtPolicyConfig) =>
      (await api.attendance.updateOtPolicy(body)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}

export function useVerifyOtReviewMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: { attendanceRecordId: string; note?: string }) =>
      (
        await api.attendance.verifyOtReview(params.attendanceRecordId, {
          note: params.note,
        })
      ).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}

export function useAdjustOtReviewMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      attendanceRecordId: string;
      approvedOt15Minutes: number;
      approvedHolidayBaseMinutes: number;
      approvedHolidayOt3Minutes: number;
      note: string;
    }) =>
      (
        await api.attendance.adjustOtReview(params.attendanceRecordId, {
          approvedOt15Minutes: params.approvedOt15Minutes,
          approvedHolidayBaseMinutes: params.approvedHolidayBaseMinutes,
          approvedHolidayOt3Minutes: params.approvedHolidayOt3Minutes,
          note: params.note,
        })
      ).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}
