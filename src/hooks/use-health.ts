import { useQuery } from "@tanstack/react-query";
import { checkHealth } from "@/api/client";
import { withPendingLoading } from "@/lib/query";

export function useHealth() {
  return withPendingLoading(
    useQuery({
      queryKey: ["health"],
      queryFn: checkHealth,
      refetchInterval: 30_000,
    }),
  );
}
