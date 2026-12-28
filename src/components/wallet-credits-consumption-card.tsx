"use client";

import { Card } from "@aleph-front/ds/card";
import { Skeleton } from "@aleph-front/ds/ui/skeleton";
import {
  useWalletCosts,
  useWalletCreditBalance,
} from "@/hooks/use-wallet-costs";
import { formatWalletBalance, formatWalletCosts } from "@/lib/credits";

export function WalletCreditsConsumptionCard({ address }: { address: string }) {
  const { data, isLoading, isError } = useWalletCosts(address);
  const {
    data: creditBalance,
    isLoading: balanceLoading,
    isError: balanceError,
  } = useWalletCreditBalance(address);

  if (isLoading || balanceLoading) {
    return (
      <Card padding="md">
        <h3 className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Credits consumption
        </h3>
        <Skeleton className="mt-4 h-20 w-full bg-edge" />
      </Card>
    );
  }

  if (!data) {
    return (
      <Card padding="md">
        <h3 className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Credits consumption
        </h3>
        <p className="text-sm text-muted-foreground">
          {isError
            ? "Credits consumption data is temporarily unavailable — the costs service isn't responding. It'll appear once the service is back."
            : "No credits consumption data is available for this wallet yet."}
        </p>
      </Card>
    );
  }

  const display = formatWalletCosts(data);
  if (!display) return null;

  const balanceDisplay =
    creditBalance !== undefined && !balanceError
      ? formatWalletBalance(creditBalance, data.creditRatePerSecond)
      : null;

  return (
    <Card padding="md">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Credits consumption
        </h3>
        <span className="text-[11px] text-muted-foreground/60 tabular-nums">
          {data.resourceCount} resources
        </span>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total consumed
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums">
            {display.total}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {display.totalUsd}
          </div>
        </div>

        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Balance
          </div>
          {balanceDisplay ? (
            <>
              <div className="font-mono text-2xl font-semibold tabular-nums">
                {balanceDisplay.balance}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {balanceDisplay.balanceUsd}
              </div>
            </>
          ) : (
            <div className="text-sm text-muted-foreground">
              Unavailable
            </div>
          )}
        </div>

        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Current rate
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums">
            {display.rate}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {display.rateUsd}
          </div>
        </div>

        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Days left
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums">
            {balanceDisplay ? balanceDisplay.daysLeft : "—"}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            at current rate
          </div>
        </div>
      </div>

      <p className="mt-3 text-[11px] italic text-muted-foreground opacity-60">
        All-time credits consumed and remaining credit balance from the Aleph
        APIs. USD uses the documented $1 per 1M credits face value; the current
        rate and days left assume all resources continue running.
      </p>
    </Card>
  );
}
