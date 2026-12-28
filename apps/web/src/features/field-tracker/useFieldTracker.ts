import type { FieldRoutePreference } from "@employee-platform/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient as api } from "../../services/api";

export const fieldTrackerKeys = {
  all: ["field-tracker"] as const,
  jobTypes: (includeInactive = false) =>
    [...fieldTrackerKeys.all, "job-types", includeInactive] as const,
  activeJob: () => [...fieldTrackerKeys.all, "active-job"] as const,
  jobs: (params?: { userId?: string; date?: string; from?: string; to?: string }) =>
    [...fieldTrackerKeys.all, "jobs", params] as const,
};

export function useFieldJobTypesQuery(includeInactive = false, enabled = true) {
  return useQuery({
    queryKey: fieldTrackerKeys.jobTypes(includeInactive),
    queryFn: async () => (await api.fieldTracker.listJobTypes(includeInactive)).data,
    enabled,
    staleTime: 60_000,
  });
}

export function useCreateFieldJobTypeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { name: string; color: string; sortOrder?: number }) =>
      (await api.fieldTracker.createJobType(body)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: fieldTrackerKeys.all });
    },
  });
}

export function useUpdateFieldJobTypeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      id: string;
      body: { name?: string; color?: string; sortOrder?: number; isActive?: boolean };
    }) => (await api.fieldTracker.updateJobType(params.id, params.body)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: fieldTrackerKeys.all });
    },
  });
}

export function useDeleteFieldJobTypeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      (await api.fieldTracker.deleteJobType(id)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: fieldTrackerKeys.all });
    },
  });
}

export function useActiveFieldJobQuery(enabled = true) {
  return useQuery({
    queryKey: fieldTrackerKeys.activeJob(),
    queryFn: async () => (await api.fieldTracker.getActiveJob()).data,
    enabled,
    staleTime: 10_000,
  });
}

export function useFieldJobsQuery(
  params?: { userId?: string; date?: string; from?: string; to?: string },
  enabled = true
) {
  return useQuery({
    queryKey: fieldTrackerKeys.jobs(params),
    queryFn: async () => (await api.fieldTracker.listJobs(params)).data,
    enabled,
  });
}

interface FieldPhotoSubmitParams {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  photo: File;
  idempotencyKey: string;
  note?: string;
  jobTypeId?: string | null;
}

function buildFieldFormData(params: FieldPhotoSubmitParams): FormData {
  const fd = new FormData();
  fd.append("latitude", String(params.latitude));
  fd.append("longitude", String(params.longitude));
  fd.append("accuracyMeters", String(params.accuracyMeters));
  fd.append("idempotencyKey", params.idempotencyKey);
  if (params.note) fd.append("note", params.note);
  if (params.jobTypeId) fd.append("jobTypeId", params.jobTypeId);
  fd.append("photo", params.photo);
  return fd;
}

export function useStartFieldJobMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: FieldPhotoSubmitParams) =>
      (
        await api.fieldTracker.startJob(
          buildFieldFormData(params),
          params.idempotencyKey
        )
      ).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: fieldTrackerKeys.all });
    },
  });
}

export function useAddFieldCheckpointMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: FieldPhotoSubmitParams & { jobId: string }) =>
      (
        await api.fieldTracker.addCheckpoint(
          params.jobId,
          buildFieldFormData(params),
          params.idempotencyKey
        )
      ).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: fieldTrackerKeys.all });
    },
  });
}

export function useEndFieldJobMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: FieldPhotoSubmitParams & { jobId: string }) =>
      (
        await api.fieldTracker.endJob(
          params.jobId,
          buildFieldFormData(params),
          params.idempotencyKey
        )
      ).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: fieldTrackerKeys.all });
    },
  });
}

export function useForceEndFieldJobMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      jobId: string;
      endedAt: string;
      reason?: string;
    }) =>
      (
        await api.fieldTracker.forceEndJob(params.jobId, {
          endedAt: params.endedAt,
          reason: params.reason,
        })
      ).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: fieldTrackerKeys.all });
    },
  });
}

export async function fetchRouteGeometry(
  coordinates: Array<[number, number]>,
  preference: FieldRoutePreference
) {
  return (await api.fieldTracker.getRouteGeometry({ coordinates, preference })).data;
}
