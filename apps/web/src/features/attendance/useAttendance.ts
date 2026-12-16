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

export function useCompanySitesQuery() {
  return useQuery({
    queryKey: attendanceKeys.sites(),
    queryFn: async () => (await api.attendance.listSites()).data,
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
