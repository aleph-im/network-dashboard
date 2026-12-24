# VM Images / Runtimes Catalog View — Design Brief

**Date:** 2026-12-22
**Target:** `https://network.aleph.cloud/`
**Related dirs:** `src/api/`, `src/hooks/`, `src/components/`, `src/app/`
**Source of truth:** `vm-images` aggregate in `api2.aleph.im`

---

## 1. What this feature is

The `vm-images` aggregate is Aleph Cloud's **catalog of published VM images and runtimes**. It tells clients, schedulers and CRN operators which immutable runtime artifacts exist, what each one is for, and which STORE message hash points to it.

An entry is a small metadata record with a `hash` field. That `hash` is an Aleph **STORE message item hash**. Resolving the STORE message leads to the actual file:

- for a rootfs or Python runtime: a disk/rootfs image;
- for a confidential instance runtime: a runtime manifest JSON, which itself points to a bundle tarball;
- for a V-PROGRAM runtime: a runtime manifest JSON, which itself points to a bundle tarball containing OVMF, kernel, initrd, platform rootfs and verity tree.

The catalog is updated manually by the Aleph Cloud team after a runtime build/upload. It is not generated automatically by the build scripts.

**Current owner address:** `0xFba561a84A537fCaa567bb7A2257e7142701ae2A`
**Aggregate key:** `vm-images`

Aggregate endpoint:

```text
https://api2.aleph.im/api/v0/aggregates/0xFba561a84A537fCaa567bb7A2257e7142701ae2A.json?keys=vm-images
```

Response shape:

```json
{
  "address": "0xFba561a84A537fCaa567bb7A2257e7142701ae2A",
  "data": {
    "vm-images": {
      "rootfs": {},
      "runtimes": {},
      "firmwares": {},
      "instance_runtimes": {},
      "vprogram_runtimes": {},
      "defaults": {},
      "vprogram_contracts": {},
      "vprogram_gpu_contracts": {}
    }
  }
}
```

---

## 2. Walks of the data model

### 2.1 Entry shape

Most catalog sections are maps of `key -> entry`:

```json
{
  "hash": "<64 lowercase hex STORE message item hash>",
  "deprecated": false,
  "description": "aleph-snp-attest 2.2.1, aleph-vm@9306fe9f",
  "display_name": "V-Program runtime (exec)"
}
```

V-PROGRAM entries additionally carry a `contract` field:

```json
{
  "hash": "7cf1da18b5ae409c2d5fc7077f4871d4e6b1bfb1c52f18fc1de61c73383b07a6",
  "contract": "aleph.exec/1",
  "deprecated": false,
  "description": "aleph-snp-attest 2.2.1, aleph-vm@9306fe9f",
  "display_name": "V-Program runtime (exec)"
}
```

**`hash` is always the STORE message item hash**, never the raw file hash or the bundle hash. Do not display it as the final file hash; it is the anchor to fetch the message.

### 2.2 Sections

#### `rootfs`

QEMU instance base disk images, keyed by OS family/version.

Current keys: `debian12`, `ubuntu22`, `ubuntu24`, `ubuntu26`.

Used by `aleph instance create` (and the dashboard VMs view indirectly) as the base rootfs for an instance.

```json
"rootfs": {
  "ubuntu26": {
    "hash": "90784d53764953da60315468293174228ee0d8cf9cd2b3b9fa96c03a15d5e047",
    "deprecated": false,
    "description": "Ubuntu Resolute, cloud-init enabled",
    "display_name": "Ubuntu 26.04 LTS"
  }
}
```

#### `runtimes`

Python program runtimes used by Firecracker on-demand/persistent programs and the diagnostic FastAPI VM.

Current key: `python3.12`.

```json
"runtimes": {
  "python3.12": {
    "hash": "63f07193e6ee9d207b7d1fcf8286f9aee34e6f12f101d2ec77c1229f92964696",
    "deprecated": false,
    "description": "Standard Aleph Python 3.12 program runtime",
    "display_name": "Python 3.12"
  }
}
```

#### `firmwares`

Confidential UEFI firmware images, used by SEV-SNP confidential instances.

Current key: `ovmf-default`.

#### `instance_runtimes`

Runtime manifests for confidential (SEV-SNP) QEMU instances, including confidential-GPU instances. Their manifest format is `aleph-instance-runtime`.

Keys follow:

