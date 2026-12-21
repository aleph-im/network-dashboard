import { useQuery } from "@tanstack/react-query";
import {
  getLatestVMs,
  getVM,
  getVMs,
  getVMsBySearch,
} from "@/api/client";
import type { VmFilters } from "@/api/types";
import { withPendingLoading } from "@/lib/query";

export function useVMs(
  filters?: VmFilters,
  options?: { enabled?: boolean },
) {
  const enabled = options?.enabled ?? true;
  return withPendingLoading(
    useQuery({
      queryKey: ["vms", filters],
      queryFn: () => getVMs(filters),
      enabled,
      refetchInterval: 60_000,
      staleTime: 30_000,
    }),
    enabled,
  );
}

export function useLatestVMs() {
  return withPendingLoading(
    useQuery({
      queryKey: ["vms", { latest: true }],
      queryFn: () => getLatestVMs(200),
      refetchInterval: 30_000,
      staleTime: 10_000,
    }),
  );
}

export function useVMLookup(query: string, enabled: boolean) {
  return withPendingLoading(
    useQuery({
      queryKey: ["vm-lookup", query],
      queryFn: () => getVMsBySearch(query),
      enabled: enabled && query.length > 0,
      staleTime: 60_000,
      refetchInterval: false,
    }),
    enabled,
  );
}

export function useVM(hash: string) {
  const enabled = hash.length > 0;
  return withPendingLoading(
    useQuery({
      queryKey: ["vm", hash],
      queryFn: () => getVM(hash),
      refetchInterval: 15_000,
      enabled,
    }),
    enabled,
  );
}
