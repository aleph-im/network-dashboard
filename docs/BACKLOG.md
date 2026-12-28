# Backlog

Ideas and scope creep captured for later consideration, triaged by readiness.

---

## How Items Get Here

- Scope drift detected during focused work (active interrupt)
- Ideas that come up but aren't current priority
- "We should also..." moments
- Features identified but deferred

New entries land in one of the three live sections below. When unsure, default
to **Needs planning** — it's cheaper to demote a too-fuzzy item than to ship a
half-baked one from **Ready to execute**. As entries get refined or
deprioritized, move them between sections (Roadmap → Needs planning → Ready to
execute → Completed).

---

## Ready to execute

Scope is clear, no open questions, can be picked up in a single sitting. Small
to medium size (one PR, one focused session).

### 2026-05-19 - Drop `useVM` / `useNode` polling cadence on detail views
**Source:** Defense-in-depth follow-up to Decision #99 (detail-page perf)
**Description:** Decision #99 fixed the render bottleneck and the wasteful supplementary fetch for the allocated-node name, but `useVM(hash)` and `useNode(hash)` still poll every 15s on detail views. For a misplaced VM with a long history, that means re-fetching the full paginated history every 15s while the detail is mounted. Drop the cadence on detail-view consumers to 60s, or move to `refetchOnWindowFocus` semantics instead of an interval. Should be ~10 lines and a couple of test tweaks.
**Priority:** Low

### 2026-03-20 - Sparkline hover tooltip
**Source:** Credit sparkline implementation
**Description:** Add a tooltip on sparkline hover showing the exact ALEPH value and timestamp at the cursor position. Would require tracking mouse position relative to the SVG and mapping x-coordinate back to the data series.
**Priority:** Low