- `snp-<version>` for standard SEV-SNP instance runtimes;
- `snp-gpu-<version>` for confidential-GPU instance runtimes.

They do **not** have a `contract` field.

Manifest semantics (validated with `InstanceRuntimeManifest` in `aleph-vm`):

- `format`: `"aleph-instance-runtime"`;
- `platform`: `"sev_snp"`;
- `bundle`: bundle STORE message ref + tarball size/sha256 + member paths;
- `boot`: QEMU direct-kernel boot spec, `kernel_hashes: true`, CPU models, luks/owner cmdline template;
- `attestation`: supported attestation protocol(s);
- `gpu`: present only for `snp-gpu-*` entries;
- `source`: repo, revision, build command.

Bundle tarball contains only `OVMF.fd`, `bzImage`, `initrd` (no rootfs/verity tree).

#### `vprogram_runtimes`

Runtime manifests for V-PROGRAMs (confidential VMs with an immutable workload contract). Their manifest format is `aleph-vprogram-runtime`.

Keys follow these prefixes:

| Key prefix | Meaning | Contract | Platform | GPU |
|---|---|---|---|---|
| `exec-` | V-PROGRAM exec workload runtime | `aleph.exec/1` | `sev_snp` | no |
| `compose-` | V-PROGRAM compose workload runtime | `aleph.compose/1` | `sev_snp` | no |
| `gpu-` | V-PROGRAM confidential GPU runtime | `aleph.exec/1` | `sev_snp` | yes (`gpu` block) |
| `tdx-` | Intel TDX V-PROGRAM runtime | `aleph.exec/1` | `tdx` | no |

Manifest semantics (validated with `RuntimeManifest` in `aleph-vm`):

- `format`: `"aleph-vprogram-runtime"`;
- `platform`: `"sev_snp"` or `"tdx"`;
- `bundle`: bundle STORE message ref + tarball size/sha256 + member paths;
- `boot`: direct-kernel boot spec with `platform_roothash` and a closed cmdline template;
- `attestation`: protocol list (e.g. `aleph.ra-tls` on TCP 8443);
- `workload`: contract (`aleph.exec/1`, `aleph.compose/1`, `aleph.builtin/1`) + upstream port;
- `gpu`: optional, present for `gpu-*` entries;
- `measurements`: present only for `tdx-*` entries (`mrtd`, `rtmr1`, `rtmr2`);
- `source`: repo, revision, build command.

Bundle tarball contains `OVMF.fd` (or TDVF for TDX), `bzImage`, `initrd`, `rootfs.ext4`, `rootfs.ext4.verity`, `rootfs.ext4.roothash`, and `measurement.hex` (SEV-SNP) or `measurements.json` (TDX).

**Critical contract:** the manifest is pinned by V-PROGRAM messages as `runtime.ref`. Clients verify the published measurements/attestation against it. A runtime entry is not just metadata; it is a security-relevant reference.

#### `defaults`

The default values a client picks when no explicit option is passed.

Current shape:

```json
"defaults": {
  "rootfs": "ubuntu26",
  "runtime": "python3.12",
  "firmware": "ovmf-default",
  "vprogram_models": {
    "exec": "aleph.exec/1",
    "compose": "aleph.compose/1"
  },
  "instance_runtime": "snp-1.2"
}
```

- `rootfs`, `runtime`, `firmware`, `instance_runtime` are **keys into their respective sections**.
- `vprogram_models` maps workload model names to contract strings, not runtime keys.

#### `vprogram_contracts` and `vprogram_gpu_contracts`

Maps a workload contract to the **default runtime entry key** for that contract:

```json
"vprogram_contracts": {
  "aleph.exec/1": "exec-1.3",
  "aleph.compose/1": "compose-1.3"
},
"vprogram_gpu_contracts": {
  "aleph.exec/1": "gpu-1.0"
}
```

These defaults can lag behind the newest published entry (older versions are retained because existing V-PROGRAM messages pin them). The dashboard view should show both the default and all versions, not hide older entries.

### 2.3 STORE message resolution

Every catalog entry's `hash` resolves through:

```text
GET {API_SERVER}/api/v0/messages.json?hashes=<entry.hash>
```

A valid response contains one message with:

```json
{
  "item_hash": "<entry.hash>",
  "type": "STORE",
  "content": {
    "item_hash": "<raw data hash or IPFS CID>",
    "item_type": "storage" | "ipfs",
    "address": "<publisher address>",
    "time": 1792696954.48
  }
}
```

