import type {
  AddressCosts,
  AlephMessage,
  AlephMessageInfo,
  ApiAddressBalanceResponse,
  ApiAddressCostsResponse,
  ApiGpu,
  ApiHistoryRow,
  ApiNodeRow,
  ApiStats,
  ApiVmRow,
  AuthorizationResponse,
  GpuDevice,
  HistoryRow,
  Node,
  NodeDetail,
  NodeFilters,
  NodeResources,
  NodeStatus,
  PaginatedResponse,
  VM,
  VmDetail,
  VmFilters,
} from "@/api/types";
import type {
  ApiStoreMessage,
  RawVmImagesAggregate,
  RuntimeManifest,
  StoreMessageInfo,
  VmImagesCatalog,
} from "@/api/vm-images-types";
import {
  applyRetentionWindow,
  dropStaleRemovedNodes,
  retentionCutoffMs,
} from "@/lib/filters";
import { buildVmImagesCatalog } from "@/lib/vm-images";

export function getBaseUrl(): string {
  if (typeof window !== "undefined") {
    const params = new URLSearchParams(window.location.search);
    const override = params.get("api");
    if (override) return override;
  }
  return (
    process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:8081"
  );
}

async function fetchApi<T>(path: string): Promise<T> {
  const res = await fetch(`${getBaseUrl()}${path}`);
  if (!res.ok) {
    throw new Error(
      `API error: ${res.status} ${res.statusText} for ${path}`,
    );
  }
  return res.json() as Promise<T>;
}

const MAX_PAGE_SIZE = 200;

// Page batch size for the unfiltered VM list. 7d is the default retention
// window and currently spans ~40 pages, so a single 50-page wave covers it
// without firing the full 181-page fan-out. Wider windows continue in
// additional waves until the cutoff is crossed.
const VM_LIST_BATCH_PAGES = 50;

// Server-side search collects up to this many pages (200 rows each) per
// matched field so a broad substring cannot turn a lookup into a full fan-out.
const MAX_SEARCH_PAGES = 5;

async function fetchPage<T>(
  path: string,
  page: number,
): Promise<PaginatedResponse<T>> {
  const separator = path.includes("?") ? "&" : "?";
  return fetchApi<PaginatedResponse<T>>(
    `${path}${separator}page=${page}&page_size=${MAX_PAGE_SIZE}`,
  );
}

async function fetchAllPages<T>(path: string): Promise<T[]> {
  const firstPage = await fetchPage<T>(path, 1);
  if (firstPage.pagination.total_pages <= 1) {
    return firstPage.items;
  }
  const remaining = Array.from(
    { length: firstPage.pagination.total_pages - 1 },
    (_, i) => fetchPage<T>(path, i + 2),
  );
  const pages = await Promise.all(remaining);
  return [firstPage, ...pages].flatMap((p) => p.items);
}

/**
 * Fetch the VM list in page waves, stopping once a wave's last page is
 * entirely older than `cutoff`. The scheduler orders `/api/v1/vms` by
 * `updated_at DESC` and bumps `updated_at` on every write that also sets
 * `last_observed_at` or `allocated_at`, so rows past the cutoff cannot pass
 * the client-side retention window. `cutoff === null` fetches every page.
 *
 * The final wave may include a few pages past the boundary; the caller filters
 * them out with `applyRetentionWindow`, preserving the exact
 * `max(lastObservedAt, updatedAt, allocatedAt)` semantics.
 */
async function fetchVmPagesBatched(
  path: string,
  cutoff: number | null,
): Promise<ApiVmRow[]> {
  const pages = new Map<number, ApiVmRow[]>();
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const end =
      page === 1
        ? VM_LIST_BATCH_PAGES
        : Math.min(page + VM_LIST_BATCH_PAGES - 1, totalPages);
    const pageNumbers = Array.from(
      { length: end - page + 1 },
      (_, i) => page + i,
    );
    const fetched = await Promise.all(
      pageNumbers.map((p) => fetchPage<ApiVmRow>(path, p)),
    );

    if (page === 1) {
      totalPages = fetched[0]?.pagination.total_pages ?? 1;
    }
    for (let i = 0; i < pageNumbers.length; i++) {
      const pageNumber = pageNumbers[i]!;
      if (pageNumber > totalPages) break;
      pages.set(pageNumber, fetched[i]?.items ?? []);
    }

    const lastPage = Math.min(end, totalPages);
    if (lastPage >= totalPages) break;
    if (cutoff != null) {
      const newest = pages.get(lastPage)?.[0]?.updated_at;
      if (!newest || new Date(newest).getTime() < cutoff) break;
    }
    page = lastPage + 1;
  }

  const maxPage = Math.max(...pages.keys());
  const rows: ApiVmRow[] = [];
  for (let p = 1; p <= maxPage; p++) {
    rows.push(...(pages.get(p) ?? []));
  }
  return rows;
}

