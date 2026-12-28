import { describe, expect, it } from "vitest";
import { formatWalletCosts } from "@/lib/credits";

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
