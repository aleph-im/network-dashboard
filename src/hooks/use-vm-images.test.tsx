import { describe, expect, it, vi, afterEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import * as api from "@/api/client";
import { useVmImages } from "@/hooks/use-vm-images";
import { useRuntimeDetail } from "@/hooks/use-runtime-manifest";
import type {
  RuntimeManifest,
  StoreMessageInfo,
  VmImageEntry,
  VmImagesCatalog,
} from "@/api/vm-images-types";

afterEach(() => vi.restoreAllMocks());

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

const MESSAGE: StoreMessageInfo = {
  messageHash: "store-hash",
  itemHash: "manifest-sha",
  itemType: "storage",
  address: "0xPublisher",
  timeSec: 1_700_000_000,
  mimeType: null,
};

const VPROGRAM_ENTRY: VmImageEntry = {
  id: "vprogram_runtimes:exec-1.5",
  section: "vprogram_runtimes",
  key: "exec-1.5",
  hash: "store-hash",
  displayName: "V-Program runtime (exec)",
  description: "aleph-snp-attest 2.2.1, aleph-vm@9306fe9f",
  deprecated: false,
  contract: "aleph.exec/1",
  category: "vprogram_runtime",
  categoryLabel: "V-PROGRAM runtime (exec)",
  platform: "sev_snp",
  gpu: false,
  defaultFor: [],
  isDefault: false,
  provenance: "2.2.1 · 9306fe9f",
};

const MANIFEST: RuntimeManifest = {
  format: "aleph-vprogram-runtime",
  version: "2.2.1",
};

describe("useVmImages", () => {
  it("loads the catalog from the aggregate client", async () => {
    const catalog: VmImagesCatalog = {
      entries: [VPROGRAM_ENTRY],
      defaults: {
        rootfs: null,
        runtime: null,
        firmware: null,
        instanceRuntime: null,
        vprogramModels: {},
        vprogramContracts: {},
        vprogramGpuContracts: {},
      },
    };
    const spy = vi.spyOn(api, "getVmImages").mockResolvedValue(catalog);
    const { result } = renderHook(() => useVmImages(), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data?.entries).toHaveLength(1);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("exposes an error state when the aggregate fetch fails", async () => {
    vi.spyOn(api, "getVmImages").mockRejectedValue(
      new Error("Aleph API error: 500"),
    );
    const { result } = renderHook(() => useVmImages(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.isLoading).toBe(false);
  });
});

describe("useRuntimeDetail", () => {
  it("resolves STORE message + manifest for manifest categories", async () => {
    vi.spyOn(api, "getStoreMessage").mockResolvedValue(MESSAGE);
    vi.spyOn(api, "getRuntimeManifest").mockResolvedValue(MANIFEST);
    const { result } = renderHook(() => useRuntimeDetail(VPROGRAM_ENTRY), {
      wrapper,
    });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data).toEqual({
      message: MESSAGE,
      manifest: MANIFEST,
      manifestError: null,
    });
  });

  it("keeps STORE message details when the manifest is unavailable", async () => {
    vi.spyOn(api, "getStoreMessage").mockResolvedValue(MESSAGE);
    vi.spyOn(api, "getRuntimeManifest").mockRejectedValue(
      new Error("Aleph content API error: 502"),
    );
    const { result } = renderHook(() => useRuntimeDetail(VPROGRAM_ENTRY), {
      wrapper,
    });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data).toEqual({
      message: MESSAGE,
      manifest: null,
      manifestError: "Aleph content API error: 502",
    });
  });

  it("does not fetch a manifest for non-manifest categories", async () => {
    const rootfs: VmImageEntry = {
      ...VPROGRAM_ENTRY,
      id: "rootfs:ubuntu26",
      section: "rootfs",
      key: "ubuntu26",
      category: "rootfs",
      categoryLabel: "Rootfs",
      platform: null,
      contract: null,
    };
    const messageSpy = vi
      .spyOn(api, "getStoreMessage")
      .mockResolvedValue(MESSAGE);
    const manifestSpy = vi.spyOn(api, "getRuntimeManifest");
    const { result } = renderHook(() => useRuntimeDetail(rootfs), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data?.manifest).toBeNull();
    expect(messageSpy).toHaveBeenCalledTimes(1);
    expect(manifestSpy).not.toHaveBeenCalled();
  });

  it("surfaces STORE message failures as query errors", async () => {
    vi.spyOn(api, "getStoreMessage").mockRejectedValue(
      new Error("STORE message store-hash not found"),
    );
    const { result } = renderHook(() => useRuntimeDetail(VPROGRAM_ENTRY), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