// --- Transform helpers ---

function computeUsagePct(
  total: number | null,
  available: number | null,
): number {
  if (!total || available == null) return 0;
  return Math.round((1 - available / total) * 100);
}

function transformNodeStatus(
  raw: ApiNodeRow["status"],
): NodeStatus {
  const map: Record<ApiNodeRow["status"], NodeStatus> = {
    Healthy: "healthy",
    Unreachable: "unreachable",
    Unknown: "unknown",
    removed: "removed",
  };
  return map[raw];
}

function transformGpu(raw: ApiGpu): GpuDevice {
  return {
    vendor: raw.vendor,
    model: raw.model,
    deviceName: raw.device_name,
  };
}

function transformNodeResources(
  raw: ApiNodeRow,
): NodeResources | null {
  if (raw.vcpus_total == null && raw.memory_total_mb == null) {
    return null;
  }
  return {
    vcpusTotal: raw.vcpus_total ?? 0,
    memoryTotalMb: raw.memory_total_mb ?? 0,
    diskTotalMb: raw.disk_total_mb ?? 0,
    vcpusAvailable: raw.vcpus_available ?? 0,
    memoryAvailableMb: raw.memory_available_mb ?? 0,
    diskAvailableMb: raw.disk_available_mb ?? 0,
    cpuUsagePct: computeUsagePct(
      raw.vcpus_total,
      raw.vcpus_available,
    ),
    memoryUsagePct: computeUsagePct(
      raw.memory_total_mb,
      raw.memory_available_mb,
    ),
    diskUsagePct: computeUsagePct(
      raw.disk_total_mb,
      raw.disk_available_mb,
    ),
  };
}

function transformNode(raw: ApiNodeRow): Node {
  return {
    hash: raw.node_hash,
    name: raw.name,
    address: raw.address,
    status: transformNodeStatus(raw.status),
    staked: raw.staked,
    resources: transformNodeResources(raw),
    vmCount: raw.vm_count,
    updatedAt: raw.updated_at,
    owner: raw.owner,
    supportsIpv6: raw.supports_ipv6,
    discoveredAt: raw.discovered_at,
    gpus: {
      used: raw.gpus.used.map(transformGpu),
      available: raw.gpus.available.map(transformGpu),
    },
    confidentialComputing: raw.confidential_computing_enabled,
    cpuArchitecture: raw.cpu_architecture,
    cpuVendor: raw.cpu_vendor,
    cpuFeatures: raw.cpu_features,
  };
}

export function transformVm(raw: ApiVmRow): VM {
  return {
    hash: raw.vm_hash,
    name: raw.name ?? null,
    type: raw.vm_type,
    allocatedNode: raw.allocated_node,
    observedNodes: raw.observed_nodes ?? [],
    status: raw.status,
    requirements: {
      vcpus: raw.requirements_vcpus,
      memoryMb: raw.requirements_memory_mb,
      diskMb: raw.requirements_disk_mb,
    },
    paymentStatus: raw.payment_status,
    updatedAt: raw.updated_at,
    allocatedAt: raw.allocated_at,
    lastObservedAt: raw.last_observed_at,
    paymentType: raw.payment_type,
    gpuRequirements: raw.gpu_requirements.map(transformGpu),
    requiresConfidential: raw.requires_confidential,
    schedulingStatus: raw.scheduling_status,
    migrationTarget: raw.migration_target,
    migrationStartedAt: raw.migration_started_at,
    owner: raw.owner,
  };
}

