import { describe, expect, it } from "vitest";
import type { UseQueryResult } from "@tanstack/react-query";
import { withPendingLoading } from "@/lib/query";

describe("withPendingLoading", () => {
  it("treats a pending inference query (SSR/hydration) as loading", () => {
    const query = {
      isPending: true,
      isLoading: false,
    } as unknown as UseQueryResult<string>;
    expect(withPendingLoading(query).isLoading).toBe(true);
  });

  it("does not treat a disabled pending query as loading", () => {
    const query = {
      isPending: true,
      isLoading: false,
    } as unknown as UseQueryResult<string>;
    expect(withPendingLoading(query, false).isLoading).toBe(false);
  });

  it("reports false once data is loaded or an error settled", () => {
    const loaded = {
      isPending: false,
      isLoading: false,
      data: "ok",
    } as unknown as UseQueryResult<string>;
    expect(withPendingLoading(loaded).isLoading).toBe(false);
    const errored = {
      isPending: false,
      isLoading: false,
      isError: true,
    } as unknown as UseQueryResult<string>;
    expect(withPendingLoading(errored).isLoading).toBe(false);
  });
});
