---
status: done
branch: feature/vm-images-runtime-catalog
date: 2026-12-22
note: verified against live aggregate/manifests in headless Chromium; pnpm check clean
---

# VM Images / Runtimes Catalog — Implementation Plan

**Design brief:** `docs/plans/2026-12-22-vm-images-runtime-catalog-design.md`

## Goal

Expose the live `vm-images` aggregate on a new static-export-compatible `/runtimes`
page under Resources. Show catalog entries, categories, defaults, deprecation,
platform/contract/GPU metadata, STORE hashes, and lazily resolved runtime
manifests for instance and V-PROGRAM runtimes.

## Tasks

- [x] **1. Types + API client**: add `src/api/vm-images-types.ts` (raw aggregate +
      manifest/store types), `getVmImages()`, `getStoreMessage()`,
      `getStoreContentUrl()`, `getRuntimeManifest()` in `src/api/client.ts`.
- [x] **2. Catalog pure logic**: add `src/lib/vm-images.ts` for section/key
      classification, defaults/default badges, description provenance parsing,
      natural sorting, category counts, filtering, and `buildVmImagesCatalog`.
- [x] **3. Query hooks**: add `useVmImages()` (5 min stale/refetch, wrapped with
      `withPendingLoading`) and lazy `useRuntimeDetail(entry)` (STORE message +
      manifest JSON, infinite stale time, non-blocking manifest failure).
- [x] **4. UI components**: `runtime-summary-bar.tsx` (counts + defaults +
      loading skeletons), `runtime-table.tsx` (unified sortable table + mobile
      cards, badges, copyable hash/explorer/API links, row selection),
      `runtime-detail-panel.tsx` (metadata, links, STORE details, manifest,
      bundle, boot, attestation, GPU, TDX measurements).
- [x] **5. Page + navigation**: `src/app/runtimes/page.tsx` with header, refresh,
      category tabs, search, contract/deprecated filters, loading/error/empty
      states; add Resources nav entry, `runtimes` nav icon, `/runtimes` route
      title + test.
- [x] **6. Tests**: client URL/parsing/store resolution tests, catalog
      classification/filter/sort tests, component tests for summary/table/detail
      badges and loading/error states.
- [x] **7. Verify and refine**:
  - [x] Run `pnpm check`
  - [x] Manual verification against live aggregate and manifests
  - [x] Fix issues found and re-run checks
- [x] **8. Update docs and version**:
  - [x] `docs/ARCHITECTURE.md` — new files/pattern
  - [x] `docs/DECISIONS.md` — catalog view decision (#125)
  - [x] `docs/BACKLOG.md` — completed item
  - [x] `CLAUDE.md` — Current Features entry
  - [x] `src/changelog.ts` — bump minor version (0.39.0) + feature entry
