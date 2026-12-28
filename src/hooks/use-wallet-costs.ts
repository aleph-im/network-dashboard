import { useQuery } from "@tanstack/react-query";
import {
  getAddressCosts,
  getAddressCreditBalance,
} from "@/api/client";
import { withPendingLoading } from "@/lib/query";

/** All-time credits consumed and current rate for a wallet address. */
export function useWalletCosts(address: string) {
  const enabled = address.length > 0;
  return withPendingLoading(
    useQuery({
      queryKey: ["wallet-costs", address],
      queryFn: () => getAddressCosts(address),
      enabled,
      staleTime: 30_000,
      refetchInterval: 60_000,
      retry: false,
    }),
    enabled,
  );
}

/** Remaining credit balance for a wallet address. */
export function useWalletCreditBalance(address: string) {
  const enabled = address.length > 0;
  return withPendingLoading(
    useQuery({
      queryKey: ["wallet-credit-balance", address],
      queryFn: () => getAddressCreditBalance(address),
      enabled,
      staleTime: 30_000,
      refetchInterval: 60_000,
      retry: false,
    }),
    enabled,
  );
}
