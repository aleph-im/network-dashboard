import type { AddressCosts } from "@/api/types";

const CREDITS_PER_USD = 1_000_000;
const SECONDS_PER_HOUR = 3600;
const HOURS_PER_DAY = 24;

export type WalletCostsDisplay = {
  /** Exact all-time consumed credits, e.g. `5,647,527,261 credits`. */
  total: string;
  /** USD equivalent, e.g. `≈ $5,647.53`. */
  totalUsd: string;
  /** Current burn rate, e.g. `213.94 credits/sec`. */
  rate: string;
  /** Current burn rate in USD, e.g. `≈ $0.77/hr · ≈ $18.48/day`. */
  rateUsd: string;
};

function formatUsdAmount(value: number): string {
  if (value === 0) return "$0";
  const abs = Math.abs(value);
  let decimals = 2;
  if (abs < 0.1) decimals = 4;
  if (abs < 0.001) decimals = 6;
  const formatted = value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  const trimmed =
    decimals > 2
      ? formatted.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "")
      : formatted;
  return `$${trimmed}`;
}

function formatRate(value: number): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Formats the `/api/v0/costs?address=` summary for the wallet page.
 * Returns null for missing or invalid values so the card can fall back.
 * USD uses the documented 1,000,000 credits = $1 face value.
 */
export function formatWalletCosts(
  costs: AddressCosts,
): WalletCostsDisplay | null {
  if (
    !Number.isFinite(costs.totalConsumedCredits) ||
    !Number.isFinite(costs.creditRatePerSecond) ||
    costs.totalConsumedCredits < 0 ||
    costs.creditRatePerSecond < 0
  ) {
    return null;
  }
  const totalUsd = costs.totalConsumedCredits / CREDITS_PER_USD;
  const usdPerHour =
    (costs.creditRatePerSecond * SECONDS_PER_HOUR) / CREDITS_PER_USD;
  const usdPerDay = usdPerHour * HOURS_PER_DAY;

  return {
    total: `${costs.totalConsumedCredits.toLocaleString("en-US")} credits`,
    totalUsd: `≈ ${formatUsdAmount(totalUsd)}`,
    rate: `${formatRate(costs.creditRatePerSecond)} credits/sec`,
    rateUsd:
      `≈ ${formatUsdAmount(usdPerHour)}/hr · ` +
      `≈ ${formatUsdAmount(usdPerDay)}/day`,
  };
}
