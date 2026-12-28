"use client";

import { useQuery } from "@tanstack/react-query";
import { getVmImages } from "@/api/client";
import { withPendingLoading } from "@/lib/query";

/**
 * Published `vm-images` catalog aggregate. Changes only when the Aleph Cloud
 * team publishes a runtime release, so a slow 5-minute poll is plenty.
 */
export function useVmImages() {
  return withPendingLoading(
    useQuery({
      queryKey: ["vm-images"],
      queryFn: getVmImages,
      staleTime: 5 * 60_000,
      refetchInterval: 5 * 60_000,
    }),
  );
}
