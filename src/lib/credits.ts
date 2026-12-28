import type { AddressCosts } from "@/api/types";

const CREDITS_PER_USD = 1_000_000;
const SECONDS_PER_HOUR = 3600;
const HOURS_PER_DAY = 24;
const SECONDS_PER_DAY = SECONDS_PER_HOUR * HOURS_PER_DAY;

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

export type WalletBalanceDisplay = {
  /** Remaining credit balance, e.g. `5,584,807,591 credits`. */
  balance: string;
  /** USD equivalent, e.g. `≈ $5,584.81`. */
  balanceUsd: string;
  /** Estimated runway at the current burn rate, e.g. `≈ 302 days`. */
  daysLeft: string;
};

/**
 * Formats the wallet's remaining credit balance and estimated days left at
 * the current consumption rate. Returns null for invalid inputs.
 * USD uses the documented 1,000,000 credits = $1 face value.
 */
export function formatWalletBalance(
  creditBalance: number,
  creditRatePerSecond: number,
): WalletBalanceDisplay | null {
  if (
    !Number.isFinite(creditBalance) ||
    !Number.isFinite(creditRatePerSecond) ||
    creditBalance < 0 ||
    creditRatePerSecond < 0
  ) {
    return null;
  }
  const balanceUsd = creditBalance / CREDITS_PER_USD;
  let daysLeft: string;
  if (creditBalance === 0) {
    daysLeft = "0 days";
  } else if (creditRatePerSecond === 0) {
    daysLeft = "No active consumption";
  } else {
    const days = creditBalance / (creditRatePerSecond * SECONDS_PER_DAY);
    daysLeft =
      days >= 1
        ? `≈ ${Math.floor(days)} days`
        : `≈ ${Math.max(1, Math.round(days * HOURS_PER_DAY))} hr`;
  }
  return {
    balance: `${creditBalance.toLocaleString("en-US")} credits`,
    balanceUsd: `≈ ${formatUsdAmount(balanceUsd)}`,
    daysLeft,
  };
}