### 2026-03-18 - Contextual Issues entry points from VM/node detail pages
**Source:** Issues page nav reorg (Decision #55)
**Description:** Add "View related issues" or similar links in VM and node detail views/panels when the entity has scheduling discrepancies (orphaned, missing, unschedulable). Provides a natural discovery path for the Issues page from relevant context.
**Priority:** Medium

### 2026-03-17 - DS CopyableText: show arrow icon for internal links
**Source:** Credit recipient table — internal hrefs (`/nodes?view=...`, `/wallet?address=...`) don't show the ArrowUpRight icon
**Description:** The DS `CopyableText` component only renders the arrow icon for external URLs (`isExternalUrl` check). Internal links should also show the arrow (without `target="_blank"`). Patched locally in `node_modules`; needs to be applied in `@aleph-front/ds`.
**Priority:** High

### 2026-07-02 - Mobile tap on revenue-history chart clears on pointer-lift
**Source:** Wallet revenue history implementation (`RewardHistoryChart`)
**Description:** The chart's inline mobile readout is driven by `onPointerEnter`/`onPointerMove`/`onPointerLeave` on each bar's hit rect. On touch, lifting the finger fires a `pointerleave`, so the readout clears the instant the user taps instead of staying visible for a press-and-hold read. Needs pointer-type-aware handling (e.g. keep the last touch selection until the next tap elsewhere, rather than clearing on `pointerleave` for `pointerType === "touch"`). Verify on a real device — simulators don't reliably reproduce touch pointer event ordering.
**Priority:** Medium

### 2026-07-02 - Month-over-month delta caption on revenue-history chart
**Source:** `docs/superpowers/specs/2026-07-02-wallet-revenue-history-design.md` — explicit Phase-2 follow-up
**Description:** Add a small caption calling out the delta vs. the previous full month (e.g. "+188% vs May") next to the chart or in the legend area, once the base chart has been live long enough to gauge whether operators want the number spelled out explicitly rather than reading it off the bars.
**Priority:** Low

### 2026-07-03 - Dedupe RevenueStatCard / CreditStatCard (possible DS StatCard promotion)
**Source:** DS-convention review of the Revenue page (deviations 1–3 fixed in `fix/revenue-ds-conventions`; this was deviation 4, deferred)
**Description:** `RevenueStatCard` (`src/components/revenue-summary-bar.tsx`) is a near-verbatim copy of `CreditStatCard` (`src/components/credit-summary-bar.tsx`) — same `stat-card` markup, skeleton, and sparkline slot, differing only in taking a pre-formatted `display` string vs a numeric `value`. Two hand-rolled copies of reusable stat-card UI brushes against the Component Policy. Decide between a shared local component (quick) or promoting a `StatCard` primitive to `@aleph-front/ds` (cross-repo, benefits other consumers); the DS route should follow the "Adding a New Component" recipe.
**Priority:** Low

### 2026-07-02 - RewardSourceBar should import the shared REWARD_SOURCE_META
**Source:** Wallet revenue history implementation — `src/lib/reward-source-meta.ts` was added as a new shared vocabulary but `src/components/reward-source-bar.tsx` still defines its own source labels/colors independently
**Description:** Dedupe the reward-source vocabulary (key/label/CSS-var/dot-class per source) by having `RewardSourceBar` import `REWARD_SOURCE_META` instead of maintaining a parallel copy. Low-risk mechanical refactor; the two are currently kept manually in sync.
**Priority:** Low

---

## Needs planning

Intent is agreed but there are open questions, design choices, or multi-step
coordination required. Needs a brainstorm or spec before someone can execute.
Multi-day / multi-PR work.

### 2026-12-28 - Per-resource credits consumption breakdown on wallet page
**Source:** Follow-up to Decision #130 (wallet Credits consumption card uses the `/costs?address=` summary only).
**Description:** Investigate the live `/api/v0/costs?address=...&include_details=1` discrepancy first: for `0xeE8649…4276`, `summary.total_consumed_credits` is 5,647,527,261 while the sum of `resources[].consumed_credits` (55 resources) is 2,195,933,895 — likely historical/deleted resources or different accounting semantics. Once understood, add a per-resource (or top consumers) table/section, or surface per-VM consumption in the existing VMs section. Needs a decision on whether the mismatch is expected before exposing line items.
**Priority:** Medium

### 2026-07-02 - Flaky owner-filter test in `vm-table.test.tsx`
**Source:** Observed during the wallet revenue-history ship (PR #148) — the full `pnpm check` intermittently failed on this one test under heavy parallel load.
**Description:** `VMTable — owner filter > "passes owner to useVMs and writes ?owner= once the address is valid"` times out and fails under load (observed 6.8s for the assertion, 17.6s for the file) but passes 6/6 in isolation. It exercises the 500ms-debounced owner filter, so it's timing-sensitive. Investigate whether it relies on real timers + `waitFor` and would be more deterministic with `vi.useFakeTimers()` driving the debounce, or whether the per-test timeout should be raised. Unrelated to any feature — pure test reliability.
**Priority:** Low

### 2026-06-09 - Phase 2: migrate credits page + network panels to the rewards source of truth
**Source:** Deferred from Decision #111 (Phase 1A scoped to wallet owner view + Node Earnings tab).
**Description:** Migrate the remaining reward surfaces off the client-side reconstruction: the Credits recipient table (needs ≤100-address batching of `/rewards/time-series`, since the API caps addresses per request) and the credit flow diagram + summary cards (network rollup via no-address query). ~~The network detail-panel CRN/CCN earnings sparklines~~ — ④ done by Plan B (Decision #114): sparks consume `useNodeEarnings(hash, "24h", { weights: "proxy" })` on the rewards layer with no execution fetch. Retire `computeDistributionSummary`/`distributeExpense` once the credits page is migrated. Also add a dedicated api2 WebSocket subscription to FOUNDATION distribution messages (additive over the Phase-1 polling fallback — invalidates the same query key, reuses the same parser).
**Priority:** Medium

### 2026-07-02 - USD lens toggle for the wallet revenue-history chart
**Source:** `docs/superpowers/specs/2026-07-02-wallet-revenue-history-design.md` — explicit v1 non-goal (Decision #118)
**Description:** Add a toggle to switch the "Node revenue history" chart between ALEPH and USD denomination. This is exactly what would have let the operator who prompted this feature (2026-07-01 incident) separate a real revenue-composition shift from ALEPH price movement. Needs a per-month historical ALEPH→USD price source the app doesn't currently carry — design that data source (and its caching/staleness story) before implementing the toggle.
**Priority:** Medium

### 2026-07-02 - Per-node-over-time breakdown for the wallet revenue-history chart
**Source:** `docs/superpowers/specs/2026-07-02-wallet-revenue-history-design.md` — explicit v1 non-goal (Decision #118)
**Description:** Split each monthly bar by owned node instead of (or in addition to) by source, for reward addresses with multiple CRNs/CCNs. Requires per-bucket per-node apportionment (the expensive path — see `computeExecutionBucketWeights` in `reward-apportionment.ts` for the equivalent Node Earnings tab machinery), which is unnecessary for the current diagnostic (the current-cycle `WalletRevenueCard` already does per-node for "now"). Needs a design pass on how per-node segments would render alongside per-source stacking without the chart becoming unreadable.
**Priority:** Low

### 2026-07-02 - Revenue-history chart y-scale assumes aleph == sum(bySource)
**Source:** Code review of the wallet revenue history implementation
**Description:** `RewardHistoryChart` scales its y-axis off `bucket.total` (the API's `aleph` field) while the stacked bar segments are drawn from `bucket.bySource`. This is only correct while the rewards API guarantees `aleph == credit_revenue + holder_tier + wage_subsidy` for every bucket. If that contract ever loosens (e.g. a new source added to `bySource` without a corresponding total, or rounding drift), bars would visually over/under-fill the y-scale. Not actionable now — watch item to revisit if a future rewards-API change breaks the invariant (e.g. add a runtime assertion or derive the scale from `bySource` directly).
**Priority:** Low

### 2026-05-29 - Phase 2: scheduler `active_since` param (server-side retention window)
**Source:** VM retention window Phase 1 (Decision #110) shipped the window client-side; the server-side half is tracked in aleph-vm-scheduler#179 and brief `docs/superpowers/briefs/2026-05-29-scheduler-vms-time-filter.md`.
**Description:** Once the scheduler exposes an `active_since` (time-filter) query param on the VM list endpoint, drop the client-side `applyRetentionWindow` call on the VMs page and request the window server-side via `getVMs({ activeSince })` instead — the same selective server-side pattern as the owner filter (Decision #88). This shrinks the payload (no longer fetching the full cumulative-ever VM list just to filter to 7d in memory) with no UX change. Overview/Issues window counts would follow. Interim mitigation shipped 2026-12-21 (Decision #123): `getVMs({ retention })` now uses `updated_at DESC` cutoff-bounded 50-page waves instead of fetching every page, while `applyRetentionWindow` still trims the fetched rows; swap to the server param when it lands. Blocked on the scheduler param landing.
**Priority:** Medium

### 2026-05-19 - Portrait `/network` follow-ups
**Source:** Deferred from the mobile network page redesign (Decision #104, plan `docs/superpowers/plans/2026-05-19-mobile-network-page.md`).
**Description:** A few enhancements were intentionally left out of v1 to keep the surface simple:
- **Search / filter** on the portrait summary — let users find a specific CCN, country, or reward address without scrolling top-10 + expand.
- **Country detail page** — currently country rows are informational because no `/countries?view=<ISO>` page exists. If we want them clickable from portrait (and from the desktop graph), build the page.
- **Top stakers + top CRNs sections** — the v1 summary covers CCNs, countries, and reward addresses; CRN and staker leaderboards would round out the "who's on the network" story.
**Priority:** Low

### 2026-05-12 - Score-over-time line on Earnings tab
**Source:** Per-CRN/CCN Earnings tab (Decision #90).
**Description:** Add a third overlay line on the Earnings chart for node score over the same trailing window. Currently the KPI card shows a single score-at-load value; a line would help diagnose "earnings dropped because score fell below 0.8" patterns. Blocked: the API doesn't expose historical scores — would need a backend `/stats/history` endpoint or a client-side accumulator that snapshots `useNodeState` on each refresh.
**Priority:** Low

### 2026-05-12 - Network-median delta on Earnings KPI cards
**Source:** Per-CRN/CCN Earnings tab (Decision #90).
**Description:** Today the ALEPH-accrued KPI card shows "▲ X.X vs prev <range>". An alternative or additional comparison: "▲ vs network median for this node class (CRN with N VMs / CCN with N linked CRNs)". Requires a small per-class aggregator on top of the existing `perNodeBuckets` output. Useful for owners benchmarking against peers, but adds visual complexity to the card — needs a quick sketch before implementing.
**Priority:** Low

### 2026-05-12 - Persistent localStorage cache for `useNodeEarnings`
**Source:** Per-CRN/CCN Earnings tab (Decision #90).
**Description:** Wire `useNodeEarnings` into the persisted-query layer so revisiting a node within the 24h cache window renders instantly. The underlying `useCreditExpenses` already participates in the persisted cache, so the wins are limited to the `computeDistributionSummary` bucket pass — deferred until the bucket math shows up as a hot path under real load.
**Priority:** Low

### 2026-05-12 - Wallet view: scheduler-vs-api2 divergence detection
**Source:** Identified during VM owner server-side filter design (spec 2026-05-12-vm-owner-server-filter-design.md).
**Description:** In `useWalletVMs(address)`, call `useVMs({ owner: address })` alongside the existing api2 INSTANCE/PROGRAM message fetch. Cross-check the two sets to flag VMs in the scheduler that lack a message (and vice versa). Needs design pass for merge logic + UX (which source wins, how to display divergence). `VmFilters.owner` plumbing already in place via PR/Decision #88.
**Priority:** Medium

### 2026-05-12 - Issues page: scheduling_status divergence detection
**Source:** Identified during VM owner server-side filter design (spec 2026-05-12-vm-owner-server-filter-design.md).
**Description:** Fire a thin `useVMs({ schedulingStatus: "dispatched" })` query and cross-check against the main `useVMs()` to flag VMs whose derived status disagrees with the scheduler's raw status. Concrete diagnostic value beyond Decision #86's Schedule-vs-Reality row. Needs care — Issues already needs the full dataset for the node-perspective view; this is additive, not replacement. `VmFilters.schedulingStatus` plumbing already in place via Decision #88.
**Priority:** Medium

### 2026-05-01 - Pre-aggregated credit totals from backend
**Source:** Credit page slow-load research (Decision #60)
**Description:** Ask Olivier to publish a small Aleph AGGREGATE message (or expose a precomputed endpoint) with daily/hourly credit totals + per-recipient breakdowns. Page fetches a tiny doc instead of paging through ~1440 `aleph_credit_expense` messages. Would replace the current ~20s api2 fetch with a single small request. Best long-term solution; persisted cache + prefetch + placeholder are interim wins.
**Priority:** Medium

### 2026-03-21 - CI preview deploys to IPFS per branch
**Source:** Multi-branch preview brainstorming
**Description:** Add a GitHub Actions workflow that builds and deploys each feature branch to IPFS on push, then posts the preview URL (`https://<cid>.ipfs.aleph.sh/`) as a PR comment or commit status. Enables comparing multiple in-flight features via sharable URLs before deciding which to merge. Reuses existing `deploy.yml` patterns (pnpm build → aleph-rs CLI `aleph website deploy`). Each branch gets its own content-addressed CID.
**Priority:** Medium

### 2026-03-20 - Credit insights row (credit price + network activity counts)
**Source:** Credit data audit — prototyped and reviewed in dev, backlogged for now
**Description:** A compact row below the summary cards showing Credit Price (ALEPH/credit rate), Unique Payers, Active VMs, and Active CRNs. Was implemented (`credit-insights-row.tsx`) and the data fields added to `DistributionSummary` (`uniquePayers`, `uniqueVms`, `uniqueCrns`, `creditPriceAleph`). Reverted before merge — revisit when the page has more breathing room or Jonathan wants it.
**Priority:** Medium

### 2026-03-20 - Top VMs by Cost card on credits page
**Source:** Credit data audit — `perVm` map is already computed but not rendered
**Description:** A ranked card showing which VMs cost the most ALEPH in the selected period. Component was prototyped (`top-vms-cost-card.tsx`, follows `TopNodesCard` pattern with bar chart rows) but removed before merge — needs better placement decision (competes with recipient table for space). Data is ready in `DistributionSummary.perVm`.
**Priority:** Medium

### 2026-03-20 - Per-staker breakdown per CCN
**Source:** Data audit — `ccn.stakers` map has individual staker addresses and amounts
**Description:** Currently staker data is aggregated into a single pool for credit distribution. Could show per-CCN staker lists with individual amounts — a staker leaderboard or drill-down on CCN detail views. Data available in `NodeState.ccns[].stakers`.
**Priority:** Medium

### 2026-03-19 - Expose `?scheduling_status=` API filter in UI
**Source:** VM status expansion brainstorming
**Description:** The scheduler API now supports a `?scheduling_status=` filter for raw scheduling intent (scheduled/unscheduled/unschedulable/unknown), independent of observation-based `?status=`. Could be exposed as a second filter dimension (e.g. two-tier tabs or an advanced filter) for power users who want to combine intent + observation queries. Not needed for v1 of the status expansion — the flat status tabs cover the primary use case.
**Priority:** Low

### 2026-05-12 - Optimistic WebSocket updates via setQueryData
**Source:** Scheduler WebSocket cache invalidation (Decision #87, deferred from v1)
**Description:** Move from invalidate-only to optimistic in-place updates: each `SchedulerEvent` would call `queryClient.setQueryData(...)` to patch the cached VM/node rows directly, skipping the network round-trip after invalidation. Requires per-event reducers that mirror the full transform pipeline (`apiVmRowToVm`, history append, status remap) — non-trivial correctness surface. Worth doing once the WS stream has been live long enough to confirm the event payload shape is stable and we know which page paints feel slow despite invalidation.
**Priority:** Low

### 2026-05-12 - Zod-based validation for scheduler WebSocket events
**Source:** Scheduler WebSocket cache invalidation (Decision #87, deferred from v1)
**Description:** Replace the manual `isSchedulerEvent` discriminant in `src/lib/scheduler-ws.ts` with a zod schema for runtime validation. Only worth adding if malformed events are observed in production — the current four-variant discriminant is cheap, but zod gives better error reporting and survives a wider event taxonomy.
**Priority:** Low

### 2026-03-05 - Mobile-responsive filter UI
**Source:** Identified while brainstorming list page filtering overhaul
**Description:** Adapt the new filter bar (search, collapsible filters, status pills with count badges) for mobile viewports. Desktop version comes first; mobile adaptation deferred.
**Priority:** Medium

### 2026-03-04 - Stats sparklines via client-side accumulation
**Source:** Identified while working on real API migration (Decision #14)
**Description:** The API has no `/stats/history` endpoint. Sparklines were removed during migration. Could accumulate stats snapshots client-side in React Query cache (or a simple in-memory ring buffer) to rebuild 24h trend data. Better solution: request a `/stats/history` endpoint from the backend team.
**Priority:** Medium

### 2026-03-01 - E2E tests
**Source:** Implementation plan
**Description:** Add Playwright E2E tests for critical user flows: navigate pages, filter tables, open detail panels, toggle theme.
**Priority:** Medium

### 2026-03-01 - Resource usage charts
**Source:** Design doc
**Description:** Add time-series charts for CPU/memory/disk usage history on node detail views. Recharts was removed during API migration — would need to re-add or use a lighter charting library.
**Priority:** Medium

---

## Roadmap ideations

Forward-looking ideas, possibly tied to a longer-form evolution doc. Not
actionable yet; captured so they're not lost. Might never ship in current
form, or might mature into a **Needs planning** entry once the surrounding
context lands.

### 2026-06-09 - Owner revenue view: deferred quality polish
**Source:** Code-quality review of the owner revenue view (Phase 1A).
**Description:** Low-priority cleanups deferred from the review: (1) extract a shared `fetchJson(url, label)` helper in `rewards-client.ts` once a 3rd rewards endpoint exists (currently 2 occurrences of the timeout+try/catch block); (2) consider promoting the owner-view colored bars (source breakdown + cycle progress) to a reusable DS bar/progress primitive — DS has no such component today, so this is a DS-repo effort; (3) snake_case wire types (`execution_crn`, etc.) flow into the app domain rather than being camel-transformed at the client boundary — document the deliberate pass-through or transform.
**Priority:** Low

### 2026-03-11 - Wallet identity hub (User Command Center evolution)
**Source:** Wallet view brainstorming
**Description:** Expand the wallet view beyond ops/debugging into a richer identity hub: wallet balance, ALEPH staking, transaction history, etc. Part of a broader evolution from an ops dashboard to a User Command Center. Build on top of the Phase 1 ops-focused wallet view.
**Priority:** Low

### 2026-05-06 - Worldmap v2: interactive node map
**Source:** Worldmap v1 implementation (Decision #69) explicitly punted interaction
**Description:** Add hover state per dot (node hash + country tooltip), click-to-detail (link to `/nodes?view=<hash>`), zoom/pan, and layer toggles for CRN vs CCN. Likely the moment to bring in `react-simple-maps` or D3 — pure SVG `<circle>` works for v1 but a real picker / hit-testing logic gets uncomfortable. The card currently links to `/network`; a full-screen modal map would be a richer alternative entry point.

### 2026-05-06 - Worldmap city-level granularity
**Source:** Worldmap v1 implementation (Decision #69)
**Description:** Plot dots at city centroids instead of country centroids. Would need a larger geo DB (e.g. MaxMind GeoLite2-City, ~70MB) bundled at build time, or a smaller curated set of likely datacenter cities. v1 uses country centroids + hash-seeded scatter (~1.5°), which reads as continent-scale density without committing to specific cities.

### 2026-03-09 - Allocation timeline
**Description:** Visual timeline of VM migrations using history data. Show scheduled/migrated events per VM as a timeline component.

### 2026-03-09 - Health trends dashboard
**Description:** Track node health transitions over time, show uptime percentage per node. Likely needs a backend `/stats/history` or `/nodes/:hash/health` endpoint.

### 2026-03-09 - Resource capacity planning
**Description:** Cluster-wide utilization view — aggregate vCPU/memory/disk across all nodes, show remaining headroom. Data already available from node resources.

### 2026-03-09 - Alerts / anomaly indicators
**Description:** Flag nodes losing VMs or going unreachable frequently. Client-side heuristic from history data — detect patterns like repeated status changes.

### 2026-03-09 - Aleph Cloud hosting architecture research
**Description:** The current static export + client-side polling model won't scale long-term (fetching all pages on every poll, no persistent state, no indexing). Research how to run a proper frontend + backend on Aleph Cloud. Key questions: Can we run a backend VM on Aleph that indexes scheduler data and serves it via API? Can we use Aleph messages (STORE, AGGREGATE, POST) to persist historical snapshots, user preferences, or pre-computed stats? What's the deployment model — VM instance for the backend, static IPFS for the frontend, or both on a single instance? Look at existing Aleph Cloud apps (explorer, account) for patterns. Also consider filter state persistence as part of this — advanced filters (e.g. Has GPU) are lost on navigation because they live in React state, not URL params. The right solution depends on the architecture: URL params for static, server-side filter state or proper routing for a backend model.

### 2026-03-10 - ~~Authorization reverse-index indexer~~ → Integrated via api2 endpoints
**Source:** Wallet view research (2026-03-10)
**Description:** ~~Build a backend indexer for reverse permission lookups.~~ Integrated using api2's existing `/api/v0/authorizations/granted/` and `/api/v0/authorizations/received/` endpoints in the wallet view. If Olivier's CCN endpoint offers additional data, can enhance later.

### 2026-03-09 - Bookmarkable filter URLs
**Description:** Write active filters back to URL search params (currently read-once on mount). Enables sharing filtered views via URL.

---

## Paused (waiting on backend)

Items where the path forward is clear but blocked on external work.

### 2026-03-09 - Server-side search
**Source:** API pagination migration analysis
**Description:** Push search to API instead of client-side filtering. Would replace `textSearch()` in `filters.ts` with a `?search=` query param. Already have `useDebounce` hook ready.
**Blocked on:** Olivier adding search query params to v1 list endpoints

### 2026-03-09 - Expanded `/stats` endpoint
**Source:** API pagination migration analysis
**Description:** Request per-status breakdowns in `/stats` response (unreachable/unknown/removed nodes, scheduled/orphaned/missing/unschedulable VMs). Currently `getOverviewStats()` fetches all nodes + all VMs just to count by status — wasteful and won't scale.
**Blocked on:** Backend change from Olivier

---

## Completed

<details>
<summary>Archived items</summary>

- ✅ 2026-12-28 - Wallet Credits consumption card — `WalletCreditsConsumptionCard` on `/wallet?address=…` backed by `/api/v0/costs?address=` and `/api/v0/addresses/<addr>/balance` shows all-time consumed credits + USD (`5,647,527,261 credits · ≈ $5,647.53` for the example wallet), remaining balance + USD (`5,584,807,591 credits · ≈ $5,584.81`), current burn rate (`213.94 credits/sec ≈ $0.77/hr · ≈ $18.48/day`), estimated days left at that rate (`≈ 302 days`), and resource count; both queries poll at 60s/30s stale and participate in wallet Refresh invalidation, with loading/partial/unavailable states. Per-resource breakdown deferred (summary/per-resource totals mismatch to investigate). Decision #130. Changelog 0.39.2.
- ✅ 2026-12-22 - VMs list Payment column — sortable **Payment** column between Type and Node rendering `Credits` / `Hold` / `PYG` outline badges with explanatory tooltips (`paymentTypeMeta` maps `credits` → Credits, `holder_tier` → Hold, `pay_as_you_go` → PYG; unknown values humanized; null → `—`). Decision #126. Changelog 0.39.1.
- ✅ 2026-12-22 - VM Images / Runtimes catalog page — new `/runtimes` page under Resources reading the live `vm-images` aggregate (categories, defaults, deprecation, platform/contract/GPU metadata, copyable STORE hash + explorer/API links, search/category/contract/deprecated filters, summary strip + defaults). Detail panel lazily resolves STORE messages + instance/V-PROGRAM manifests (source, boot, attestation, bundle, GPU, TDX measurements) with inline error degradation; unknown sections preserved. Decisions #123-era `withPendingLoading` loading states used throughout. Design brief: `docs/plans/2026-12-22-vm-images-runtime-catalog-design.md`. Decision #125. Changelog 0.39.0.
- ✅ 2026-12-21 - Menu navigation / VM fetch performance & loading UX — `getVMs({ retention })` now fetches the scheduler's `updated_at DESC` list in cutoff-bounded 50-page waves (then applies the exact client-side window); `useOverviewStats` reuses shared nodes + 7d VMs + `/stats`; Latest VMs uses page 1; Issues/Network/Wallet/VM table request only their needed subsets; scheduler `name` replaces VM-table/node-detail api2 fan-outs; searches with no in-window match fall back to a server-side hash/name/node lookup; WS invalidations batch over 1.5s with dedup and `cancelRefetch: false`; `useVMs` polls at 60s / 30s staleTime. Follow-up: `withPendingLoading` makes SSR/first paint show skeleton + spinner + "Loading…" instead of fake zeros/empties, and `AppShell` acknowledges menu clicks immediately (active nav highlight + mobile menu close, then `RouteLoading` after 120ms if the route hasn't committed). Decisions #123, #124. Changelog 0.38.4.
- ✅ 2026-09-04 - Stale removed nodes hidden — `dropStaleRemovedNodes` (30d on `updatedAt`, `removed` status only) applied in `getNodes` and `getOverviewStats`, so the Nodes list, header count, Overview total/Healthy ratio, Wallet nodes, and Issues node view stop carrying months-old deregistered nodes. Reported by a community member. Decision #119. Changelog 0.38.2.
- ✅ 2026-06-11 - Deploy workflow migrated to aleph-rs CLI — `deploy.yml` now installs the pinned `aleph` binary (v0.13.0 + SHA256 check) and runs `aleph website deploy/update` (authenticated CARv1 upload straight to the CCN; one command handles pin + `websites` + `domains`); `scripts/deploy-ipfs.py` and the Python toolchain steps deleted; build's `NEXT_PUBLIC_API_URL` fixed from the retired `rust-scheduler.aleph.im` to `scheduler.api.aleph.cloud`. Supersedes the 2026-05-01 "Port deploy-ipfs.py to aleph-cloud-app's robust pattern" item (CLI replaces the script outright). Same pattern as stasho-app `deploy-frontend.yml`. Decision #116.
- ✅ 2026-06-11 - Node Earnings tab re-source onto the rewards layer (Plan B) — `useNodeEarnings` keeps its contract but now composes bucketed `useRewards` queries (per-bucket totals + by-source incl. the wage subsidy) with pure apportionment helpers (`roleTotals` / `computeExecutionBucketWeights` / `apportionNodeBuckets` / `computePerVmEarnings`); multi-node splits use exact per-bucket weights from a bounded `tags=type_execution` api2 fetch at 24h/7d (≈10MB/24h vs ~112MB unfiltered — this also closes the "② bounded execution-only per-bucket weights" item) and fall back to the vmCount proxy at 30d; per-VM figures scale by the realized share instead of the hardcoded `CRN_SHARE = 0.6`; panel sparks run `{ weights: "proxy" }` with no heavy fetch (absorbs Phase-2 ④); by-source bar under the ALEPH-accrued KPI via shared `RewardSourceBar`; dead `SummaryOptions` bucket machinery removed from `computeDistributionSummary`. Plan: `docs/superpowers/plans/2026-06-11-node-earnings-rewards-resource.md`. Decision #114. Changelog 0.35.0.
- ✅ 2026-06-11 - Wallet node-owner revenue view (Phase 1A) — `WalletRevenueCard` re-sources wallet rewards from the authoritative feeds: per-address totals + by-source (credits / holder tier / wage subsidy) from credit.aleph.im `/rewards/time-series`, cycle window + last payment from the FOUNDATION `credit-rewards-distribution` message, per-node split weighted by live CRN `vmCount` / CCN score (Decision #112). Preview-driven refinements: count-up accrual line instead of a cadence-guessing countdown, stale on-chain status dropped (Decision #113), sparse-API-payload NaN fix, status-dot/badge de-duplication across Nodes / Issues / Wallet tables. Plan: `docs/superpowers/plans/2026-06-09-owner-revenue-view.md`. Decisions #111–#113. Changelog 0.34.0. Follow-ups tracked under Needs planning (Plan B, Phase 2, bounded execution-only weights).
- ✅ 2026-05-29 - VM retention window replaces status-based culling — a selectable time-based window (7d/30d/90d/All, default 7d) is now the always-on VMs-page lens, keying on `max(lastObservedAt, updatedAt, allocatedAt)` via the pure `applyRetentionWindow` helper. Surfaced as a DS Tabs pill selector in the `FilterToolbar` `leading` slot with `?retention=` persistence; status pills slice within the window; explicit lookups (hash/name search or owner) bypass it. Overview "Total VMs" counts the 7d window; Issues scopes discrepancies to 30d. `ACTIVE_VM_STATUSES` / `applyInactiveVmFilter` / the "Show inactive VMs" toggle removed outright. Supersedes Decisions #65/#67/#68 and the implementation half of #109. Plan: `docs/superpowers/plans/2026-05-29-vm-retention-window.md`. Decision #110. Changelog 0.33.0.
- ✅ 2026-05-29 - VMs search bypasses the inactive-VM cull — an explicit lookup (hash/name search or valid owner address) now surfaces matches in the All tab regardless of status, so a `scheduled` (or other inactive) VM no longer shows only under its status pill while reading as missing from All (Olivier report). Extends the existing pill-click bypass to lookups via a `hasLookupQuery` predicate in `vm-table.tsx`, shared by the filter pipeline and `formatCount` (count spans all statuses during a lookup so the numerator stays a subset of the denominator). Advanced filters stay browse-refinement. Decision #109.
- ✅ 2026-05-26 - Cloud Alpha Phase 0 bootstrap — new repo `aleph-cloud-app` created with full project scaffolding (Next 16 + DS + Tailwind 4 + Vitest + oxlint + Privy/Reown wallet adapter to come), CI workflows (doc-diff enforcement + IPFS deploy), smoke skill wiring (`docs/smoke/SMOKE.md` + IMAP OTP fetcher), and complete docs structure (CLAUDE.md + ARCHITECTURE.md + DECISIONS.md + BACKLOG.md + smoke docs). Decision #108. Plan: `docs/superpowers/plans/2026-05-26-cloud-alpha-phase-0-bootstrap.md`.
- ✅ 2026-05-19 - Portrait `/network` redesign — replaced the broken 50-CCN list with `NetworkMobileSummary`, a three-section summary (top 10 CCNs / top 10 countries / top 10 reward addresses) with "See all N →" inline expand toggles and a persistent "↻ Rotate device for full network graph" hint. CCN rows link to `/nodes?view=<hash>`, reward address rows link to `/wallet?address=<addr>`, country rows are informational. Pure aggregation helpers in `src/lib/network-mobile-aggregates.ts` (`aggregateCountries` + `aggregateRewards`, 11 unit tests). `dotStatusFor` promoted from `network-detail-panel.tsx` to `network-graph-model.ts` so the portrait + desktop views share status mapping. Plan: `docs/superpowers/plans/2026-05-19-mobile-network-page.md`. Decision #104.
- ✅ 2026-05-19 - Mobile polish pass on Issues / detail / list pages — VM detail page picks up an amber issue callout when status is a discrepancy (with Derived/Scheduler badge pair when divergent), so mobile-detail navigation has parity with the Issues panel; Issues VM table routes to `/vms?view=hash` on `<lg` click (matches Nodes/VMs); history tables on both detail views switch from "Show N more" toggle to `TablePagination` after a 16,870-row outlier broke the toggle (Decision #102); mobile row heights normalize to ~46px across Nodes / VMs / Issues by adding `whitespace-nowrap` to prose / Name / CPU columns; `FilterToolbar` stacks vertically below `md` and each `TabsTrigger` gets `shrink-0 whitespace-nowrap` to dodge the DS Tabs `overflow="collapse"` measurement trap (Decision #103); per-page mobile Refresh button dropped (Decision #101) — auto-polling at 15–30s covers freshness, Wallet keeps the `Open in Explorer →` link.
- ✅ 2026-05-18 - Mobile chrome restructure. Single-row header, full-screen drop menu, inline page actions below `md`. Plan: `docs/plans/2026-05-18-mobile-chrome-restructure-plan.md`. Decision #98.
- ✅ 2026-05-18 - Mobile audit pass — restored off-canvas sidebar drawer below `md` (consumer-side wrapper around DS `AppShellSidebar`, see Decision #97); replaced the unreadable Credits flow SVG with a vertical `CreditFlowList` showing Storage and Execution distribution rows; wide tables (Wallet Nodes/VMs, Credit Recipients, Earnings per-VM) now render as stacked cards via the new `MobileTableCardRow` helper below `md`; the Earnings chart tooltip moves inline below the chart on mobile so touch users can read the highlighted bucket. Scope was the node-owner-on-mobile flow (Wallet / Node Earnings tab / Credits); other pages (Network graph, Issues, Health) keep their current responsive state. Out of scope: filter UI mobile adaptation (existing entry under Needs planning), ProductStrip overflow if visibly broken at 375px (DS-owned, log a DS issue).
- ✅ 2026-05-18 - DS dependency bump `@aleph-front/ds` 0.20.0 → 0.23.1. Picks up the `external?: boolean` field on `ProductApp` (DS `ProductStrip`); `src/config/apps.ts` flags Cloud / Explorer / Swap as `external: true` so cross-app tabs render an external-link affordance. Network stays internal as the current app. No DS edits — consumer-side adoption only.
- ✅ 2026-05-18 - Detail card + sidebar tweaks — `/nodes` detail panel now shows the reward address (sourced from `nodeState.crns.get(hash).reward`) as a parallel section right after Owner, and the full detail page gets a matching `Reward` MetaItem. The panel's Resources usage bars and History truncation block were removed — both live one click away on the page; the panel is now scoped to identity + status + earnings (Decision #96). Sidebar nav: Network Health moved from the Network section into Operations (now `Network (Graph)` / `Operations (Health, Issues)`) so the Network section is reserved for topology views and the diagnostic surfaces are grouped together. Charts gained fluid smooth-path geometry (Catmull-Rom-to-Bezier via the new shared `smoothPath()` helper in `src/lib/smooth-path.ts`), and `DualLineChart` picked up a vertical gradient fill under the ALEPH primary line to match the cumulative-revenue spark on Credits.
- ✅ 2026-05-15 - Chrome polish pass on top of the shell redesign — rounded `bg-background` surface now envelopes `PageHeader` (wrapper restructure in `app-shell.tsx`); `AppMark` dropped the duplicate Aleph logomark and renders only the "Network" wordmark (null on rail collapse), since `ProductStrip` owns the cross-product anchor; sidebar version link adopts the new `footer` prop on `AppShellSidebar` from `@aleph-front/ds@0.19.0` so it auto-hides when collapsed and the DS chevron re-centers; Operations accordion section defaults to closed via `defaultOpen={false}` (others keep DS default); ProductStrip raised to 54px (DS-owned, `@aleph-front/ds@0.20.0`) with its `border-b` suppressed via `className="border-b-0"` for chrome continuity; PageHeader Refresh/Recheck actions across Nodes / VMs / Issues / Network Health / Wallet quieted to `variant="text"` + `iconLeft={<ArrowClockwise />}` (the icon goes through `iconLeft` not as a child, otherwise DS Button's single inline-`<span>` wrapping stacks icon over text). No DS edits — every API surface needed was already in `@aleph-front/ds@0.19.0` / `0.20.0`. Decision #95.
- ✅ 2026-05-15 - Sidebar promoted to DS as `AppShellSidebar` (+ `AccordionSection`, `NavItem` with `asChild` for routing-aware links, `useSidebarCollapse`, `useAccordionState`), alongside `ProductStrip` and `PageHeader`. Closed via the shell redesign (Decision #94). Surfaced and patched DS Decision #80 along the way (NavItem `asChild` + AnchorHTMLAttributes passthrough so SPA Link + hover-prefetch survive).
- ✅ 2026-05-15 - Holder-tier expense support — `parseCreditMessage` now reads the new `expense.hold` array alongside `expense.credits` and merges both into one entry list, each tagged `source: "credits" | "hold"`. Same `credit_price_aleph` conversion. The buggy legacy `expense.rewards` field (deprecated and amended away on 2026-05-14) is explicitly ignored to avoid double-counting. CRN/CCN/staker shares and the recipient table now reflect protocol-subsidized holder-tier ALEPH in addition to customer-paid credits. Node Earnings tab gets a **Payment** column on the per-VM breakdown table (`Credits` / `Hold` Badge per VM). App version bumped to 0.23.0 to bust the localStorage cache. Decision #93.
- ✅ 2026-05-13 - Earnings tab: distribution reconciliation view — new `NodeEarningsReconciliation` Card on both CRN and CCN earnings tabs. Four-bucket stacked bar (this node / other same-kind / cross-kind / staking) anchored on the current node, sourced from `summary.recipients` (RecipientTotal). New `Reconciliation` type on `useNodeEarnings` return shape. `getRewardAddress` exported from `credit-distribution.ts` for reuse. No-overlap state collapses to a one-liner caption + wallet link. Decision #92.
- ✅ 2026-05-13 - Earnings chart hover tooltip + panel sparkline — `DualLineChart` shared primitive (`src/components/dual-line-chart.tsx`); `NodeEarningsChart` gains bucket-anchored crosshair + floating tooltip card with bucket-duration-aware time format (`MMM D · HH:MM` for hourly, `MMM D` for daily); new `NodeEarningsSpark` (`src/components/node-earnings-spark.tsx`, fixed 24h, static) embedded on the network graph CRN panel, network graph CCN panel, and the `/nodes` side panel — where the truncated VMs list block (lines ~197–227 of `node-detail-panel.tsx`) was removed in exchange. Decision #91.
- ✅ 2026-05-12 - Per-CRN / per-CCN Earnings tab on node detail view — `computeDistributionSummary` gained optional `SummaryOptions` (bucketCount + startTime + endTime) emitting `perNodeBuckets: Map<hash, NodeBucket[]>` (post-share-split ALEPH per bucket) and `perVmInWindow: Map<executionId, { aleph, nodeId }>` when called with options; existing callers unaffected when options is omitted. New `useNodeEarnings(hash, range)` composes `useCreditExpenses` (current + previous window), `useNodeState`, `useNode`, `useNodes` + a pure `replayVmCountTimeline` helper to derive `NodeEarnings = { role, totalAleph, delta, buckets, perVm?, linkedCrns? }`. DS Tabs control on `NodeDetailView` (Overview / Earnings) with `?tab=` + `?earningsRange=24h|7d|30d` URL persistence. Dual-line SVG chart (ALEPH primary, secondary count) + 4-card KPI row + per-VM (CRN) or linked-CRN (CCN) breakdown. Plus a CCN-aware `NodeDetailView` dispatch: `/nodes?view=<ccn-hash>` previously fell through to "Node not found" because the scheduler API only knows CRNs; now routes to a new `NodeDetailViewCcn` shell that reads CCN metadata from `nodeState` (no extra API), unblocking the network-graph CCN panel's "View full details →" link (Decision #90)
- ✅ 2026-05-12 - VM owner server-side filter — `VmFilters` gained `owner?` + `schedulingStatus?`; `getVMs()` forwards them to the scheduler as `?owners=` / `?scheduling_status=`. The VMs page filter panel gains an Owner address input that debounces 500ms, validates against `/^0x[0-9a-fA-F]{40}$/`, and only fires the server query when valid (mid-typing keeps the full fleet visible). Raw input persists via `?owner=`; Reset clears it; the toolbar's active-filter dot lights up when the filter is on. `schedulingStatus` ships as plumbing only — see "Issues page: scheduling_status divergence detection" and "Wallet view: scheduler-vs-api2 divergence detection" under Needs planning for the consumer plans this unblocks (Decision #88)
- ✅ 2026-05-12 - Scheduler WebSocket cache invalidation — single app-wide WebSocket (`src/lib/scheduler-ws.ts` + `WebSocketProvider`) subscribes to `/api/v1/ws` and invalidates affected React Query caches per event (`VmScheduled` / `VmUnscheduled` / `VmMigrated` / `VmUnschedulable`); polling stays as the fallback. Exponential reconnect (1s→2s→4s→8s→16s→30s cap), resets on success, `close()` is final. WS URL derived from `getBaseUrl()` so `?api=` override + `NEXT_PUBLIC_API_URL` env fallback work. Wallet + credit-expense keys excluded (sourced from api2). New "WebSocket stream" row on `/status` shows connection state, event count, and last-event relative time. Closes the long-standing "WebSocket migration" roadmap item (Decision #87)
- ✅ 2026-05-12 - VM fields + migrating status — scheduler now reports `scheduling_status`, `migration_target`, `migration_started_at`, `owner` per VM plus a new `migrating` status. `migrating` joins `ACTIVE_VM_STATUSES`, gets an amber warning Badge, and is promoted to a visible tab on `/vms` (cap 3 → 4). VM detail panel + view show scheduler-supplied Owner (api2 fallback) and a Migration section (target + started). Issues page surfaces a Scheduler sub-row inside Schedule vs Reality when `scheduling_status` diverges from derived `status`; `migrating` itself stays out of `DISCREPANCY_STATUSES`. Network graph emits always-on amber migration arrows between source and target CRN (new `EdgeType = GraphLayer | "migration"`, `arrow-end-warning` marker); CRN detail panel shows a Migrations row with inbound/outbound counts (Decision #86)
- ✅ 2026-05-11 - Network graph geo layer + focus chain in URL — fifth `geo` toggle on `/network` (off by default) groups located CCN/CRN around a per-country hub node; country is a top-tier visual (`RADIUS=22`, cyan/teal, full node treatment) with click/focus/search parity, connected to its located nodes by visible country-tinted dashed tethers (Decision #76). Layout is force-driven, not projected — country nodes are regular sim nodes placed by cluster mass, with `-800` charge so clusters can't overlap (Decision #74 supersedes the original Mercator-pinning plan after real-world testing). Search input grows an Info icon tooltip listing supported query types (hash / name / 0x address / country) and noting country search requires Geo. Focus chain encoded in URL as comma-separated `?focus=A,B,C` (last = active) so the pill back-button never leaves `/network` even when arriving from a parent route like `/admin/network` (Decision #75). Plan: `docs/plans/2026-05-11-network-map-geo-layout-plan.md`
- ✅ 2026-05-09 - Network graph detail panel redesign — 280px floating card (`right-4 top-20 bottom-4`) replacing the 400px slide-in; shell + per-kind bodies (CCN/CRN/staker/reward) with content trimmed to graph-relevant facts; CCN body reads from `nodeState` (now exposed by `useNetworkGraph`) so CCN cards stop being empty; CRN body keeps `useNode(hash)` for resource bars and VM count; "View full details →" routes to `/nodes?view=`; Focus action sets both `?focus` and `?selected` so the panel stays open after focusing (Decision #73)
- ✅ 2026-05-08 - Network graph page (`/network`) — force-directed graph of the Aleph network, full-bleed inside the recessed content panel, with structural / owner / staker / reward layer toggles, ego-network focus mode, address deep-link, and operator-friendly interactions (long-press to drag with offset capture so the node doesn't jump, `alphaTarget(0.05)` so neighbors settle gently, drag-end cooldown via namespaced `end.dragCooldown` sim listener so post-drag settles in ~0.4s, auto-refit only on URL changes so background polling doesn't disturb the viewport). Drag delegated to the parent `<g>` via d3-drag's `.container()` + `.subject()` for timing-independent attachment; `simNodes` useMemo pre-populates `positionsRef` using d3-force's Fibonacci-spiral seed so the DOM has node elements from the first commit after data arrives. Closes the long-standing "CCN→CRN topology view" backlog item (Decision #70)
- ✅ 2026-05-04 - Default credits range switched from 7d to 24h to align with wallet rewards (24h hardcoded there); sidebar prefetch now warms the same cache key — first credits/wallet visit in a 5-minute rounding window is instant. Resolves a row-vs-detail confusion users hit when drilling from a credits row into `/wallet?address=…` and seeing different ALEPH totals (Decision #68, PR #98)
- ✅ 2026-03-06 - Latest VMs card hash tooltip removed — current card renders the full hash as a plain `<span>` (no `CopyableText`, no `Tooltip`); the original `truncateHash` + Tooltip wrapper was dropped during a later refactor of the card
- ✅ 2026-05-06 - Worldmap card on Overview hero — Vemaps Web Mercator world map with one green SVG dot per sampled active node (CRN+CCN combined, per-country 1-in-10 sampling so RU/IT/CA always render), build-time JSON snapshot of node hash → country (`scripts/build-node-locations.ts` resolving CCN multiaddrs + CRN hostnames via DNS + `ip3country`), country centroids from `world-countries`, calibrated Mercator projection (centerX/equatorY/R/lngOffset fit against four landmarks), deterministic per-hash elliptical scatter (~2° lat × ~3.2° lng), hash-seeded subtle flicker animation respecting `prefers-reduced-motion`, theme-aware dot-pattern bg + inner vignette, map fills card via object-cover + SVG slice; slimmed Overview hero to 2×2 stat grid (Nodes Total/Healthy + VMs Total/Dispatched, dropped Unreachable/Removed/Missing/Unschedulable cards) — closes the long-standing "Node map / geo view" roadmap item (Decision #69)
- ✅ 2026-05-04 - VMs page "Show inactive VMs" filter + status pill cap — default-on filter hiding VMs whose status is not in ACTIVE_VM_STATUSES (matches Overview Total VMs definition, Decision #65); FilterPanel placement, ?showInactive=true URL persistence, bypassed when a specific status pill is selected; status pills capped to 3 visible (All / Dispatched / Scheduled) via new DS Tabs `maxVisible` prop (`@aleph-front/ds@0.14.0`), rest in `⋯` overflow (Decision #67, Reza feedback)
- ✅ 2026-05-04 - Credits recipient table: search by node name + whole-row click to `/wallet?address=…`, with `Matched: <name>` chip in Sources cell when row matched only via node name (Decision #66)
- ✅ 2026-05-04 - Overview "Total VMs" semantics — count only active statuses (dispatched + duplicated + misplaced + missing + unschedulable), update subtitle (Decision #65, Reza feedback)
- ✅ 2026-05-03 - Credit recipient table: drop misleading Node column, lead with Address, replace Roles with Sources column reading "2 CRNs · 1 CCN · staking" (Decision #64)
- ✅ 2026-05-02 - Sort scope bug on Nodes/VMs/Issues/Credits tables — sort was scoped to the visible page; lifted into each component to sort the full filtered dataset before pagination via DS Table controlled-sort props (Decision #63)
- ✅ 2026-05-02 - VMs filter Memory unit — switched from MB to GB (Decision #63)
- ✅ 2026-03-02 - Align DS color tokens with Tailwind conventions — resolved by Decision #11 (dashboard uses `--color-error-*` tokens directly)
- ✅ 2026-03-03 - IPFS page refresh: add trailingSlash — fixed by adding `trailingSlash: true` to `next.config.ts`
- ✅ 2026-03-04 - DS npm publishing — migrated from `file:` link to npm `0.0.3`
- ✅ 2026-03-04 - Real API integration — full type rewrite, client with `/api/v1` prefix, snake→camel transform layer
- ✅ 2026-03-05 - Remove mock data layer — mock.ts, mock.test.ts, useMocks() guards, NEXT_PUBLIC_USE_MOCKS env var
- ✅ 2026-03-04 - Verify real API integration end-to-end — addressed by API status page + v0→v1 switch (all 12 integration tests pass against v1)
- ✅ 2026-03-04 - Top Nodes card on overview page — implemented with hasVms filter, sort params, checkbox UI, useTransition
- ✅ 2026-03-04 - Latest VMs card on overview page — progressive loading from scheduler + api2.aleph.im
- ✅ 2026-03-05 - Dedicated detail views for nodes and VMs — full-width views via `?view=hash`, complete history tables, new API fields (owner, IPv6, discoveredAt, allocatedAt, etc.)
- ❌ 2026-03-05 - DS StatusDot variants for unreachable/removed — rejected; the mapping layer (`status-map.ts`) is the right pattern for translating domain statuses to generic DS variants
- ✅ 2026-03-06 - List page filtering — text search, count badges, collapsible advanced filters (checkboxes, range sliders, 3-column layout) on both Nodes and VMs pages
- ✅ 2026-03-09 - GPU info on nodes — GPU badge column, Has GPU filter, GPU card in detail view/panel
- ✅ 2026-03-09 - GPU requirements on VMs — Requires GPU filter, GPU row in detail view/panel
- ✅ 2026-03-09 - Confidential computing indicators — ShieldCheck icon in tables, checkbox filters, detail panel/view rows
- ✅ 2026-03-09 - CPU info on nodes — CPU column, vendor filter (AMD/Intel), CPU section in detail panel/view
- ✅ 2026-03-09 - Automated IPFS deployment — `workflow_dispatch` GitHub Actions workflow using Aleph SDK with delegated billing, CIDv0→CIDv1 conversion, gateway URL in job summary
- ✅ 2026-03-10 - Pagination UI for large datasets — client-side pagination with DS `Pagination` component, page-size dropdown (25/50/100), `usePagination` hook
- ✅ 2026-03-11 - Clickable stat cards on overview page — all stat cards now Link to filtered list pages, Issues section with Affected VMs/Nodes cards
- ✅ 2026-03-11 - Issues page — dedicated `/issues` page with VM/Node perspectives for scheduling discrepancies, sidebar categories with issue count badge
- ✅ 2026-03-11 - Wallet view page — `/wallet?address=0x...` with owned nodes, VMs with scheduler status, activity timeline, granted/received permissions, clickable wallet addresses in node detail views
- ✅ 2026-03-13 - Update pnpm/action-setup to Node.js 24 — updated to a version compatible with Node.js 24
- ✅ 2026-03-16 - Issues page filter icon review — removed no-op filter button, made FilterToolbar filter toggle optional

</details>
