import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RuntimeDetailPanel } from "./runtime-detail-panel";
import type { VmImageEntry } from "@/api/vm-images-types";

vi.mock("@/hooks/use-runtime-manifest", () => ({
  useRuntimeDetail: vi.fn(),
}));

import { useRuntimeDetail } from "@/hooks/use-runtime-manifest";
const useRuntimeDetailMock = vi.mocked(useRuntimeDetail);

const ENTRY: VmImageEntry = {
  id: "vprogram_runtimes:tdx-1.1",
  section: "vprogram_runtimes",
  key: "tdx-1.1",
  hash: "2b61c9d1cc05011d4ace0f9bded5c172b74fea93c502c4397cf1809525421d9b",
  displayName: "V-Program runtime (exec, Intel TDX)",
  description: "aleph-tdx-attest 2.2.1, aleph-vm@9306fe9f",
  deprecated: false,
  contract: "aleph.exec/1",
  category: "vprogram_runtime",
  categoryLabel: "V-PROGRAM runtime (Intel TDX)",
  platform: "tdx",
  gpu: false,
  defaultFor: [],
  isDefault: false,
  provenance: "2.2.1 · 9306fe9f",
};

const MESSAGE = {
  messageHash: ENTRY.hash,
  itemHash: "f4c8f7ad20a85e10e391fd04f82b511e615db2721e5cc35e68511c50452b76bc",
  itemType: "storage",
  address: "0xFba561a84A537fCaa567bb7A2257e7142701ae2A",
  timeSec: 1_798_000_000,
  mimeType: null,
};

function setupDetail(overrides: Partial<ReturnType<typeof useRuntimeDetail>>) {
  useRuntimeDetailMock.mockReturnValue({
    data: undefined,
    isLoading: false,
    isError: false,
    error: null,
    ...overrides,
  } as unknown as ReturnType<typeof useRuntimeDetail>);
}

describe("RuntimeDetailPanel", () => {
  it("renders catalog metadata, STORE message and manifest details", () => {
    setupDetail({
      data: {
        message: MESSAGE,
        manifest: {
          format: "aleph-vprogram-runtime",
          name: "aleph-tdx-attest",
          version: "2.2.1",
          platform: "tdx",
          workload: { contract: "aleph.exec/1", upstream_port: 8080 },
          source: {
            repo: "https://github.com/aleph-im/aleph-vm",
            rev: "9306fe9f",
            build: "nix build ...",
          },
          boot: {
            method: "qemu-direct-kernel",
            kernel_hashes: false,
            platform_roothash: "d8b9a19939d6b971",
          },
          bundle: {
            ref: "d87f14118e170cb4a35b69e58e118ffb5810a52e3418b699405950b1e7dac2c6",
            sha256: "432a4bb9ebbfd9a6",
            size: 16626986,
            members: { kernel: "image/bzImage" },
          },
          gpu: {
            vendor: "nvidia",
            driver_version: "595.71.05",
            archs: {
              hopper: {
                accepted_models: ["GH100 A01 GSP BROM"],
                boards: {
                  "10de:2321": [{ name: "H100 NVL", project: "1010" }],
                },
              },
            },
          },
          measurements: {
            mrtd: "d4f5ee3d5fe9a5a3cbb1df8c40946714f55d5918b9b0e9ecd82a1d8adeea668495901baee134e3152dd5e0e2d1781262",
            rtmr1: "8d91abe1ea40a7dba9dbd110eea6fff8e3c79d983a7cae359a046ec8ae339cfb",
            rtmr2: "669a4b3ddd4e9ff5b79637a266fa7ecc0dcc4379cf15fe6724bd1d1631556bff",
          },
        },
        manifestError: null,
      },
    });

    render(<RuntimeDetailPanel entry={ENTRY} onClose={() => {}} />);

    expect(screen.getAllByText("tdx-1.1").length).toBeGreaterThan(0);
    expect(
      screen.getAllByText("V-PROGRAM runtime (Intel TDX)").length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("Explorer STORE message ↗")).toBeInTheDocument();
    expect(screen.getByText("Raw API JSON ↗")).toBeInTheDocument();
    expect(screen.getByText("STORE message")).toBeInTheDocument();
    expect(screen.getByText("Open manifest JSON ↗")).toBeInTheDocument();
    expect(screen.getByText("Runtime manifest")).toBeInTheDocument();
    expect(screen.getByText("aleph-tdx-attest")).toBeInTheDocument();
    expect(screen.getByText("15.9 MB")).toBeInTheDocument();
    expect(screen.getByText("H100 NVL (1010)")).toBeInTheDocument();
    expect(screen.getByText("MRTD")).toBeInTheDocument();
    expect(screen.getByText("RTMR1")).toBeInTheDocument();
    expect(screen.getByText("RTMR2")).toBeInTheDocument();
  });

  it("keeps catalog metadata and shows an inline error when the manifest fails", () => {
    setupDetail({
      data: {
        message: MESSAGE,
        manifest: null,
        manifestError: "Aleph content API error: 502",
      },
    });
    render(<RuntimeDetailPanel entry={ENTRY} onClose={() => {}} />);
    expect(screen.getAllByText("tdx-1.1").length).toBeGreaterThan(0);
    expect(
      screen.getByText(/Manifest unavailable — Aleph content API error: 502\./),
    ).toBeInTheDocument();
  });

  it("shows inline STORE message error without crashing", () => {
    setupDetail({
      isError: true,
      error: new Error("STORE message 2b61 not found") as never,
    });
    render(<RuntimeDetailPanel entry={ENTRY} onClose={() => {}} />);
    expect(screen.getAllByText("tdx-1.1").length).toBeGreaterThan(0);
    expect(
      screen.getByText(/STORE message unavailable — STORE message 2b61 not found\./),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Manifest unavailable — the STORE message could not be resolved\./),
    ).toBeInTheDocument();
  });

  it("shows loading skeletons instead of fake values while resolving details", () => {
    setupDetail({ isLoading: true });
    render(<RuntimeDetailPanel entry={ENTRY} onClose={() => {}} />);
    expect(screen.getByText("STORE message")).toBeInTheDocument();
    expect(screen.getByText("Runtime manifest")).toBeInTheDocument();
    expect(screen.queryByText(/Manifest unavailable/)).not.toBeInTheDocument();
  });
});
