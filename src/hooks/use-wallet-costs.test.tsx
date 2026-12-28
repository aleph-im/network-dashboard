import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import * as api from "@/api/client";
import {
  useWalletCosts,
  useWalletCreditBalance,
} from "@/hooks/use-wallet-costs";

afterEach(() => vi.restoreAllMocks());

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

describe("useWalletCosts", () => {
  it("does not fetch for an empty address", () => {
    const spy = vi.spyOn(api, "getAddressCosts");
    const { result } = renderHook(() => useWalletCosts(""), { wrapper });

    expect(spy).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(false);
  });

  it("fetches and returns address costs when enabled", async () => {
    const spy = vi.spyOn(api, "getAddressCosts").mockResolvedValue({
      totalConsumedCredits: 5_647_527_261,
      creditRatePerSecond: 213.94,
      resourceCount: 55,
    });
    const { result } = renderHook(() => useWalletCosts("0xwallet"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(spy).toHaveBeenCalledWith("0xwallet");
    expect(result.current.data?.totalConsumedCredits).toBe(
      5_647_527_261,
    );
  });
});

describe("useWalletCreditBalance", () => {
  it("does not fetch for an empty address", () => {
    const spy = vi.spyOn(api, "getAddressCreditBalance");
    const { result } = renderHook(
      () => useWalletCreditBalance(""),
      { wrapper },
    );

    expect(spy).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(false);
  });

  it("fetches and returns the credit balance when enabled", async () => {
    const spy = vi
      .spyOn(api, "getAddressCreditBalance")
      .mockResolvedValue(5_584_807_591);
    const { result } = renderHook(
      () => useWalletCreditBalance("0xwallet"),
      { wrapper },
    );

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(spy).toHaveBeenCalledWith("0xwallet");
    expect(result.current.data).toBe(5_584_807_591);
  });
});
