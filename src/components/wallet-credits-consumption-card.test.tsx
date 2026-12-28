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

describe("WalletCreditsConsumptionCard", () => {
  it("renders total consumed credits, USD equivalent, current rate, and resources", () => {
    vi.spyOn(h, "useWalletCosts").mockReturnValue({
      data: COSTS,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof h.useWalletCosts>);
    render(<WalletCreditsConsumptionCard address="0xwallet" />);

    expect(screen.getByText("Credits consumption")).toBeInTheDocument();
    expect(screen.getByText("55 resources")).toBeInTheDocument();
    expect(screen.getByText("Total consumed")).toBeInTheDocument();
    expect(screen.getByText("5,647,527,261 credits")).toBeInTheDocument();
    expect(screen.getByText("≈ $5,647.53")).toBeInTheDocument();
    expect(screen.getByText("Current rate")).toBeInTheDocument();
    expect(screen.getByText("213.94 credits/sec")).toBeInTheDocument();
    expect(screen.getByText("≈ $0.77/hr · ≈ $18.48/day")).toBeInTheDocument();
  });

  it("shows a skeleton while loading", () => {
    vi.spyOn(h, "useWalletCosts").mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
    } as unknown as ReturnType<typeof h.useWalletCosts>);
    const { container } = render(
      <WalletCreditsConsumptionCard address="0xwallet" />,
    );
    expect(screen.getByText("Credits consumption")).toBeInTheDocument();
    expect(container.querySelector(".bg-edge")).not.toBeNull();
    expect(screen.queryByText("Total consumed")).toBeNull();
  });

  it("shows an unavailable message on error", () => {
    vi.spyOn(h, "useWalletCosts").mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
    } as unknown as ReturnType<typeof h.useWalletCosts>);
    render(<WalletCreditsConsumptionCard address="0xwallet" />);
    expect(
      screen.getByText(/Credits consumption data is temporarily unavailable/i),
    ).toBeInTheDocument();
  });

  it("shows an empty message when no data is available without an error", () => {
    vi.spyOn(h, "useWalletCosts").mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof h.useWalletCosts>);
    render(<WalletCreditsConsumptionCard address="0xwallet" />);
    expect(
      screen.getByText(/No credits consumption data is available/i),
    ).toBeInTheDocument();
  });
});
