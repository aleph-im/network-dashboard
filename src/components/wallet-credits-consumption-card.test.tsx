import { describe, expect, it, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { WalletCreditsConsumptionCard } from "@/components/wallet-credits-consumption-card";
import * as h from "@/hooks/use-wallet-costs";

afterEach(() => vi.restoreAllMocks());

const COSTS = {
  totalConsumedCredits: 5_647_527_261,
  creditRatePerSecond: 213.94039036465355,
  resourceCount: 55,
};

function mockHooks(
  costs: {
    data?: typeof COSTS | undefined;
    isLoading: boolean;
    isError: boolean;
  },
  balance: {
    data?: number | undefined;
    isLoading: boolean;
    isError: boolean;
  },
) {
  vi.spyOn(h, "useWalletCosts").mockReturnValue(
    costs as unknown as ReturnType<typeof h.useWalletCosts>,
  );
  vi.spyOn(h, "useWalletCreditBalance").mockReturnValue(
    balance as unknown as ReturnType<typeof h.useWalletCreditBalance>,
  );
}

describe("WalletCreditsConsumptionCard", () => {
  it("renders consumed credits, balance, current rate, and days left", () => {
    mockHooks(
      { data: COSTS, isLoading: false, isError: false },
      { data: 5_584_807_591, isLoading: false, isError: false },
    );
    render(<WalletCreditsConsumptionCard address="0xwallet" />);

    expect(screen.getByText("Credits consumption")).toBeInTheDocument();
    expect(screen.getByText("55 resources")).toBeInTheDocument();
    expect(screen.getByText("Total consumed")).toBeInTheDocument();
    expect(screen.getByText("5,647,527,261 credits")).toBeInTheDocument();
    expect(screen.getByText("≈ $5,647.53")).toBeInTheDocument();
    expect(screen.getByText("Balance")).toBeInTheDocument();
    expect(screen.getByText("5,584,807,591 credits")).toBeInTheDocument();
    expect(screen.getByText("≈ $5,584.81")).toBeInTheDocument();
    expect(screen.getByText("Current rate")).toBeInTheDocument();
    expect(screen.getByText("213.94 credits/sec")).toBeInTheDocument();
    expect(screen.getByText("≈ $0.77/hr · ≈ $18.48/day")).toBeInTheDocument();
    expect(screen.getByText("Days left")).toBeInTheDocument();
    expect(screen.getByText("≈ 302 days")).toBeInTheDocument();
  });

  it("shows a skeleton while loading", () => {
    mockHooks(
      { data: undefined, isLoading: true, isError: false },
      { data: undefined, isLoading: false, isError: false },
    );
    const { container } = render(
      <WalletCreditsConsumptionCard address="0xwallet" />,
    );
    expect(screen.getByText("Credits consumption")).toBeInTheDocument();
    expect(container.querySelector(".bg-edge")).not.toBeNull();
    expect(screen.queryByText("Total consumed")).toBeNull();
  });

  it("shows an unavailable message when costs fail", () => {
    mockHooks(
      { data: undefined, isLoading: false, isError: true },
      { data: undefined, isLoading: false, isError: true },
    );
    render(<WalletCreditsConsumptionCard address="0xwallet" />);
    expect(
      screen.getByText(/Credits consumption data is temporarily unavailable/i),
    ).toBeInTheDocument();
  });

  it("keeps consumption visible but shows balance unavailable when balance lookup fails", () => {
    mockHooks(
      { data: COSTS, isLoading: false, isError: false },
      { data: undefined, isLoading: false, isError: true },
    );
    render(<WalletCreditsConsumptionCard address="0xwallet" />);
    expect(screen.getByText("5,647,527,261 credits")).toBeInTheDocument();
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("shows an empty message when no costs data is available without an error", () => {
    mockHooks(
      { data: undefined, isLoading: false, isError: false },
      { data: undefined, isLoading: false, isError: false },
    );
    render(<WalletCreditsConsumptionCard address="0xwallet" />);
    expect(
      screen.getByText(/No credits consumption data is available/i),
    ).toBeInTheDocument();
  });
});