function transformHistory(raw: ApiHistoryRow): HistoryRow {
  return {
    id: raw.id,
    vmHash: raw.vm_hash,
    nodeHash: raw.node_hash,
    action: raw.action,
    reason: raw.reason,
    timestamp: raw.timestamp,
  };
}

// --- Filter helpers ---

function applyNodeFilters(
  nodes: Node[],
  filters?: NodeFilters,
): Node[] {
  let result = nodes;
  if (filters?.status) {
    result = result.filter((n) => n.status === filters.status);
  }
  if (filters?.hasVms) {
    result = result.filter((n) => n.vmCount > 0);
  }
  return result;
}

// --- Public API ---

export async function getNodes(
  filters?: NodeFilters,
): Promise<Node[]> {
  const raw = await fetchAllPages<ApiNodeRow>("/api/v1/nodes");
  const nodes = dropStaleRemovedNodes(raw.map(transformNode), Date.now());
  return applyNodeFilters(nodes, filters);
}

export async function getNode(
  hash: string,
): Promise<NodeDetail> {
  const [rawNode, rawVms, rawHistory] = await Promise.all([
    fetchApi<ApiNodeRow>(`/api/v1/nodes/${hash}`),
    fetchAllPages<ApiVmRow>(`/api/v1/vms?node=${hash}`).catch(
      () => [] as ApiVmRow[],
    ),
    fetchAllPages<ApiHistoryRow>(
      `/api/v1/nodes/${hash}/history`,
    ).catch(() => [] as ApiHistoryRow[]),
  ]);
  return {
    ...transformNode(rawNode),
    vms: rawVms.map(transformVm),
    history: rawHistory.map(transformHistory),
  };
}

function isNarrowVmQuery(filters?: VmFilters): boolean {
  if (!filters) return false;
  const status = filters.status;
  const hasStatus =
    typeof status === "string" ? Boolean(status) : (status?.length ?? 0) > 0;
  return Boolean(
    filters.owner ||
      filters.sender ||
      hasStatus ||
      filters.schedulingStatus ||
      filters.node,
  );
}

export async function getVMs(filters?: VmFilters): Promise<VM[]> {
  const params = new URLSearchParams();
  if (filters?.status) {
    const status =
      typeof filters.status === "string"
        ? filters.status
        : filters.status.join(",");
    if (status) params.set("status", status);
  }
  if (filters?.node) params.set("node", filters.node);
  if (filters?.owner) params.set("owners", filters.owner);
  if (filters?.sender) params.set("sender", filters.sender);
  if (filters?.schedulingStatus) {
    params.set("scheduling_status", filters.schedulingStatus);
  }
  const qs = params.toString();
  const path = `/api/v1/vms${qs ? `?${qs}` : ""}`;
  const retention = filters?.retention;
  const now = Date.now();

  if (retention === undefined || isNarrowVmQuery(filters)) {
    const raw = await fetchAllPages<ApiVmRow>(path);
    const vms = raw.map(transformVm);
    return retention
      ? applyRetentionWindow(vms, retention, now)
      : vms;
  }

  const cutoff = retentionCutoffMs(retention, now);
  const raw = await fetchVmPagesBatched(path, cutoff);
  return applyRetentionWindow(raw.map(transformVm), retention, now);
}

/**
 * First page of the updated-at-descending VM list — the candidates for the
 * Overview "Latest VMs" card. Avoids fanning out the whole fleet just to
 * sort the newest 100 rows.
 */
export async function getLatestVMs(limit = 200): Promise<VM[]> {
  const page = await fetchPage<ApiVmRow>("/api/v1/vms", 1);
  return page.items.slice(0, limit).map(transformVm);
}

async function fetchSearchPages(
  param: "vm_hash" | "name" | "node",
  query: string,
): Promise<ApiVmRow[]> {
  const base = `/api/v1/vms?${param}=${encodeURIComponent(query)}`;
  const firstPage = await fetchPage<ApiVmRow>(base, 1);
  if (firstPage.pagination.total_pages <= 1) return firstPage.items;
  const lastPage = Math.min(
    firstPage.pagination.total_pages,
    MAX_SEARCH_PAGES,
  );
  const remaining = Array.from(
    { length: lastPage - 1 },
    (_, i) => fetchPage<ApiVmRow>(base, i + 2),
  );
  const pages = await Promise.all(remaining);
  return [firstPage, ...pages].flatMap((p) => p.items);
}