Then fetch the file:

- `item_type: "storage"`:
  `GET {API_SERVER}/api/v0/storage/raw/{content.item_hash}`
  (`content.item_hash` is the SHA-256 of the file bytes)
- `item_type: "ipfs"`:
  `GET https://ipfs.aleph.im/ipfs/{content.item_hash}`
  (`content.item_hash` is an IPFS CID)

Full two-level resolution for runtime entries:

```text
aggregate entry.hash (STORE msg)
  └─ STORE content.item_hash ──> manifest.json (RuntimeManifest / InstanceRuntimeManifest)
       └─ manifest.bundle.ref (STORE msg)
            └─ STORE content.item_hash ──> snp-image.tar.gz
```

`manifest.bundle.sha256` and `manifest.bundle.size` describe the tarball, not the manifest itself.

---

## 3. What the new view should expose

### 3.1 Purpose

Give operators, publishers and users a read-only view of the published runtime catalog:

- what images/runtimes exist;
- which are current defaults;
- which are deprecated;
- which workload contract / platform / GPU support each runtime provides;
- the immutable hashes to inspect or pin;
- enough provenance (release/version/revision) to understand where an entry came from.

It should **not** require credentials, private keys, or any write operation.

### 3.2 Suggested route and navigation

- Route: `/runtimes` (or `/images` — pick one and use it consistently in titles/links).
- Under **Resources** in `src/config/nav.ts` (alongside Nodes, VMs, Credits, Revenue).
- Add the page title to `src/lib/route-title.ts` and its test.
- `docs/plans/2026-12-22-vm-images-runtime-catalog-design.md` is the source brief for implementation.

### 3.3 Page layout

1. **Header**: "VM Images & Runtimes" + subtitle "Published image and runtime catalog on Aleph Cloud" + last-updated/refresh control.
2. **Summary strip** (reuse the stats card look-and-feel):
   - total entries;
   - counts per category (`Rootfs`, `Program runtimes`, `Firmwares`, `Instance runtimes`, `V-PROGRAM runtimes`);
   - active vs deprecated counts;
   - current defaults as a compact card/list.
3. **Filters toolbar**:
   - category tabs (`All`, `Rootfs`, `Program runtimes`, `Firmwares`, `Instance runtimes`, `V-PROGRAM runtimes`);
   - search across key, display name, description, hash (case-insensitive);
   - contract filter (`all`, `aleph.exec/1`, `aleph.compose/1`) for V-PROGRAM entries;
   - "show deprecated" toggle (default: show them with a muted/deprecated badge; do not silently hide them).
4. **Runtime table** (one unified table, category badge per row):
   - `Key` (`exec-1.5`, `snp-1.3`, `ubuntu26`, …);
   - `Display name`;
   - `Category`;
   - `Contract` / platform / GPU support (where applicable);
   - `Version/provenance` (for manifests: `manifest.version`, short `source.rev`, or parse from description as fallback);
   - `Hash` using `CopyableText` from DS (middle ellipsis + copy button), plus an external explorer/API link;
   - `Status` badges: `Default` (points to `defaults.*`/`*_contracts` key), `Deprecated`, `Latest` only if a deterministic rule exists (otherwise omit).
   - Sort by category, then natural version order if practical; avoid assuming all keys share one format.
5. **Detail panel/view** (click row, desktop side panel / mobile full view, following Nodes/VMs detail pattern):
   - catalog metadata (key, category, display name, description, hash, contract, deprecated);
   - links:
     - explorer STORE message URL (e.g. `/message/STORE/<hash>` on `explorer.aleph.im`);
     - raw API message URL `/api/v0/messages.json?hashes=<hash>`;
   - for `instance_runtimes` / `vprogram_runtimes`: resolve the manifest and show:
     - manifest name, version, format, platform, workload contract;
     - source repo/rev/build;
     - bundle ref, size, sha256, member roles;
     - boot info: cpu models, platform roothash, cmdline template;
     - attestation protocols;
     - GPU block (vendor, driver version, archs/boards);
     - TDX measurements (`mrtd`, `rtmr1`, `rtmr2`) for `tdx-*`.
   - manifest resolution errors show a non-blocking error message ("Manifest unavailable") while the row remains visible from aggregate metadata alone.
6. **Empty/error states**:
   - loading skeleton (use `withPendingLoading` from `src/lib/query.ts`; no fake zeros);
   - aggregate fetch failure: error card with retry, don't crash;
   - empty category: "No entries".

