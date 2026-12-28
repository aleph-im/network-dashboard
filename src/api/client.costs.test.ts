import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getAddressCosts,
  getAddressCreditBalance,
} from "@/api/client";

describe("getAddressCosts / getAddressCreditBalance", () => {
  const fetchSpy = vi.fn();

  beforeEach(() => {
    fetchSpy.mockReset();
    vi.stubGlobal("fetch", fetchSpy);
    vi.stubEnv("NEXT_PUBLIC_ALEPH_API_URL", "http://aleph.test");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }

  it("fetches wallet costs by address and maps the summary", async () => {
    fetchSpy.mockResolvedValue(
      jsonResponse({
        summary: {
          total_consumed_credits: 5_647_527_261,
          total_cost_credit: "213.940390364653546082",
          resource_count: 55,
        },
      }),
    );

    const costs = await getAddressCosts("0xwallet");

    expect(fetchSpy).toHaveBeenCalledWith(
      "http://aleph.test/api/v0/costs?address=0xwallet",
    );
    expect(costs).toEqual({
      totalConsumedCredits: 5_647_527_261,
      creditRatePerSecond: 213.94039036465355,
      resourceCount: 55,
    });
  });

  it("accepts string numeric fields", async () => {
    fetchSpy.mockResolvedValue(
      jsonResponse({
        summary: {
          total_consumed_credits: "1000000",
          total_cost_credit: "4",
          resource_count: "2",
        },
      }),
    );

    const costs = await getAddressCosts("0xwallet");
    expect(costs).toEqual({
      totalConsumedCredits: 1_000_000,
      creditRatePerSecond: 4,
      resourceCount: 2,
    });
  });

  it("throws a contextual error on a non-OK response", async () => {
    fetchSpy.mockResolvedValue(jsonResponse({}, 404));

    await expect(getAddressCosts("0xmissing")).rejects.toThrow(
      /Aleph API error: 404 for costs of 0xmissing/,
    );
  });

  it("throws when the response has no numeric summary", async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ summary: {} }));

    await expect(getAddressCosts("0xbad")).rejects.toThrow(
      /has no numeric summary/,
    );
  });

  it("fetches the address credit balance", async () => {
    fetchSpy.mockResolvedValue(
      jsonResponse({
        balance: 0.0,
        credit_balance: 5_584_807_591,
      }),
    );

    const balance = await getAddressCreditBalance("0xwallet");

    expect(fetchSpy).toHaveBeenCalledWith(
      "http://aleph.test/api/v0/addresses/0xwallet/balance",
    );
    expect(balance).toBe(5_584_807_591);
  });

  it("accepts a string credit_balance and defaults missing to zero", async () => {
    fetchSpy.mockResolvedValue(
      jsonResponse({ credit_balance: "5584807591" }),
    );
    await expect(getAddressCreditBalance("0xwallet")).resolves.toBe(
      5_584_807_591,
    );

    fetchSpy.mockResolvedValue(jsonResponse({ balance: 0 }));
    await expect(getAddressCreditBalance("0xempty")).resolves.toBe(0);
  });

  it("throws on a non-OK balance response", async () => {
    fetchSpy.mockResolvedValue(jsonResponse({}, 500));

    await expect(getAddressCreditBalance("0xbad")).rejects.toThrow(
      /Aleph API error: 500 for balance of 0xbad/,
    );
  });

  it("throws when credit_balance is not numeric", async () => {
    fetchSpy.mockResolvedValue(
      jsonResponse({ credit_balance: "nope" }),
    );

    await expect(getAddressCreditBalance("0xbad")).rejects.toThrow(
      /has no numeric credit_balance/,
    );
  });
});