/**
 * All-time lookup used when a search has no match in the retention-bounded
 * dataset. Queries the scheduler's server-side hash-prefix, name-substring,
 * and allocated-node-prefix filters in parallel, then dedupes by hash.
 */
export async function getVMsBySearch(query: string): Promise<VM[]> {
  const q = query.trim();
  if (!q) return [];
  const [byHash, byName, byNode] = await Promise.all([
    fetchSearchPages("vm_hash", q),
    fetchSearchPages("name", q),
    fetchSearchPages("node", q),
  ]);
  const seen = new Set<string>();
  const rows: ApiVmRow[] = [];
  for (const group of [byHash, byName, byNode]) {
    for (const row of group) {
      if (seen.has(row.vm_hash)) continue;
      seen.add(row.vm_hash);
      rows.push(row);
    }
  }
  rows.sort(
    (a, b) =>
      new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
  );
  return rows.map(transformVm);
}

export async function getVM(hash: string): Promise<VmDetail> {
  const [rawVm, rawHistory] = await Promise.all([
    fetchApi<ApiVmRow>(`/api/v1/vms/${hash}`),
    fetchAllPages<ApiHistoryRow>(
      `/api/v1/vms/${hash}/history`,
    ).catch(() => [] as ApiHistoryRow[]),
  ]);
  return {
    ...transformVm(rawVm),
    history: rawHistory.map(transformHistory),
  };
}

export async function getStats(): Promise<ApiStats> {
  return fetchApi<ApiStats>("/api/v1/stats");
}

// --- Aleph Message API (api2.aleph.im) ---

export function getAlephBaseUrl(): string {
  return (
    process.env["NEXT_PUBLIC_ALEPH_API_URL"] ??
    "https://api2.aleph.im"
  );
}

export function getCreditApiBaseUrl(): string {
  return (
    process.env["NEXT_PUBLIC_CREDIT_API_URL"] ??
    "https://credit.aleph.im"
  );
}

export async function getAddressCosts(address: string): Promise<AddressCosts> {
  const params = new URLSearchParams({ address });
  const url = `${getAlephBaseUrl()}/api/v0/costs?${params.toString()}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(
      `Aleph API error: ${res.status} for costs of ${address}`,
    );
  }
  const raw = (await res.json()) as ApiAddressCostsResponse;
  const totalConsumedCredits = Number(
    raw.summary?.total_consumed_credits,
  );
  const creditRatePerSecond = Number(raw.summary?.total_cost_credit ?? 0);
  const resourceCount = Number(raw.summary?.resource_count ?? 0);
  if (
    !Number.isFinite(totalConsumedCredits) ||
    !Number.isFinite(creditRatePerSecond) ||
    !Number.isFinite(resourceCount)
  ) {
    throw new Error(
      `Aleph API costs response for ${address} has no numeric summary`,
    );
  }
  return {
    totalConsumedCredits,
    creditRatePerSecond,
    resourceCount,
  };
}

export async function getAddressCreditBalance(
  address: string,
): Promise<number> {
  const url =
    `${getAlephBaseUrl()}/api/v0/addresses/${encodeURIComponent(address)}/balance`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(
      `Aleph API error: ${res.status} for balance of ${address}`,
    );
  }
  const raw = (await res.json()) as ApiAddressBalanceResponse;
  const creditBalance = Number(raw.credit_balance ?? 0);
  if (!Number.isFinite(creditBalance)) {
    throw new Error(
      `Aleph API balance response for ${address} has no numeric credit_balance`,
    );
  }
  return creditBalance;
}

const HASHES_PER_BATCH = 100;

async function fetchMessageBatch(
  hashes: string[],
): Promise<AlephMessage[]> {
  const params = new URLSearchParams({
    hashes: hashes.join(","),
  });
  const url = `${getAlephBaseUrl()}/api/v0/messages.json?${params}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Aleph API error: ${res.status} for messages.json`);
  }
  const data = (await res.json()) as {
    messages: AlephMessage[];
  };
  return data.messages;
}

export async function checkHealth(): Promise<boolean> {
  const res = await fetch(`${getBaseUrl()}/health`);
  return res.ok;
}

export async function getWalletMessages(
  address: string,
  messageTypes?: string[],
): Promise<AlephMessage[]> {
  const params = new URLSearchParams({ addresses: address });
  if (messageTypes && messageTypes.length > 0) {
    params.set("message_types", messageTypes.join(","));
  }
  const allMessages: AlephMessage[] = [];
  let page = 1;
  const perPage = 200;

  while (true) {
    params.set("pagination", String(perPage));
    params.set("page", String(page));
    const url = `${getAlephBaseUrl()}/api/v0/messages.json?${params}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(
        `Aleph API error: ${res.status} for messages.json`,
      );
    }
    const data = (await res.json()) as {
      messages: AlephMessage[];
      pagination_total: number;
      pagination_per_page: number;
    };
    allMessages.push(...data.messages);
    if (
      allMessages.length >= data.pagination_total ||
      data.messages.length < perPage
    ) {
      break;
    }
    page++;
  }
  return allMessages;
}

