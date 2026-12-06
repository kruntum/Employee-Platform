import type { EmploymentStatus } from "@employee-platform/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../services/api";

export const DEPARTMENTS_QUERY_KEY = ["departments"] as const;
export const POSITIONS_QUERY_KEY = ["positions"] as const;
export const MEMBERS_QUERY_KEY = ["members"] as const;

// ---- Departments ----
export function useDepartmentsQuery(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  isActive?: boolean;
}) {
  return useQuery({
    queryKey: [...DEPARTMENTS_QUERY_KEY, params],
    queryFn: () => apiClient.departments.list(params),
  });
}

export function useCreateDepartmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      code: string;
      name: string;
      description?: string | null;
      isActive?: boolean;
    }) => apiClient.departments.create(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: DEPARTMENTS_QUERY_KEY });
    },
  });
}

export function useUpdateDepartmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: {
        code?: string;
        name?: string;
        description?: string | null;
        isActive?: boolean;
      };
    }) => apiClient.departments.update(id, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: DEPARTMENTS_QUERY_KEY });
    },
  });
}

export function useDeleteDepartmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.departments.delete(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: DEPARTMENTS_QUERY_KEY });
    },
  });
}

// ---- Positions ----
export function usePositionsQuery(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  isActive?: boolean;
}) {
  return useQuery({
    queryKey: [...POSITIONS_QUERY_KEY, params],
    queryFn: () => apiClient.positions.list(params),
  });
}

export function useCreatePositionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      code: string;
      name: string;
      description?: string | null;
      isActive?: boolean;
    }) => apiClient.positions.create(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: POSITIONS_QUERY_KEY });
    },
  });
}

export function useUpdatePositionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: {
        code?: string;
        name?: string;
        description?: string | null;
        isActive?: boolean;
      };
    }) => apiClient.positions.update(id, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: POSITIONS_QUERY_KEY });
    },
  });
}

export function useDeletePositionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.positions.delete(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: POSITIONS_QUERY_KEY });
    },
  });
}

// ---- Employees / Members ----
export function useMembersQuery(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  departmentId?: string;
  positionId?: string;
  employmentStatus?: EmploymentStatus;
  isActive?: boolean;
}) {
  return useQuery({
    queryKey: [...MEMBERS_QUERY_KEY, params],
    queryFn: () => apiClient.members.list(params),
  });
}

export function useMemberQuery(id: string | undefined) {
  return useQuery({
    queryKey: [...MEMBERS_QUERY_KEY, "detail", id],
    queryFn: async () => {
      if (!id) throw new Error("Missing employee ID");
      const res = await apiClient.members.get(id);
      return res.data;
    },
    enabled: Boolean(id),
  });
}

export function useCreateMemberMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Parameters<typeof apiClient.members.create>[0]) =>
      apiClient.members.create(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: MEMBERS_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: DEPARTMENTS_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: POSITIONS_QUERY_KEY });
    },
  });
}

export function useUpdateMemberMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: Parameters<typeof apiClient.members.update>[1];
    }) => apiClient.members.update(id, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: MEMBERS_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: DEPARTMENTS_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: POSITIONS_QUERY_KEY });
    },
  });
}

export function useOffboardMemberMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: Parameters<typeof apiClient.members.offboard>[1];
    }) => apiClient.members.offboard(id, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: MEMBERS_QUERY_KEY });
    },
  });
}
