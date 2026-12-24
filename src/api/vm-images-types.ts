// --- Raw vm-images aggregate (api2.aleph.im, snake_case) ---

export type RawVmImageEntry = {
  hash: string;
  display_name?: string | null;
  description?: string | null;
  deprecated?: boolean;
  contract?: string | null;
  [key: string]: unknown;
};

export type RawVmImageDefaults = {
  rootfs?: string;
  runtime?: string;
  firmware?: string;
  instance_runtime?: string;
  vprogram_models?: Record<string, string>;
  [key: string]: unknown;
};

export type RawVmImagesAggregate = {
  rootfs?: Record<string, RawVmImageEntry>;
  runtimes?: Record<string, RawVmImageEntry>;
  firmwares?: Record<string, RawVmImageEntry>;
  instance_runtimes?: Record<string, RawVmImageEntry>;
  vprogram_runtimes?: Record<string, RawVmImageEntry>;
  defaults?: RawVmImageDefaults;
  vprogram_contracts?: Record<string, string>;
  vprogram_gpu_contracts?: Record<string, string>;
  [key: string]: unknown;
};

// --- Catalog app types ---

export type VmImageCategory =
  | "rootfs"
  | "runtime"
  | "firmware"
  | "instance_runtime"
  | "vprogram_runtime"
  | "other";

export type VmImageEntry = {
  /** Unique stable id: `<section>:<key>`. */
  id: string;
  section: string;
  key: string;
  hash: string;
  displayName: string;
  description: string | null;
  deprecated: boolean;
  contract: string | null;
  category: VmImageCategory;
  categoryLabel: string;
  platform: string | null;
  gpu: boolean;
  /** Human labels of defaults that point at this entry. */
  defaultFor: string[];
  isDefault: boolean;
  /** Parsed from description as a list-view fallback ("2.2.1 · 9306fe9f"). */
  provenance: string | null;
};

export type VmImageDefaults = {
  rootfs: string | null;
  runtime: string | null;
  firmware: string | null;
  instanceRuntime: string | null;
  vprogramModels: Record<string, string>;
  vprogramContracts: Record<string, string>;
  vprogramGpuContracts: Record<string, string>;
};

export type VmImagesCatalog = {
  entries: VmImageEntry[];
  defaults: VmImageDefaults;
};

// --- STORE message resolution ---

export type ApiStoreMessage = {
  item_hash: string;
  type: string;
  sender?: string;
  chain?: string;
  time?: number;
  content?: {
    item_hash?: string;
    item_type?: string;
    address?: string;
    time?: number;
    mime_type?: string;
  };
};

export type StoreMessageInfo = {
  messageHash: string;
  itemHash: string;
  itemType: string;
  address: string | null;
  timeSec: number | null;
  mimeType: string | null;
};

// --- Runtime manifests (aleph-instance-runtime / aleph-vprogram-runtime) ---

export type RuntimeAttestation = {
  protocol?: string;
  version?: string;
  transport?: { type?: string; port?: number };
};

export type RuntimeBundle = {
  ref?: string;
  sha256?: string;
  size?: number;
  members?: Record<string, string>;
};

export type RuntimeBoot = {
  method?: string;
  cpu_models?: string[];
  kernel_hashes?: boolean;
  platform_roothash?: string;
  cmdline_template?: string;
};

export type RuntimeGpuBoard = {
  name?: string;
  chip_sku?: string;
  project?: string;
  project_sku?: string;
  [key: string]: unknown;
};

export type RuntimeGpuArch = {
  accepted_models?: string[];
  boards?: Record<string, RuntimeGpuBoard[]>;
};

export type RuntimeGpu = {
  vendor?: string;
  driver_version?: string;
  archs?: Record<string, RuntimeGpuArch>;
};

export type RuntimeWorkload = {
  contract?: string;
  upstream_port?: number;
};

export type RuntimeSource = {
  repo?: string;
  rev?: string;
  build?: string;
};

export type RuntimeMeasurements = {
  mrtd?: string;
  rtmr1?: string;
  rtmr2?: string;
};

export type RuntimeManifest = {
  format?: string;
  format_version?: number;
  name?: string;
  version?: string;
  platform?: string;
  attestation?: RuntimeAttestation[];
  boot?: RuntimeBoot;
  bundle?: RuntimeBundle;
  gpu?: RuntimeGpu;
  workload?: RuntimeWorkload;
  measurements?: RuntimeMeasurements;
  source?: RuntimeSource;
  [key: string]: unknown;
};