// On-chain ALEPH balance for a list of addresses, returned keyed by the
// lowercased address. The endpoint returns the balance summed across chains
// (ETH + BASE + …) under `balance`. Failures for individual addresses are
// skipped — the resulting map is best-effort, and callers should treat a
// missing entry as "unknown" rather than zero.
const BALANCE_FETCH_BATCH = 20;

export async function getOwnerBalances(
  addresses: string[],
): Promise<Map<string, number>> {
  const balances = new Map<string, number>();
  const unique = [...new Set(addresses)];
  for (let i = 0; i < unique.length; i += BALANCE_FETCH_BATCH) {
    const batch = unique.slice(i, i + BALANCE_FETCH_BATCH);
    const results = await Promise.allSettled(
      batch.map(async (addr): Promise<[string, number]> => {
        const url =
          `${getAlephBaseUrl()}/api/v0/addresses/${addr}/balance`;
        const res = await fetch(url);
        if (!res.ok) {
          throw new Error(`balance ${res.status} for ${addr}`);
        }
        const data = (await res.json()) as { balance?: number };
        return [addr.toLowerCase(), data.balance ?? 0];
      }),
    );
    for (const r of results) {
      if (r.status === "fulfilled") {
        balances.set(r.value[0], r.value[1]);
      }
    }
  }
  return balances;
}

