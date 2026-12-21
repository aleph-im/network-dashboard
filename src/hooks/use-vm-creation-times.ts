import { useQuery } from "@tanstack/react-query";
import { getMessagesByHashes } from "@/api/client";
import { withPendingLoading } from "@/lib/query";

export function useVMMessageInfo(hashes: string[]) {
  const enabled = hashes.length > 0;
  return withPendingLoading(
    useQuery({
      queryKey: ["vm-message-info", hashes],
      queryFn: () => getMessagesByHashes(hashes),
      enabled,
      staleTime: 5 * 60_000,
      refetchInterval: false,
    }),
    enabled,
  );
}
