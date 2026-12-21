import { useQuery } from "@tanstack/react-query";
import { getNode, getNodes } from "@/api/client";
import type { NodeFilters } from "@/api/types";
import { withPendingLoading } from "@/lib/query";

export function useNodes(filters?: NodeFilters) {
  return withPendingLoading(
    useQuery({
      queryKey: ["nodes", filters],
      queryFn: () => getNodes(filters),
      refetchInterval: 30_000,
    }),
  );
}

export function useNode(hash: string) {
  const enabled = hash.length > 0;
  return withPendingLoading(
    useQuery({
      queryKey: ["node", hash],
      queryFn: () => getNode(hash),
      refetchInterval: 15_000,
      enabled,
    }),
    enabled,
  );
}
