import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RuntimesPage from "./page";
import { buildVmImagesCatalog } from "@/lib/vm-images";
import type { RawVmImagesAggregate } from "@/api/vm-images-types";

vi.mock("@aleph-front/ds/page-header", () => ({
  usePageHeader: vi.fn(),
}));
vi.mock("@/hooks/use-vm-images", () => ({
  useVmImages: vi.fn(),
}));

import { useVmImages } from "@/hooks/use-vm-images";
const useVmImagesMock = vi.mocked(useVmImages);

const RAW: RawVmImagesAggregate = {
  rootfs: {
    ubuntu26: {
      hash: "h-rootfs",
      display_name: "Ubuntu 26.04 LTS",
      description: "Ubuntu Resolute, cloud-init enabled",
    },
  },
  vprogram_runtimes: {
    "exec-1.5": {
      hash: "h-exec",
      display_name: "V-Program runtime (exec)",
      description: "aleph-snp-attest 2.2.1, aleph-vm@9306fe9f",
      contract: "aleph.exec/1",
    },
  },
  defaults: { rootfs: "ubuntu26" },
};

const baseQuery = {
  data: undefined as ReturnType<typeof buildVmImagesCatalog> | undefined,
  isLoading: false,
  isError: false,
  isFetching: false,
  error: null as Error | null,
  refetch: vi.fn(),
  dataUpdatedAt: 0,
};

describe("RuntimesPage", () => {
  beforeEach(() => {
    useVmImagesMock.mockReset();
  });

  it("renders loading states with no fake zeros while the aggregate loads", () => {
    useVmImagesMock.mockReturnValue({
      ...baseQuery,
      isLoading: true,
    } as unknown as ReturnType<typeof useVmImages>);
    render(<RuntimesPage />);
    expect(screen.getByRole("heading", { name: /VM Images & Runtimes/i })).toBeInTheDocument();
    expect(screen.getByText(/Loading catalog…/)).toBeInTheDocument();
    expect(screen.getByText(/Loading catalog entries…/)).toBeInTheDocument();
  });

  it("renders an error card with Retry when the aggregate is unavailable", () => {
    useVmImagesMock.mockReturnValue({
      ...baseQuery,
      isError: true,
      error: new Error("Aleph API error: 503 for vm-images aggregate"),
    } as unknown as ReturnType<typeof useVmImages>);
    render(<RuntimesPage />);
    expect(
      screen.getByText(/The VM images catalog is temporarily unavailable/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("renders summary, category tabs, table, and defaults once data arrives", () => {
    const catalog = buildVmImagesCatalog(RAW);
    useVmImagesMock.mockReturnValue({
      ...baseQuery,
      data: catalog,
      dataUpdatedAt: Date.now(),
    } as unknown as ReturnType<typeof useVmImages>);
    render(<RuntimesPage />);

    expect(screen.getAllByText("Total entries").length).toBeGreaterThan(0);
    expect(screen.getAllByText("ubuntu26").length).toBeGreaterThan(0);
    expect(screen.getAllByText("exec-1.5").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Rootfs").length).toBeGreaterThan(0);
    expect(screen.getAllByText("V-PROGRAM runtimes").length).toBeGreaterThan(0);
  });
});
