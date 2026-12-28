import { textSearch } from "@/lib/filters";
import type {
  RawVmImageDefaults,
  RawVmImageEntry,
  RawVmImagesAggregate,
  VmImageCategory,
  VmImageDefaults,
  VmImageEntry,
  VmImagesCatalog,
} from "@/api/vm-images-types";

export const VM_IMAGE_CATEGORIES: readonly VmImageCategory[] = [
  "rootfs",
  "runtime",
  "firmware",
  "instance_runtime",
  "vprogram_runtime",
  "other",
] as const;

export const VM_IMAGE_CATEGORY_META: Record<
  VmImageCategory,
  { label: string; tabLabel: string }
> = {
  rootfs: { label: "Rootfs", tabLabel: "Rootfs" },
  runtime: { label: "Program runtime", tabLabel: "Program runtimes" },
  firmware: { label: "Firmware", tabLabel: "Firmwares" },
  instance_runtime: {
    label: "Instance runtime",
    tabLabel: "Instance runtimes",
  },
  vprogram_runtime: {
    label: "V-PROGRAM runtime",
    tabLabel: "V-PROGRAM runtimes",
  },
  other: { label: "Other", tabLabel: "Other" },
};

const KNOWN_SECTIONS: readonly string[] = [
  "rootfs",
  "runtimes",
  "firmwares",
  "instance_runtimes",
  "vprogram_runtimes",
] as const;

const RESERVED_SECTIONS = new Set([
  "defaults",
  "vprogram_contracts",
  "vprogram_gpu_contracts",
]);

const SECTION_TO_CATEGORY: Record<string, VmImageCategory> = {
  rootfs: "rootfs",
  runtimes: "runtime",
  firmwares: "firmware",
  instance_runtimes: "instance_runtime",
  vprogram_runtimes: "vprogram_runtime",
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function stringRecord(value: unknown): Record<string, string> {
  const record = asRecord(value);
  if (!record) return {};
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(record)) {
    const str = nonEmptyString(raw);
    if (str) out[key] = str;
  }
  return out;
}

export function platformLabel(platform: string | null): string | null {
  if (!platform) return null;
  if (platform === "sev_snp") return "SEV-SNP";
  if (platform === "tdx") return "Intel TDX";
  return platform;
}

