import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../../services/api";

export function useHealthQuery() {
  return useQuery({
    queryKey: ["system", "health"],
    queryFn: async () => {
      const res = await apiClient.health.check();
      return res.data;
    },
    retry: 1,
    refetchOnWindowFocus: false,
  });
}