export async function getAuthorizations(
  address: string,
  direction: "granted" | "received",
): Promise<AuthorizationResponse> {
  const url = `${getAlephBaseUrl()}/api/v0/authorizations/${direction}/${address}.json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(
      `Aleph API error: ${res.status} for authorizations/${direction}`,
    );
  }
  return res.json() as Promise<AuthorizationResponse>;
}

// --- Credit Expense API ---

// Historical expenses were copied to the current signer after the
// 2026-10-22 rotation, so only that signer is queried. Messages from any
// other sender are dropped defensively.
const CREDIT_EXPENSE_SENDER_CURRENT =
  "0x7173A783Fa40c609d78aD450Ee4b4aFb697cE254";
const CREDIT_EXPENSE_ROTATION_SEC = Date.UTC(2026, 9, 22) / 1000;
const CREDIT_EXPENSE_SENDERS = CREDIT_EXPENSE_SENDER_CURRENT;
const CORECHANNEL_SENDER =
  "0xF45f6F13BF2A2Eb6Afa83FCC9e530DcF238b5D74";
// FOUNDATION account that publishes credit-rewards-distribution messages.
export const FOUNDATION_DISTRIBUTION_SENDER =
  "0x3a5CC6aBd06B601f4654035d125F9DD2FC992C25";
export const DISTRIBUTION_POST_TYPE = "credit-rewards-distribution";

type ApiCreditEntryWire = {
  address: string;
  amount: number;
  price: number;
  ref: string;
  time: number;
  node_id?: string;
  execution_id?: string;
  size?: number;
};

type ApiCreditExpenseMessage = {
  item_hash: string;
  sender?: string;
  time: number;
  content: {
    // Copies made during the signer migration keep the original post time in
    // `content.time` and a `ref` back to the original message.
    time?: number;
    ref?: string;
    content: {
      tags: string[];
      expense: {
        amount: number;
        count: number;
        credit_price_aleph: number;
        credit_price_usdc: number;
        credits: ApiCreditEntryWire[];
        // Protocol-subsidized holder-tier entries. Same shape as `credits`
        // and same `credit_price_aleph` conversion. Absent on messages that
        // pre-date the 2026-05-14 schema migration; ignored entries with
        // amount:0 land in `hold_excluded` (PROGRAMs/Functions that don't
        // yet support credits).
        hold?: ApiCreditEntryWire[];
        start_date: number;
        end_date: number;
      };
    };
  };
};

import type {
  CCNInfo,
  CRNInfo,
  CreditEntry,
  CreditEntrySource,
  CreditExpense,
  NodeState,
  ApiCorechannelNode,
  ApiResourceNode,
} from "@/api/credit-types";
import type { BuyflowData } from "@/api/buyflow-types";

function toCreditEntry(
  c: ApiCreditEntryWire,
  creditPriceAleph: number,
  source: CreditEntrySource,
): CreditEntry {
  return {
    address: c.address,
    amount: c.amount,
    alephCost: c.amount * creditPriceAleph,
    ref: c.ref,
    timeSec: c.time,
    nodeId: c.node_id ?? null,
    executionId: c.execution_id ?? null,
    source,
  };
}

export function parseCreditMessage(
  msg: ApiCreditExpenseMessage,
): CreditExpense | null {
  const inner = msg.content.content;
  const tags = inner.tags ?? [];
  const expense = inner.expense;
  if (!expense) return null;

  const type = tags.includes("type_storage")
    ? ("storage" as const)
    : tags.includes("type_execution")
      ? ("execution" as const)
      : null;
  if (!type) return null;

  const creditPriceAleph = expense.credit_price_aleph;
  const holdEntries = expense.hold ?? [];

  const credits: CreditEntry[] = [
    ...expense.credits.map((c) => toCreditEntry(c, creditPriceAleph, "credits")),
    ...holdEntries.map((c) => toCreditEntry(c, creditPriceAleph, "hold")),
  ];

  const totalAleph = credits.reduce((sum, c) => sum + c.alephCost, 0);

  return {
    hash: msg.item_hash,
    time: msg.time,
    type,
    totalAleph,
    creditCount: credits.length,
    creditPriceAleph,
    credits,
  };
}

function isTrustedExpenseMessage(msg: ApiCreditExpenseMessage): boolean {
  if (msg.sender !== CREDIT_EXPENSE_SENDER_CURRENT) return false;
  // A migrated copy must carry the original time at the top level. Early
  // copies were stamped with the posting time; drop those because the API's
  // range filter and the expense timestamp both use the top-level time.
  const misdatedCopy =
    msg.content.ref !== undefined &&
    msg.content.time !== undefined &&
    msg.content.time < CREDIT_EXPENSE_ROTATION_SEC &&
    msg.time >= CREDIT_EXPENSE_ROTATION_SEC;
  return !misdatedCopy;
}

export async function getCreditExpenses(
  startDate: number,
  endDate: number,
): Promise<CreditExpense[]> {
  // Single request with high pagination limit — credit expenses are
  // ~2 per hour (storage + execution), so 30 days ≈ 1440 messages.
  const params = new URLSearchParams({
    msgType: "POST",
    contentTypes: "aleph_credit_expense",
    addresses: CREDIT_EXPENSE_SENDERS,
    startDate: String(Math.floor(startDate)),
    endDate: String(Math.floor(endDate)),
    pagination: "10000",
    sort_order: "1",
    sort_by: "tx-time",
  });

  const url = `${getAlephBaseUrl()}/api/v0/messages.json?${params}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Aleph API error: ${res.status}`);
  }
  const data = (await res.json()) as {
    messages: ApiCreditExpenseMessage[];
  };

  const all: CreditExpense[] = [];
  for (const msg of data.messages) {
    if (!isTrustedExpenseMessage(msg)) continue;
    const parsed = parseCreditMessage(msg);
    if (parsed) all.push(parsed);
  }

  return all;
}

const EXECUTION_EXPENSE_TIMEOUT_MS = 60_000;

/**
 * Execution-only slice of the credit-expense feed (`tags=type_execution`).
 * The unfiltered feed is storage-dominated (~112MB/24h); execution-only is
 * ~10MB/24h, ~70MB/7d — callers must keep windows ≤ 7d. Timeout-protected:
 * a missing timeout on the unfiltered fetch is what hung the wallet
 * breakdown (Decision #112).
 */
export async function getExecutionExpenses(
  startDate: number,
  endDate: number,
): Promise<CreditExpense[]> {
  const params = new URLSearchParams({
    msgType: "POST",
    contentTypes: "aleph_credit_expense",
    tags: "type_execution",
    addresses: CREDIT_EXPENSE_SENDERS,
    startDate: String(Math.floor(startDate)),
    endDate: String(Math.floor(endDate)),
    pagination: "10000",
    sort_order: "1",
    sort_by: "tx-time",
  });

  const url = `${getAlephBaseUrl()}/api/v0/messages.json?${params}`;
  let res: Response;
  try {
    res = await fetch(url, {
      signal: AbortSignal.timeout(EXECUTION_EXPENSE_TIMEOUT_MS),
    });
  } catch {
    throw new Error("Aleph API (execution expenses) unreachable (timeout)");
  }
  if (!res.ok) {
    throw new Error(`Aleph API error: ${res.status}`);
  }
  const data = (await res.json()) as { messages: ApiCreditExpenseMessage[] };

  const all: CreditExpense[] = [];
  for (const msg of data.messages) {
    if (!isTrustedExpenseMessage(msg)) continue;
    const parsed = parseCreditMessage(msg);
    if (parsed) all.push(parsed);
  }
  return all;
}

export async function getNodeState(): Promise<NodeState> {
  const url = `${getAlephBaseUrl()}/api/v0/aggregates/${CORECHANNEL_SENDER}.json?keys=corechannel`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Aleph API error: ${res.status} for aggregates`);
  }
  const data = (await res.json()) as {
    data: {
      corechannel: {
        nodes: ApiCorechannelNode[];
        resource_nodes: ApiResourceNode[];
      };
    };
  };

  const channel = data.data.corechannel;
  const ccns = new Map<string, CCNInfo>();
  const crns = new Map<string, CRNInfo>();

  for (const n of channel.nodes ?? []) {
    ccns.set(n.hash, {
      hash: n.hash,
      name: n.name,
      owner: n.owner,
      reward: n.reward,
      score: n.score,
      status: n.status,
      stakers: n.stakers,
      totalStaked: n.total_staked,
      inactiveSince: n.inactive_since ?? null,
      resourceNodes: n.resource_nodes ?? [],
    });
  }

  for (const r of channel.resource_nodes ?? []) {
    crns.set(r.hash, {
      hash: r.hash,
      name: r.name,
      owner: r.owner,
      reward: r.reward,
      score: r.score,
      status: r.status,
      inactiveSince: r.inactive_since ?? null,
      parent: r.parent ?? null,
    });
  }

  return { ccns, crns };
}