export function titleCaseSection(section: string): string {
  return section
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * Parse a compact version/provenance hint from an aggregate description.
 * Examples: "aleph-snp-attest 2.2.1, aleph-vm@9306fe9f" -> "2.2.1 · 9306fe9f".
 * Manifest details in the detail panel are authoritative when resolved.
 */
export function parseVmImageProvenance(
  description: string | null,
): string | null {
  if (!description) return null;
  const revMatch = description.match(/aleph-vm@([0-9a-f]{6,})/i);
  const versionMatch = description.match(/\b\d+(?:\.\d+){1,3}\b/);
  const rev = revMatch?.[1]?.slice(0, 8) ?? null;
  const version = versionMatch?.[0] ?? null;
  if (version && rev) return `${version} · ${rev}`;
  if (version) return version;
  if (rev) return rev;
  return null;
}

function categoryLabelFor(
  category: VmImageCategory,
  section: string,
  key: string,
): string {
  switch (category) {
    case "rootfs":
      return "Rootfs";
    case "runtime":
      return "Program runtime";
    case "firmware":
      return "Firmware";
    case "instance_runtime":
      if (key.startsWith("snp-gpu-")) {
        return "Instance runtime (confidential GPU)";
      }
      if (key.startsWith("snp-")) {
        return "Instance runtime (SEV-SNP)";
      }
      return "Instance runtime";
    case "vprogram_runtime":
      if (key.startsWith("exec-")) return "V-PROGRAM runtime (exec)";
      if (key.startsWith("compose-")) return "V-PROGRAM runtime (compose)";
      if (key.startsWith("gpu-")) {
        return "V-PROGRAM runtime (confidential GPU)";
      }
      if (key.startsWith("tdx-")) return "V-PROGRAM runtime (Intel TDX)";
      return "V-PROGRAM runtime";
    case "other": {
      const label = titleCaseSection(section);
      return label || "Other";
    }
  }
}

function contractFor(
  category: VmImageCategory,
  key: string,
  declared: string | null,
): string | null {
  if (declared) return declared;
  if (category !== "vprogram_runtime") return null;
  if (key.startsWith("compose-")) return "aleph.compose/1";
  if (
    key.startsWith("exec-") ||
    key.startsWith("gpu-") ||
    key.startsWith("tdx-")
  ) {
    return "aleph.exec/1";
  }
  return null;
}

function platformFor(category: VmImageCategory, key: string): string | null {
  if (category === "instance_runtime") {
    return key.startsWith("snp-") ? "sev_snp" : null;
  }
  if (category === "vprogram_runtime") {
    if (key.startsWith("tdx-")) return "tdx";
    if (
      key.startsWith("exec-") ||
      key.startsWith("compose-") ||
      key.startsWith("gpu-")
    ) {
      return "sev_snp";
    }
  }
  return null;
}

function gpuFor(category: VmImageCategory, key: string): boolean {
  if (category === "instance_runtime") return key.startsWith("snp-gpu-");
  if (category === "vprogram_runtime") return key.startsWith("gpu-");
  return false;
}

function buildVmImageDefaults(raw: RawVmImagesAggregate): VmImageDefaults {
  const defaults = asRecord(raw.defaults) as RawVmImageDefaults | null;
  return {
    rootfs: nonEmptyString(defaults?.rootfs),
    runtime: nonEmptyString(defaults?.runtime),
    firmware: nonEmptyString(defaults?.firmware),
    instanceRuntime: nonEmptyString(defaults?.instance_runtime),
    vprogramModels: stringRecord(defaults?.vprogram_models),
    vprogramContracts: stringRecord(raw.vprogram_contracts),
    vprogramGpuContracts: stringRecord(raw.vprogram_gpu_contracts),
  };
}

function buildDefaultLabels(
  defaults: VmImageDefaults,
): Map<string, string[]> {
  const labels = new Map<string, string[]>();
  const add = (section: string, key: string | null, label: string) => {
    if (!key) return;
    const id = `${section}:${key}`;
    const existing = labels.get(id) ?? [];
    if (!existing.includes(label)) existing.push(label);
    labels.set(id, existing);
  };

  add("rootfs", defaults.rootfs, "Rootfs default");
  add("runtimes", defaults.runtime, "Program runtime default");
  add("firmwares", defaults.firmware, "Firmware default");
  add(
    "instance_runtimes",
    defaults.instanceRuntime,
    "Instance runtime default",
  );
  for (const [contract, key] of Object.entries(defaults.vprogramContracts)) {
    add("vprogram_runtimes", key, `${contract} default`);
  }
  for (const [contract, key] of Object.entries(defaults.vprogramGpuContracts)) {
    add("vprogram_runtimes", key, `${contract} (GPU) default`);
  }
  return labels;
}

function collectSections(raw: RawVmImagesAggregate): string[] {
  const extra = Object.keys(raw)
    .filter(
      (section) =>
        !KNOWN_SECTIONS.includes(section) &&
        !RESERVED_SECTIONS.has(section),
    )
    .sort();
  return [...KNOWN_SECTIONS, ...extra];
}

function transformVmImageEntry(
  section: string,
  key: string,
  raw: RawVmImageEntry,
  defaultLabels: Map<string, string[]>,
): VmImageEntry {
  const category = SECTION_TO_CATEGORY[section] ?? "other";
  const description = nonEmptyString(raw.description);
  const displayName = nonEmptyString(raw.display_name) ?? key;
  const contract = contractFor(
    category,
    key,
    nonEmptyString(raw.contract),
  );
  const platform = platformFor(category, key);
  const gpu = gpuFor(category, key);
  const id = `${section}:${key}`;
  const defaultFor = defaultLabels.get(id) ?? [];
  return {
    id,
    section,
    key,
    hash: raw.hash.trim(),
    displayName,
    description,
    deprecated: raw.deprecated === true,
    contract,
    category,
    categoryLabel: categoryLabelFor(category, section, key),
    platform,
    gpu,
    defaultFor,
    isDefault: defaultFor.length > 0,
    provenance: parseVmImageProvenance(description),
  };
}

export function compareVmImageEntries(
  a: VmImageEntry,
  b: VmImageEntry,
): number {
  const categoryDelta =
    VM_IMAGE_CATEGORIES.indexOf(a.category) -
    VM_IMAGE_CATEGORIES.indexOf(b.category);
  if (categoryDelta !== 0) return categoryDelta;
  const keyDelta = a.key.localeCompare(b.key, undefined, {
    numeric: true,
    sensitivity: "base",
  });
  if (keyDelta !== 0) return keyDelta;
  const sectionDelta = a.section.localeCompare(b.section);
  if (sectionDelta !== 0) return sectionDelta;
  return a.hash.localeCompare(b.hash);
}

export function buildVmImagesCatalog(
  raw: RawVmImagesAggregate | null | undefined,
): VmImagesCatalog {
  if (!raw) {
    return {
      entries: [],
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
  }

  const defaults = buildVmImageDefaults(raw);
  const defaultLabels = buildDefaultLabels(defaults);
  const entries: VmImageEntry[] = [];

  for (const section of collectSections(raw)) {
    const rows = asRecord(raw[section]);
    if (!rows) continue;
    for (const [key, value] of Object.entries(rows)) {
      const entry = asRecord(value) as RawVmImageEntry | null;
      if (!entry) continue;
      const hash = nonEmptyString(entry.hash);
      if (!hash) continue;
      entries.push(
        transformVmImageEntry(
          section,
          key,
          { ...entry, hash },
          defaultLabels,
        ),
      );
    }
  }

  entries.sort(compareVmImageEntries);
  return { entries, defaults };
}

export function isManifestCategory(category: VmImageCategory): boolean {
  return category === "instance_runtime" || category === "vprogram_runtime";
}

export function countVmImagesByCategory(
  entries: VmImageEntry[],
): Record<VmImageCategory, number> {
  const counts: Record<VmImageCategory, number> = {
    rootfs: 0,
    runtime: 0,
    firmware: 0,
    instance_runtime: 0,
    vprogram_runtime: 0,
    other: 0,
  };
  for (const entry of entries) {
    counts[entry.category]++;
  }
  return counts;
}

export type VmImageFilters = {
  category?: VmImageCategory;
  query?: string;
  contract?: string;
  /** Defaults to true — deprecated entries stay visible until hidden. */
  showDeprecated?: boolean;
};

export function filterVmImages(
  entries: VmImageEntry[],
  filters: VmImageFilters = {},
): VmImageEntry[] {
  let result = entries;
  if (filters.contract && filters.contract !== "all") {
    result = result.filter((entry) => entry.contract === filters.contract);
  }
  if (filters.showDeprecated === false) {
    result = result.filter((entry) => !entry.deprecated);
  }
  if (filters.query && filters.query.trim() !== "") {
    result = textSearch(result, filters.query, (entry) => [
      entry.key,
      entry.displayName,
      entry.description,
      entry.hash,
    ]);
  }
  if (filters.category) {
    result = result.filter((entry) => entry.category === filters.category);
  }
  return result;
}

export function vmImageContracts(entries: VmImageEntry[]): string[] {
  return [
    ...new Set(
      entries
        .map((entry) => entry.contract)
        .filter((contract): contract is string => contract != null),
    ),
  ].sort();
}
