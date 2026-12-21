import { useQuery } from "@tanstack/react-query";
import { getNodeState } from "@/api/client";
import { withPendingLoading } from "@/lib/query";

export function useNodeState() {
  return withPendingLoading(
    useQuery({
      queryKey: ["node-state"],
      queryFn: () => getNodeState(),
      staleTime: 60_000,
      refetchInterval: 60_000,
    }),
  );
}
