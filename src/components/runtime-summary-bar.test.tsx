import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RuntimeSummaryBar } from "./runtime-summary-bar";
import { buildVmImagesCatalog } from "@/lib/vm-images";
import type { RawVmImagesAggregate } from "@/api/vm-images-types";

const RAW: RawVmImagesAggregate = {
  rootfs: {
    ubuntu26: {
      hash: "h-rootfs",
      display_name: "Ubuntu 26.04 LTS",
    },
    debian12: {
      hash: "h-debian",
      display_name: "Debian 12",
      deprecated: true,
    },
  },
  runtimes: {
    "python3.12": { hash: "h-python", display_name: "Python 3.12" },
  },
  firmwares: {
    "ovmf-default": { hash: "h-ovmf", display_name: "OVMF (default)" },
  },
  instance_runtimes: {
    "snp-1.2": { hash: "h-snp", display_name: "SNP instance runtime" },
  },
  vprogram_runtimes: {
    "exec-1.3": {
      hash: "h-exec",
      display_name: "V-Program runtime (exec)",
      contract: "aleph.exec/1",
    },
  },
  defaults: {
    rootfs: "ubuntu26",
    runtime: "python3.12",
    firmware: "ovmf-default",
    instance_runtime: "snp-1.2",
    vprogram_models: { exec: "aleph.exec/1" },
  },
  vprogram_contracts: { "aleph.exec/1": "exec-1.3" },
};

describe("RuntimeSummaryBar", () => {
  it("shows a loader instead of fake zeros while loading", () => {
    render(<RuntimeSummaryBar catalog={undefined} isLoading />);
    expect(screen.getByText(/Loading catalog…/)).toBeInTheDocument();
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByText("Total entries")).not.toBeInTheDocument();
  });

  it("shows total, active/deprecated, category counts and defaults", () => {
    const catalog = buildVmImagesCatalog(RAW);
    render(<RuntimeSummaryBar catalog={catalog} isLoading={false} />);

    expect(screen.getByText("Total entries")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("Deprecated")).toBeInTheDocument();
    expect(screen.getAllByText("Rootfs").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Program runtimes").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Firmwares").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Instance runtimes").length).toBeGreaterThan(0);
    expect(screen.getAllByText("V-PROGRAM runtimes").length).toBeGreaterThan(0);
    expect(screen.getByText(/Current defaults/i)).toBeInTheDocument();
    expect(screen.getAllByText("ubuntu26").length).toBeGreaterThan(0);
    expect(screen.getByText("python3.12")).toBeInTheDocument();
    expect(screen.getByText("aleph.exec/1")).toBeInTheDocument();
    expect(screen.getByText(/exec → aleph\.exec\/1/)).toBeInTheDocument();
  });
});