// Deploy wallet that publishes the signed `buyflow` aggregate (the buy-side
// revenue mirror). See aleph-buyflow-dashboard.
const BUYFLOW_SENDER = "0x246B97e5Ce59E445C6206cE5BB8663e2Bae06a50";

export async function getBuyflow(): Promise<BuyflowData> {
  const url = `${getAlephBaseUrl()}/api/v0/aggregates/${BUYFLOW_SENDER}.json?keys=buyflow`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Aleph API error: ${res.status} for buyflow aggregate`);
  }
  const body = (await res.json()) as { data?: { buyflow?: BuyflowData } };
  const buyflow = body.data?.buyflow;
  if (!buyflow) {
    throw new Error("buyflow aggregate is empty");
  }
  return buyflow;
}

// Curator wallet publishing the `vm-images` aggregate (VM image / runtime
// catalog). Updated manually by the Aleph Cloud team after runtime releases.
export const VM_IMAGES_SENDER =
  "0xFba561a84A537fCaa567bb7A2257e7142701ae2A";
export const VM_IMAGES_AGGREGATE_KEY = "vm-images";
const IPFS_GATEWAY = "https://ipfs.aleph.im/ipfs";

export async function getVmImages(): Promise<VmImagesCatalog> {
  const url =
    `${getAlephBaseUrl()}/api/v0/aggregates/${VM_IMAGES_SENDER}.json` +
    `?keys=${VM_IMAGES_AGGREGATE_KEY}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(
      `Aleph API error: ${res.status} for vm-images aggregate`,
    );
  }
  const body = (await res.json()) as {
    data?: { "vm-images"?: RawVmImagesAggregate };
  };
  const raw = body.data?.[VM_IMAGES_AGGREGATE_KEY] ?? {};
  return buildVmImagesCatalog(raw);
}

