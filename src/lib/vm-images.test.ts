import { describe, expect, it } from "vitest";
import {
  buildVmImagesCatalog,
  compareVmImageEntries,
  countVmImagesByCategory,
  filterVmImages,
  parseVmImageProvenance,
  platformLabel,
  titleCaseSection,
  vmImageContracts,
} from "@/lib/vm-images";
import type {
  RawVmImagesAggregate,
  VmImageEntry,
} from "@/api/vm-images-types";

const RAW: RawVmImagesAggregate = {
  rootfs: {
    ubuntu26: {
      hash: "hash-ubuntu26",
      display_name: "Ubuntu 26.04 LTS",
      description: "Ubuntu Resolute, cloud-init enabled",
      deprecated: false,
    },
    debian12: {
      hash: "hash-debian12",
      display_name: "Debian 12",
      description: "Debian Bookworm, cloud-init enabled",
      deprecated: true,
    },
  },
  runtimes: {
    "python3.12": {
      hash: "hash-python",
      display_name: "Python 3.12",
      description: "Standard Aleph Python 3.12 program runtime",
    },
  },
  firmwares: {
    "ovmf-default": {
      hash: "hash-ovmf",
      display_name: "OVMF (default)",
      description: "Confidential UEFI firmware",
    },
  },
  instance_runtimes: {
    "snp-1.2": {
      hash: "hash-snp12",
      display_name: "SNP instance runtime",
      description: "aleph-snp-instance 2.1.2, aleph-vm@80e48a8e",
    },
    "snp-gpu-1.1": {
      hash: "hash-snpgpu",
      display_name: "SNP instance runtime (confidential GPU)",
      description:
        "aleph-snp-instance-gpu 2.2.0, aleph-vm@5baf4bee; confidential NVIDIA GPU",
    },
  },
  vprogram_runtimes: {
    "exec-1.3": {
      hash: "hash-exec13",
      display_name: "V-Program runtime (exec)",
      description: "aleph-snp-attest 2.1.2, aleph-vm@80e48a8e",
      contract: "aleph.exec/1",
    },
    "exec-1.5": {
      hash: "hash-exec15",
      display_name: "V-Program runtime (exec)",
      description: "aleph-snp-attest 2.2.1, aleph-vm@9306fe9f",
      contract: "aleph.exec/1",
    },
    "compose-1.5": {
      hash: "hash-compose15",
      display_name: "V-Program runtime (compose)",
      description: "aleph-snp-compose 2.2.1, aleph-vm@9306fe9f",
      contract: "aleph.compose/1",
    },
    "gpu-1.0": {
      hash: "hash-gpu10",
      display_name: "V-Program runtime (exec, confidential GPU)",
      description: "aleph-snp-gpu 2.1.2, aleph-vm@80e48a8e",
      contract: "aleph.exec/1",
    },
    "tdx-1.1": {
      hash: "hash-tdx11",
      display_name: "V-Program runtime (exec, Intel TDX)",
      description: "aleph-tdx-attest 2.2.1, aleph-vm@9306fe9f",
      contract: "aleph.exec/1",
    },
  },
  defaults: {
    rootfs: "ubuntu26",
    runtime: "python3.12",
    firmware: "ovmf-default",
    instance_runtime: "snp-1.2",
    vprogram_models: {
      exec: "aleph.exec/1",
      compose: "aleph.compose/1",
    },
  },
  vprogram_contracts: {
    "aleph.exec/1": "exec-1.3",
    "aleph.compose/1": "compose-1.5",
  },
  vprogram_gpu_contracts: {
    "aleph.exec/1": "gpu-1.0",
  },
  future_section: {
    custom: {
      hash: "hash-future",
      display_name: "Future runtime",
    },
  },
};

function byId(
  catalog: ReturnType<typeof buildVmImagesCatalog>,
  id: string,
): VmImageEntry {
  const entry = catalog.entries.find((item) => item.id === id);
  if (!entry) throw new Error(`missing ${id}`);
  return entry;
}

