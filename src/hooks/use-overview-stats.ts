import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getStats } from "@/api/client";
import { useNodes } from "@/hooks/use-nodes";
import { useVMs } from "@/hooks/use-vms";
import { DEFAULT_RETENTION } from "@/lib/filters";
import type { OverviewStats } from "@/api/types";

/**
 * Overview headline stats composed from the shared node/VM caches plus the
 * cheap `/stats` call. Reuses the same `useNodes()` and 7d-bounded `useVMs()`
 * queries as the rest of the app, so Overview no longer triggers duplicate
 * full-fleet fan-outs alongside Top Nodes / Latest VMs.
 */
export function useOverviewStats() {
  const statsQuery = useQuery({
    queryKey: ["stats"],
    queryFn: getStats,
    refetchInterval: 30_000,
    placeholderData: keepPreviousData,
  });
  const nodesQuery = useNodes();
  const vmsQuery = useVMs({ retention: DEFAULT_RETENTION });

  const data = useMemo<OverviewStats | undefined>(() => {
    const stats = statsQuery.data;
    const nodes = nodesQuery.data;
    const vms = vmsQuery.data;
    if (!stats && !nodes && !vms) return undefined;

    return {
      // /stats.total_nodes counts every removed node ever; use the retained
      // list when it is available so the headline matches /nodes.
      totalNodes: nodes ? nodes.length : (stats?.total_nodes ?? 0),
      healthyNodes: stats?.healthy_nodes ?? 0,
      unreachableNodes: (nodes ?? []).filter(
        (n) => n.status === "unreachable",
      ).length,
      unknownNodes: (nodes ?? []).filter((n) => n.status === "unknown")
        .length,
      removedNodes: (nodes ?? []).filter((n) => n.status === "removed")
        .length,
      // Retention-window count when the VM list is available (Decision
      // #110); all-time total from /stats when it failed, so the headline
      // never collapses to 0 on a transient error.
      totalVMs: vms ? vms.length : (stats?.total_vms ?? 0),
      dispatchedVMs: (vms ?? []).filter((v) => v.status === "dispatched")
        .length,
      missingVMs: (vms ?? []).filter((v) => v.status === "missing").length,
      unschedulableVMs: (vms ?? []).filter(
        (v) => v.status === "unschedulable",
      ).length,
      totalVcpusAllocated: stats?.total_vcpus_allocated ?? 0,
      totalVcpusCapacity: stats?.total_vcpus_capacity ?? 0,
    };
  }, [statsQuery.data, nodesQuery.data, vmsQuery.data]);

  return {
    data,
    isLoading:
      statsQuery.isPending ||
      nodesQuery.isLoading ||
      vmsQuery.isLoading,
    isError: statsQuery.isError,
  };
}
