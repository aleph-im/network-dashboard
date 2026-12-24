"use client";

import { useQuery } from "@tanstack/react-query";
import {
  getRuntimeManifest,
  getStoreMessage,
} from "@/api/client";
import type {
  RuntimeManifest,
  StoreMessageInfo,
  VmImageEntry,
} from "@/api/vm-images-types";
import { isManifestCategory } from "@/lib/vm-images";
import { withPendingLoading } from "@/lib/query";

export type RuntimeDetail = {
  message: StoreMessageInfo;
  manifest: RuntimeManifest | null;
  manifestError: string | null;
};

/**
 * Lazy detail resolution for an opened runtime row. Resolves the catalog
 * entry's STORE message for all categories, and additionally fetches/parses
 * the runtime manifest for instance and V-PROGRAM runtimes. STORE content is
 * immutable and addressed by hash, so results cache forever. A manifest
 * failure stays inside `manifestError` so the STORE message and aggregate
 * metadata still render.
 */
export function useRuntimeDetail(entry: VmImageEntry) {
  const expectsManifest = isManifestCategory(entry.category);
  return withPendingLoading(
    useQuery({
      queryKey: ["runtime-detail", entry.hash],
      queryFn: async (): Promise<RuntimeDetail> => {
        const message = await getStoreMessage(entry.hash);
        if (!expectsManifest) {
          return { message, manifest: null, manifestError: null };
        }
        try {
          const manifest = await getRuntimeManifest(message);
          return { message, manifest, manifestError: null };
        } catch (err) {
          return {
            message,
            manifest: null,
            manifestError:
              err instanceof Error ? err.message : "Manifest unavailable",
          };
        }
      },
      staleTime: Infinity,
      refetchInterval: false,
    }),
  );
}
