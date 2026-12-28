import { describe, expect, it } from "vitest";
import { formatWalletBalance, formatWalletCosts } from "@/lib/credits";

describe("formatWalletCosts", () => {
  it("formats total consumed credits, USD equivalent, and current rate", () => {
    const display = formatWalletCosts({
      totalConsumedCredits: 5_647_527_261,
      creditRatePerSecond: 213.94039036465355,
      resourceCount: 55,
    });
    expect(display?.total).toBe("5,647,527,261 credits");
    expect(display?.totalUsd).toBe("≈ $5,647.53");
    expect(display?.rate).toBe("213.94 credits/sec");
    expect(display?.rateUsd).toBe("≈ $0.77/hr · ≈ $18.48/day");
  });

  it("handles a wallet with no consumption", () => {
    const display = formatWalletCosts({
      totalConsumedCredits: 0,
      creditRatePerSecond: 0,
      resourceCount: 0,
    });
    expect(display?.total).toBe("0 credits");
    expect(display?.totalUsd).toBe("≈ $0");
    expect(display?.rate).toBe("0.00 credits/sec");
    expect(display?.rateUsd).toBe("≈ $0/hr · ≈ $0/day");
  });

  it("keeps small rates legible", () => {
    const display = formatWalletCosts({
      totalConsumedCredits: 1000,
      creditRatePerSecond: 3.9583333333333335,
      resourceCount: 1,
    });
    expect(display?.totalUsd).toBe("≈ $0.001");
    expect(display?.rateUsd).toBe("≈ $0.0143/hr · ≈ $0.34/day");
  });

  it("returns null for negative or invalid values", () => {
    expect(
      formatWalletCosts({
        totalConsumedCredits: -1,
        creditRatePerSecond: 0,
        resourceCount: 0,
      }),
    ).toBeNull();
    expect(
      formatWalletCosts({
        totalConsumedCredits: 0,
        creditRatePerSecond: Number.NaN,
        resourceCount: 0,
      }),
    ).toBeNull();
  });
});

describe("formatWalletBalance", () => {
  it("formats the credit balance, USD equivalent, and days left", () => {
    const display = formatWalletBalance(
      5_584_807_591,
      213.94039036465355,
    );
    expect(display?.balance).toBe("5,584,807,591 credits");
    expect(display?.balanceUsd).toBe("≈ $5,584.81");
    expect(display?.daysLeft).toBe("≈ 302 days");
  });

  it("handles a zero balance", () => {
    const display = formatWalletBalance(0, 213.94);
    expect(display?.balance).toBe("0 credits");
    expect(display?.balanceUsd).toBe("≈ $0");
    expect(display?.daysLeft).toBe("0 days");
  });

  it("reports no active consumption when the rate is zero", () => {
    const display = formatWalletBalance(5_000_000, 0);
    expect(display?.daysLeft).toBe("No active consumption");
  });

  it("switches to hours when less than a day remains", () => {
    // 100 credits at 0.003 credits/sec → ~0.386 days → ~9 hr
    const display = formatWalletBalance(100, 0.003);
    expect(display?.daysLeft).toBe("≈ 9 hr");
  });

  it("returns null for negative or invalid values", () => {
    expect(formatWalletBalance(-1, 1)).toBeNull();
    expect(formatWalletBalance(1, -1)).toBeNull();
    expect(formatWalletBalance(Number.NaN, 1)).toBeNull();
  });
});