describe("buildVmImagesCatalog", () => {
  const catalog = buildVmImagesCatalog(RAW);

  it("classifies sections and key prefixes without hardcoding versions", () => {
    expect(byId(catalog, "rootfs:ubuntu26")).toMatchObject({
      category: "rootfs",
      categoryLabel: "Rootfs",
      platform: null,
      gpu: false,
      contract: null,
    });
    expect(byId(catalog, "runtimes:python3.12")).toMatchObject({
      category: "runtime",
      categoryLabel: "Program runtime",
    });
    expect(byId(catalog, "firmwares:ovmf-default")).toMatchObject({
      category: "firmware",
      categoryLabel: "Firmware",
    });
    expect(byId(catalog, "instance_runtimes:snp-gpu-1.1")).toMatchObject({
      category: "instance_runtime",
      categoryLabel: "Instance runtime (confidential GPU)",
      platform: "sev_snp",
      gpu: true,
    });
    expect(byId(catalog, "vprogram_runtimes:tdx-1.1")).toMatchObject({
      category: "vprogram_runtime",
      categoryLabel: "V-PROGRAM runtime (Intel TDX)",
      platform: "tdx",
      gpu: false,
      contract: "aleph.exec/1",
    });
    expect(byId(catalog, "vprogram_runtimes:compose-1.5")).toMatchObject({
      categoryLabel: "V-PROGRAM runtime (compose)",
      platform: "sev_snp",
      contract: "aleph.compose/1",
    });
    expect(byId(catalog, "vprogram_runtimes:gpu-1.0")).toMatchObject({
      categoryLabel: "V-PROGRAM runtime (confidential GPU)",
      platform: "sev_snp",
      gpu: true,
    });
  });

  it("preserves unknown sections/keys as Other instead of dropping them", () => {
    const entry = byId(catalog, "future_section:custom");
    expect(entry.category).toBe("other");
    expect(entry.categoryLabel).toBe("Future Section");
    expect(entry.displayName).toBe("Future runtime");
  });

  it("marks defaults from defaults.* and both vprogram contract maps", () => {
    expect(byId(catalog, "rootfs:ubuntu26").defaultFor).toEqual([
      "Rootfs default",
    ]);
    expect(byId(catalog, "vprogram_runtimes:exec-1.3").isDefault).toBe(true);
    expect(byId(catalog, "vprogram_runtimes:exec-1.3").defaultFor).toEqual([
      "aleph.exec/1 default",
    ]);
    expect(byId(catalog, "vprogram_runtimes:gpu-1.0").defaultFor).toEqual([
      "aleph.exec/1 (GPU) default",
    ]);
    expect(byId(catalog, "vprogram_runtimes:exec-1.5").isDefault).toBe(false);
  });

  it("parses provenance from descriptions and keeps deprecated entries", () => {
    expect(byId(catalog, "vprogram_runtimes:exec-1.5").provenance).toBe(
      "2.2.1 · 9306fe9f",
    );
    expect(byId(catalog, "rootfs:ubuntu26").provenance).toBeNull();
    expect(byId(catalog, "rootfs:debian12").deprecated).toBe(true);
  });

  it("sorts by category order then natural key order", () => {
    const ordered = catalog.entries.map((entry) => entry.id);
    expect(ordered.indexOf("rootfs:debian12")).toBeLessThan(
      ordered.indexOf("runtimes:python3.12"),
    );
    expect(ordered.indexOf("runtimes:python3.12")).toBeLessThan(
      ordered.indexOf("instance_runtimes:snp-1.2"),
    );
    expect(ordered.indexOf("vprogram_runtimes:exec-1.3")).toBeLessThan(
      ordered.indexOf("vprogram_runtimes:exec-1.5"),
    );
    expect(
      compareVmImageEntries(
        byId(catalog, "vprogram_runtimes:exec-1.3"),
        byId(catalog, "vprogram_runtimes:exec-1.5"),
      ),
    ).toBeLessThan(0);
  });

  it("handles missing/empty aggregates and skips malformed entries", () => {
    expect(buildVmImagesCatalog(null).entries).toEqual([]);
    expect(buildVmImagesCatalog({}).defaults.rootfs).toBeNull();
    const malformed = buildVmImagesCatalog({
      rootfs: {
        bad: { hash: "" },
        alsoBad: {} as never,
      },
    });
    expect(malformed.entries).toEqual([]);
  });
});

describe("parseVmImageProvenance", () => {
  it("extracts version and short revision when present", () => {
    expect(
      parseVmImageProvenance("aleph-snp-attest 2.2.1, aleph-vm@9306fe9f"),
    ).toBe("2.2.1 · 9306fe9f");
    expect(
      parseVmImageProvenance("aleph-snp-instance 2026.09.03, aleph-vm@f6f6b728"),
    ).toBe("2026.09.03 · f6f6b728");
  });

  it("falls back to version-only / null", () => {
    expect(parseVmImageProvenance("release 1.2.3")).toBe("1.2.3");
    expect(parseVmImageProvenance("Ubuntu Resolute, cloud-init enabled")).toBeNull();
    expect(parseVmImageProvenance(null)).toBeNull();
  });
});

describe("filterVmImages + helpers", () => {
  const entries = buildVmImagesCatalog(RAW).entries;

  it("searches key, display name, description and hash", () => {
    const byKey = filterVmImages(entries, { query: "ubuntu26" });
    expect(byKey.map((e) => e.id)).toEqual(["rootfs:ubuntu26"]);
    const byDescription = filterVmImages(entries, { query: "bookworm" });
    expect(byDescription.map((e) => e.id)).toEqual(["rootfs:debian12"]);
    const byHash = filterVmImages(entries, { query: "HASH-TDX" });
    expect(byHash.map((e) => e.id)).toEqual(["vprogram_runtimes:tdx-1.1"]);
  });

  it("filters by category, contract, and deprecated visibility", () => {
    expect(
      filterVmImages(entries, { category: "rootfs" }).map((e) => e.id),
    ).toEqual(["rootfs:debian12", "rootfs:ubuntu26"]);
    expect(
      filterVmImages(entries, { contract: "aleph.compose/1" }).map((e) => e.id),
    ).toEqual(["vprogram_runtimes:compose-1.5"]);
    expect(
      filterVmImages(entries, { showDeprecated: false }).some(
        (e) => e.deprecated,
      ),
    ).toBe(false);
    expect(
      filterVmImages(entries).some((e) => e.deprecated),
    ).toBe(true);
  });

  it("counts by category, lists contracts, and labels platforms", () => {
    expect(countVmImagesByCategory(entries)).toEqual({
      rootfs: 2,
      runtime: 1,
      firmware: 1,
      instance_runtime: 2,
      vprogram_runtime: 5,
      other: 1,
    });
    expect(vmImageContracts(entries)).toEqual([
      "aleph.compose/1",
      "aleph.exec/1",
    ]);
    expect(platformLabel("sev_snp")).toBe("SEV-SNP");
    expect(platformLabel("tdx")).toBe("Intel TDX");
    expect(platformLabel(null)).toBeNull();
    expect(titleCaseSection("future_section")).toBe("Future Section");
  });
});