### 3.4 Suggested fetch/query strategy

Aggregate changes only when the team publishes a runtime release, so polling can be slow:

- `getVmImages()` in `src/api/client.ts` using `getAlephBaseUrl()` (defaults to `https://api2.aleph.im`):
  ```ts
  GET /api/v0/aggregates/0xFba561a84A537fCaa567bb7A2257e7142701ae2A.json?keys=vm-images
  ```
- Hook `useVmImages()` in `src/hooks/use-vm-images.ts`:
  - query key `["vm-images"]`;
  - `staleTime: 5 * 60_000`;
  - `refetchInterval: 5 * 60_000` (or disable automatic polling and expose a manual Refresh button; if polling, keep it low);
  - wrap with `withPendingLoading`.
- Do **not** fetch every manifest on page load. List rendering should use the aggregate metadata only. Resolve a manifest only when its detail panel is opened, and cache it (`staleTime: Infinity` is reasonable for immutable STORE content hashes; cache key includes the entry hash).
- For list data typing, preserve unknown/new sections/keys instead of hardcoding only today's keys; add a `VmImagesAggregate` type and `VmImageEntry { hash, display_name, description, deprecated?, contract? }`.

### 3.5 Classification rules for the view

Derive display labels from section + key prefix, never hardcode only current version numbers:

| Section | Display category | Extra metadata |
|---|---|---|
| `rootfs` | Rootfs / Instance base image | OS display name |
| `runtimes` | Program runtime | runtime display name |
| `firmwares` | Firmware | display name |
| `instance_runtimes`, key `snp-*` | Instance runtime (SEV-SNP) | GPU: no |
| `instance_runtimes`, key `snp-gpu-*` | Instance runtime (SEV-SNP, confidential GPU) | GPU: yes |
| `vprogram_runtimes`, key `exec-*` | V-PROGRAM runtime (exec) | contract `aleph.exec/1`, platform `sev_snp` |
| `vprogram_runtimes`, key `compose-*` | V-PROGRAM runtime (compose) | contract `aleph.compose/1`, platform `sev_snp` |
| `vprogram_runtimes`, key `gpu-*` | V-PROGRAM runtime (confidential GPU) | contract `aleph.exec/1`, platform `sev_snp`, GPU yes |
| `vprogram_runtimes`, key `tdx-*` | V-PROGRAM runtime (Intel TDX) | contract `aleph.exec/1`, platform `tdx` |

For unknown prefixes, show section + raw key and the `contract` field if present; do not discard the row.

### 3.6 Defaults and deprecation badges

- Highlight a row as `Default` when its key equals any of:
  - `defaults.rootfs`, `defaults.runtime`, `defaults.firmware`, `defaults.instance_runtime`;
  - values of `vprogram_contracts` / `vprogram_gpu_contracts`.
- Show the defaults summary separately so a user can see e.g. which rootfs/runtime/firmware is currently selected when no explicit option is passed.
- `deprecated: true` entries remain visible (messages may still pin them), styled muted with a `Deprecated` badge; do not link them as recommended.
- Do not treat "not in defaults" as obsolete: defaults can lag and older entries remain valid pinned runtimes.

---

## 4. Implementation map for `network-dashboard`

| File | Change |
|---|---|
| `src/api/client.ts` | Add `VM_IMAGES_SENDER` constant and `getVmImages()` using `getAlephBaseUrl()`; reuse existing fetch/error patterns; optionally add `getStoreMessage(hash)` and `getStoreContentUrl(message)` for detail resolution. |
| `src/api/types.ts` or new `src/api/vm-images-types.ts` | Add `VmImagesAggregate`, `VmImageEntry`, `VmImageDefaults`, `VmImageCategory` types. |
| `src/hooks/use-vm-images.ts` | `useVmImages()` query hook (5 min stale/refetch, `withPendingLoading`). |
| `src/hooks/use-runtime-manifest.ts` (optional) | Lazy detail query: STORE message -> manifest raw JSON, cache by hash. |
| `src/components/runtime-table.tsx` | Unified catalog table, category/contract/deprecated/GPU/default badges, copyable hash, sort/search. |
| `src/components/runtime-detail-panel.tsx` | Catalog metadata + lazy manifest/bundle/member/measurement details. |
| `src/components/runtime-summary-bar.tsx` | Counts and current defaults strip. |
| `src/app/runtimes/page.tsx` | Page composition, header, filters, loading/error states. |
| `src/config/nav.ts` | Add Resources nav entry (`Runtimes` / `Images`), update route icon if needed. |
| `src/lib/route-title.ts` + test | Add route title mapping. |
| `src/api/client.test.ts` / new tests | URL construction, response mapping, empty/error behavior; optional detail resolution test. |

