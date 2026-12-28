import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RuntimeTable } from "./runtime-table";
import { buildVmImagesCatalog } from "@/lib/vm-images";
import type { RawVmImagesAggregate } from "@/api/vm-images-types";

const RAW: RawVmImagesAggregate = {
  rootfs: {
    ubuntu26: {
      hash: "90784d53764953da60315468293174228ee0d8cf9cd2b3b9fa96c03a15d5e047",
      display_name: "Ubuntu 26.04 LTS",
      description: "Ubuntu Resolute, cloud-init enabled",
    },
  },
  instance_runtimes: {
    "snp-1.2": {
      hash: "5cd480a138c5969b18d1f6850a5fe0176e6f22e65a323ad9593e71165fb687bc",
      display_name: "SNP instance runtime",
      description: "aleph-snp-instance 2.1.2, aleph-vm@80e48a8e",
    },
    "snp-gpu-1.1": {
      hash: "6e9e236c51bf45c04dbf5ab152656e6d7d84c01510c281f5199f6618a30bb791",
      display_name: "SNP instance runtime (confidential GPU)",
      deprecated: true,
    },
  },
  vprogram_runtimes: {
    "exec-1.5": {
      hash: "7cf1da18b5ae409c2d5fc7077f4871d4e6b1bfb1c52f18fc1de61c73383b07a6",
      display_name: "V-Program runtime (exec)",
      contract: "aleph.exec/1",
      description: "aleph-snp-attest 2.2.1, aleph-vm@9306fe9f",
    },
  },
  defaults: { rootfs: "ubuntu26", instance_runtime: "snp-1.2" },
};

const catalog = buildVmImagesCatalog(RAW);

describe("RuntimeTable", () => {
  it("shows a loader while catalog entries are loading", () => {
    render(
      <RuntimeTable entries={[]} isLoading onSelect={() => {}} />,
    );
    expect(screen.getByText(/Loading catalog entries…/)).toBeInTheDocument();
  });

  it("renders entries with Default / Deprecated / Active badges and platform metadata", () => {
    render(
      <RuntimeTable
        entries={catalog.entries}
        isLoading={false}
        onSelect={() => {}}
      />,
    );
    expect(screen.getAllByText("ubuntu26").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Default").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Deprecated").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Active").length).toBeGreaterThan(0);
    expect(screen.getAllByText("SEV-SNP").length).toBeGreaterThan(0);
    expect(screen.getAllByText("2.2.1 · 9306fe9f").length).toBeGreaterThan(0);
  });

  it("selects an entry when its row is clicked", () => {
    const onSelect = vi.fn();
    render(
      <RuntimeTable
        entries={catalog.entries}
        isLoading={false}
        onSelect={onSelect}
      />,
    );
    fireEvent.click(screen.getAllByText("exec-1.5")[0]!);
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ key: "exec-1.5" }),
    );
  });

  it("shows the supplied empty message when no entries match", () => {
    render(
      <RuntimeTable
        entries={[]}
        isLoading={false}
        onSelect={() => {}}
        emptyMessage="No runtimes match these filters."
      />,
    );
    expect(
      screen.getAllByText("No runtimes match these filters.").length,
    ).toBeGreaterThan(0);
  });
});
