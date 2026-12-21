import { useQuery } from "@tanstack/react-query";
import {
  getLatestVMs,
  getVM,
  getVMs,
  getVMsBySearch,
} from "@/api/client";
import type { VmFilters } from "@/api/types";

export function useVMs(
  filters?: VmFilters,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ["vms", filters],
    queryFn: () => getVMs(filters),
    enabled: options?.enabled ?? true,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
}

export function useLatestVMs() {
  return useQuery({
    queryKey: ["vms", { latest: true }],
    queryFn: () => getLatestVMs(200),
    refetchInterval: 30_000,
    staleTime: 10_000,
  });
}

export function useVMLookup(query: string, enabled: boolean) {
  return useQuery({
    queryKey: ["vm-lookup", query],
    queryFn: () => getVMsBySearch(query),
    enabled: enabled && query.length > 0,
    staleTime: 60_000,
    refetchInterval: false,
  });
}

export function useVM(hash: string) {
  return useQuery({
    queryKey: ["vm", hash],
    queryFn: () => getVM(hash),
    refetchInterval: 15_000,
    enabled: hash.length > 0,
  });
}