export async function getStoreMessage(
  hash: string,
): Promise<StoreMessageInfo> {
  const res = await fetch(getStoreMessageApiUrl(hash));
  if (!res.ok) {
    throw new Error(`Aleph API error: ${res.status} for messages.json`);
  }
  const data = (await res.json()) as { messages?: ApiStoreMessage[] };
  const messages = data.messages ?? [];
  const msg =
    messages.find((m) => m.item_hash === hash) ?? messages[0];
  if (!msg) {
    throw new Error(`STORE message ${hash} not found`);
  }
  if (msg.type !== "STORE") {
    throw new Error(`Message ${hash} is not a STORE message`);
  }
  const content = msg.content ?? {};
  const itemHash =
    typeof content.item_hash === "string" ? content.item_hash : "";
  const itemType =
    typeof content.item_type === "string" ? content.item_type : "";
  if (!itemHash || !itemType) {
    throw new Error(
      `STORE message ${hash} is missing content item_hash/item_type`,
    );
  }
  const timeSec =
    typeof content.time === "number"
      ? content.time
      : typeof msg.time === "number"
        ? msg.time
        : null;
  return {
    messageHash: msg.item_hash,
    itemHash,
    itemType,
    address: typeof content.address === "string" ? content.address : null,
    timeSec,
    mimeType: typeof content.mime_type === "string" ? content.mime_type : null,
  };
}

export function getStoreMessageApiUrl(hash: string): string {
  return `${getAlephBaseUrl()}/api/v0/messages.json?hashes=${encodeURIComponent(hash)}`;
}

export function getStoreContentUrl(message: StoreMessageInfo): string | null {
  if (!message.itemHash) return null;
  if (message.itemType === "storage") {
    return `${getAlephBaseUrl()}/api/v0/storage/raw/${message.itemHash}`;
  }
  if (message.itemType === "ipfs") {
    return `${IPFS_GATEWAY}/${message.itemHash}`;
  }
  return null;
}

export async function getRuntimeManifest(
  message: StoreMessageInfo,
): Promise<RuntimeManifest> {
  const url = getStoreContentUrl(message);
  if (!url) {
    throw new Error(
      `Unsupported STORE item type: ${message.itemType || "unknown"}`,
    );
  }
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Aleph content API error: ${res.status}`);
  }
  const data = (await res.json()) as unknown;
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Runtime manifest is not a JSON object");
  }
  return data as RuntimeManifest;
}

export async function getMessagesByHashes(
  hashes: string[],
): Promise<Map<string, AlephMessageInfo>> {
  if (hashes.length === 0) return new Map();
  const batches: string[][] = [];
  for (let i = 0; i < hashes.length; i += HASHES_PER_BATCH) {
    batches.push(hashes.slice(i, i + HASHES_PER_BATCH));
  }
  const results = await Promise.all(batches.map(fetchMessageBatch));
  const map = new Map<string, AlephMessageInfo>();
  for (const messages of results) {
    for (const msg of messages) {
      map.set(msg.item_hash, {
        time: msg.time,
        name: msg.content?.metadata?.name ?? null,
        sender: msg.sender,
        explorerUrl: `https://explorer.aleph.cloud/address/${msg.chain}/${msg.sender}/message/${msg.type}/${msg.item_hash}`,
      });
    }
  }
  return map;
}
