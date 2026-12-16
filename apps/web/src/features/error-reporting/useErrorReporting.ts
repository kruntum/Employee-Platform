import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../services/api";

export const ERROR_DOC_TYPES_KEY = ["error-reporting", "document-types"] as const;
export const ERROR_COST_TYPES_KEY = ["error-reporting", "cost-types"] as const;
export const EXPORT_JOBS_KEY = ["error-reporting", "export-jobs"] as const;
export const ERROR_REPORTS_KEY = ["error-reporting", "reports"] as const;
export const ERROR_ANALYTICS_KEY = ["error-reporting", "analytics"] as const;

export function useErrorDocumentTypesQuery() {
  return useQuery({
    queryKey: ERROR_DOC_TYPES_KEY,
    queryFn: async () => (await apiClient.errorReporting.listDocumentTypes()).data,
  });
}

export function useCreateErrorDocumentTypeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      body: Parameters<typeof apiClient.errorReporting.createDocumentType>[0]
    ) => apiClient.errorReporting.createDocumentType(body),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ERROR_DOC_TYPES_KEY });
    },
  });
}

export function useUpdateErrorDocumentTypeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: Parameters<typeof apiClient.errorReporting.updateDocumentType>[1];
    }) => apiClient.errorReporting.updateDocumentType(id, body),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ERROR_DOC_TYPES_KEY });
    },
  });
}

export function useErrorCostTypesQuery() {
  return useQuery({
    queryKey: ERROR_COST_TYPES_KEY,
    queryFn: async () => (await apiClient.errorReporting.listCostTypes()).data,
  });
}

export function useCreateErrorCostTypeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      body: Parameters<typeof apiClient.errorReporting.createCostType>[0]
    ) => apiClient.errorReporting.createCostType(body),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ERROR_COST_TYPES_KEY });
    },
  });
}

export function useUpdateErrorCostTypeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: Parameters<typeof apiClient.errorReporting.updateCostType>[1];
    }) => apiClient.errorReporting.updateCostType(id, body),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ERROR_COST_TYPES_KEY });
    },
  });
}

export function useExportJobsQuery(
  params?: Parameters<typeof apiClient.errorReporting.listExportJobs>[0],
  enabled = true
) {
  return useQuery({
    queryKey: [...EXPORT_JOBS_KEY, params ?? {}],
    queryFn: () => apiClient.errorReporting.listExportJobs(params),
    enabled,
  });
}

export function useCreateExportJobMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      body: Parameters<typeof apiClient.errorReporting.createExportJob>[0]
    ) => apiClient.errorReporting.createExportJob(body),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: EXPORT_JOBS_KEY });
      await qc.invalidateQueries({ queryKey: ERROR_ANALYTICS_KEY });
    },
  });
}

export function useUpdateExportJobMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: Parameters<typeof apiClient.errorReporting.updateExportJob>[1];
    }) => apiClient.errorReporting.updateExportJob(id, body),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: EXPORT_JOBS_KEY });
      await qc.invalidateQueries({ queryKey: ERROR_REPORTS_KEY });
      await qc.invalidateQueries({ queryKey: ERROR_ANALYTICS_KEY });
    },
  });
}

export function useErrorReportsQuery(
  params?: Parameters<typeof apiClient.errorReporting.listReports>[0]
) {
  return useQuery({
    queryKey: [...ERROR_REPORTS_KEY, params ?? {}],
    queryFn: () => apiClient.errorReporting.listReports(params),
  });
}

export function useErrorReportDetailQuery(id: string | null) {
  return useQuery({
    queryKey: [...ERROR_REPORTS_KEY, "detail", id],
    queryFn: async () => {
      if (!id) throw new Error("Missing report ID");
      return (await apiClient.errorReporting.getReport(id)).data;
    },
    enabled: Boolean(id),
  });
}

export function useDuplicateCheckQuery(
  params: { invoiceNo: string; containerNo?: string; excludeId?: string } | null
) {
  return useQuery({
    queryKey: ["error-reporting", "duplicate-check", params],
    queryFn: async () => {
      if (!params || !params.invoiceNo.trim()) {
        return { hasDuplicates: false, matches: [] };
      }
      return (await apiClient.errorReporting.checkDuplicate(params)).data;
    },
    enabled: Boolean(params?.invoiceNo.trim()),
  });
}

export function useCreateErrorReportMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      body: Parameters<typeof apiClient.errorReporting.createReport>[0]
    ) => apiClient.errorReporting.createReport(body),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ERROR_REPORTS_KEY });
      await qc.invalidateQueries({ queryKey: ERROR_ANALYTICS_KEY });
    },
  });
}

export function useUpdateErrorReportMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: Parameters<typeof apiClient.errorReporting.updateReport>[1];
    }) => apiClient.errorReporting.updateReport(id, body),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ERROR_REPORTS_KEY });
      await qc.invalidateQueries({ queryKey: ERROR_ANALYTICS_KEY });
    },
  });
}

export function useDeleteErrorReportMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.errorReporting.deleteReport(id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ERROR_REPORTS_KEY });
      await qc.invalidateQueries({ queryKey: ERROR_ANALYTICS_KEY });
    },
  });
}

export function useErrorAnalyticsQuery(
  params?: Parameters<typeof apiClient.errorReporting.getAnalytics>[0]
) {
  return useQuery({
    queryKey: [...ERROR_ANALYTICS_KEY, params ?? {}],
    queryFn: async () =>
      (await apiClient.errorReporting.getAnalytics(params)).data,
  });
}

export function usePreviewErrorImportMutation() {
  return useMutation({
    mutationFn: (body: unknown) => apiClient.errorReporting.previewImport(body),
  });
}

export function useCommitErrorImportMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: unknown) => apiClient.errorReporting.commitImport(body),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: EXPORT_JOBS_KEY });
      await qc.invalidateQueries({ queryKey: ERROR_REPORTS_KEY });
      await qc.invalidateQueries({ queryKey: ERROR_ANALYTICS_KEY });
    },
  });
}