### Data-fetching notes

Existing `getNodeState` / `getBuyflow` in `src/api/client.ts` are the pattern to follow for aggregate fetches:

- `getAlephBaseUrl()` respects `NEXT_PUBLIC_ALEPH_API_URL` and `?api=` override;
- throw clear `Aleph API error: <status>` on non-2xx;
- parse JSON defensively (aggregate may be missing/empty).

For detail manifest resolution:

1. `GET /api/v0/messages.json?hashes=<entry.hash>` -> first STORE message;
2. `content.item_hash` + `content.item_type`;
3. if `storage`: `GET {API_SERVER}/api/v0/storage/raw/<item_hash>`; if `ipfs`: `GET {IPFS_GATEWAY}/<item_hash>`;
4. parse manifest JSON; render fields per category. Treat missing/invalid manifest as an inline error, not a page failure.

### Testing expectations

- Unit tests for URL construction and snake/camel mapping if transform is added.
- Filter tests if the page has reusable filter functions (category, search, deprecated, contract).
- Component test for loading skeleton vs data vs error, and for `Default`/`Deprecated` badges.
- Manual verification against live aggregate: all current sections render; old versions remain accessible; `tdx-*` shows measurements after manifest lookup; missing manifest shows inline error.

---

## 5. Acceptance criteria

- [ ] A Resources navigation entry opens a static-export-compatible `/runtimes` page.
- [ ] Page fetches `vm-images` from api2 via `getAlephBaseUrl()` and renders all six non-default sections (`rootfs`, `runtimes`, `firmwares`, `instance_runtimes`, `vprogram_runtimes`) without hardcoding current version numbers.
- [ ] Summary shows counts per category and current defaults.
- [ ] Table supports search and category filter; deprecated entries are visible and badged; default entries are badged.
- [ ] Each row shows a copyable STORE hash with explorer/API links.
- [ ] Opening a V-PROGRAM or instance runtime detail resolves and displays manifest metadata; TDX entries show `mrtd`/`rtmr1`/`rtmr2`; GPU entries show GPU metadata; failures degrade to an inline error.
- [ ] Loading, empty and network-error states are handled with no fake zeros or crashes.
- [ ] Tests cover client/hook/filter/component behavior; lint, typecheck and test commands pass.

---

## 6. Reference: current aggregate and verification tools

At the time of writing, live `vm-images` contains:

- `rootfs`: `debian12`, `ubuntu22`, `ubuntu24`, `ubuntu26`;
- `runtimes`: `python3.12`;
- `firmwares`: `ovmf-default`;
- `instance_runtimes`: `snp-1.0` … `snp-1.3`, `snp-gpu-1.0`, `snp-gpu-1.1`;
- `vprogram_runtimes`: `exec-1.0` … `exec-1.5`, `compose-1.0` … `compose-1.5`, `gpu-1.0` … `gpu-1.2`, `tdx-1.0`, `tdx-1.1`;
- `defaults`, `vprogram_contracts`, `vprogram_gpu_contracts`.

Do not hardcode these counts or versions in the dashboard; they will grow with every runtime release.

In the `aleph-vm` repository, `scripts/verify_vm_images.py` verifies this aggregate end-to-end:

- STORE messages exist and are reachable;
- runtime manifests validate against the strict `RuntimeManifest` / `InstanceRuntimeManifest` models;
- bundle tarballs match `sha256`/size and contain the declared members, rootfs roothash and (TDX) measurements;
- descriptions/defaults/contracts are coherent;
- raw rootfs/runtime/firmware content is reachable.

That verification is an operator/publisher tool, not required for the dashboard view, but the checks define the invariants the catalog view is displaying.

---

## 7. Short explanation for UI copy (optional)

> **VM images and runtimes** are the immutable artifacts used to boot Aleph workloads. The `vm-images` catalog lists every published rootfs, program runtime, firmware, confidential instance runtime and V-PROGRAM runtime, along with its STORE hash, supported workload contract, platform and deprecation status. Defaults indicate what is chosen when no explicit runtime is requested; older entries remain listed because messages can still pin them.
