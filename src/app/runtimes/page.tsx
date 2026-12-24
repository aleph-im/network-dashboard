"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { usePageHeader } from "@aleph-front/ds/page-header";
import { Button } from "@aleph-front/ds/button";
import { Checkbox } from "@aleph-front/ds/checkbox";
import { Select } from "@aleph-front/ds/select";
import { ArrowClockwise } from "@phosphor-icons/react/dist/ssr";
import { RuntimeSummaryBar } from "@/components/runtime-summary-bar";
import { RuntimeTable } from "@/components/runtime-table";
import { RuntimeDetailPanel } from "@/components/runtime-detail-panel";
import { FilterToolbar } from "@/components/filter-toolbar";
import { FilterPanel } from "@/components/filter-panel";
import { useVmImages } from "@/hooks/use-vm-images";
import { useDebounce } from "@/hooks/use-debounce";
import type {
  VmImageCategory,
  VmImageEntry,
} from "@/api/vm-images-types";
import {
  countVmImagesByCategory,
  filterVmImages,
  VM_IMAGE_CATEGORY_META,
  vmImageContracts,
} from "@/lib/vm-images";
import { relativeTimeFromUnix } from "@/lib/format";

const CATEGORY_TABS: { value: VmImageCategory; label: string }[] = [
  { value: "rootfs", label: VM_IMAGE_CATEGORY_META.rootfs.tabLabel },
  { value: "runtime", label: VM_IMAGE_CATEGORY_META.runtime.tabLabel },
  { value: "firmware", label: VM_IMAGE_CATEGORY_META.firmware.tabLabel },
  {
    value: "instance_runtime",
    label: VM_IMAGE_CATEGORY_META.instance_runtime.tabLabel,
  },
  {
    value: "vprogram_runtime",
    label: VM_IMAGE_CATEGORY_META.vprogram_runtime.tabLabel,
  },
];

export default function RuntimesPage() {
  const {
    data: catalog,
    isLoading,
    isError,
    isFetching,
    error,
    refetch,
    dataUpdatedAt,
  } = useVmImages();
  const entries = catalog?.entries ?? [];

  const [searchInput, setSearchInput] = useState("");
  const debouncedQuery = useDebounce(searchInput, 300);
  const [category, setCategory] = useState<VmImageCategory | undefined>();
  const [contract, setContract] = useState("all");
  const [showDeprecated, setShowDeprecated] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const allCounts = useMemo(() => countVmImagesByCategory(entries), [entries]);
  const filteredEntries = useMemo(
    () =>
      filterVmImages(entries, {
        query: debouncedQuery,
        contract,
        showDeprecated,
      }),
    [entries, debouncedQuery, contract, showDeprecated],
  );
  const filteredCounts = useMemo(
    () => countVmImagesByCategory(filteredEntries),
    [filteredEntries],
  );
  const displayedEntries = useMemo(
    () =>
      category
        ? filteredEntries.filter((entry) => entry.category === category)
        : filteredEntries,
    [filteredEntries, category],
  );

  const categoryTabs = useMemo(
    () => [
      { value: undefined as VmImageCategory | undefined, label: "All" },
      ...CATEGORY_TABS,
      ...(allCounts.other > 0
        ? [{ value: "other" as VmImageCategory, label: "Other" }]
        : []),
    ],
    [allCounts.other],
  );

  const contractOptions = useMemo(
    () => [
      { value: "all", label: "All contracts" },
      ...vmImageContracts(entries).map((value) => ({ value, label: value })),
    ],
    [entries],
  );

  const activeFilterCount =
    (contract !== "all" ? 1 : 0) + (!showDeprecated ? 1 : 0);

  const selectedEntry = useMemo(
    () => (selectedId ? entries.find((entry) => entry.id === selectedId) ?? null : null),
    [entries, selectedId],
  );

  const handleSelect = useCallback((entry: VmImageEntry) => {
    setSelectedId(entry.id);
  }, []);

  const formattedCount = (status: VmImageCategory | undefined): string => {
    const key = status ?? "all";
    const filtered =
      key === "all"
        ? Object.values(filteredCounts).reduce((a, b) => a + b, 0)
        : filteredCounts[key];
    const unfiltered =
      key === "all"
        ? Object.values(allCounts).reduce((a, b) => a + b, 0)
        : allCounts[key];
    const hasNonCategoryFilters =
      debouncedQuery.trim() !== "" || contract !== "all" || !showDeprecated;
    if (hasNonCategoryFilters && filtered !== unfiltered) {
      return `${filtered}/${unfiltered}`;
    }
    return `${unfiltered}`;
  };

  function resetFilters() {
    startTransition(() => {
      setContract("all");
      setShowDeprecated(true);
    });
  }

  const total = entries.length;
  const refreshButton = (
    <Button
      variant="text"
      size="xs"
      iconLeft={<ArrowClockwise />}
      onClick={() => {
        void refetch();
      }}
      disabled={isFetching}
    >
      {isFetching ? "Refreshing…" : "Refresh"}
    </Button>
  );

  usePageHeader({
    title: total > 0 ? `Runtimes · ${total} entries` : "Runtimes",
    actions: <span className="hidden md:inline-flex">{refreshButton}</span>,
  });

  const header = (
    <div className="mb-10">
      <h1 className="text-4xl">VM Images &amp; Runtimes</h1>
      <p className="mt-2 text-base text-muted-foreground">
        Published image and runtime catalog on Aleph Cloud
      </p>
      <p className="mt-3 max-w-3xl text-sm text-muted-foreground/70">
        Immutable artifacts used to boot Aleph workloads. Defaults show what is
        selected when no explicit runtime is requested; older entries remain
        listed because messages can still pin them.
      </p>
      {dataUpdatedAt > 0 && !isLoading && (
        <p className="mt-2 text-xs text-muted-foreground/50">
          Catalog refreshed {relativeTimeFromUnix(dataUpdatedAt / 1000)}
        </p>
      )}
    </div>
  );

  if (isError && !catalog) {
    return (
      <div>
        {header}
        <div className="rounded-lg border border-edge bg-muted/30 p-6">
          <p className="text-sm text-muted-foreground">
            The VM images catalog is temporarily unavailable
            {error ? ` — ${error.message}` : ""}.
          </p>
          <div className="mt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void refetch();
              }}
              disabled={isFetching}
            >
              Retry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const hasActiveFilters =
    debouncedQuery.trim() !== "" ||
    contract !== "all" ||
    !showDeprecated ||
    category !== undefined;

  return (
    <div>
      {header}

      {isError && catalog && (
        <p className="mb-4 rounded-lg border border-warning-400/20 bg-warning-400/5 p-3 text-xs text-warning-300">
          Latest refresh failed — showing the previously loaded catalog.
        </p>
      )}

      <div className="mb-8">
        <RuntimeSummaryBar catalog={catalog} isLoading={isLoading} />
      </div>

      {isLoading && !catalog ? (
        <RuntimeTable
          entries={[]}
          isLoading
          onSelect={handleSelect}
        />
      ) : (
        <>
          <FilterToolbar
            statuses={categoryTabs}
            activeStatus={category}
            onStatusChange={(next) => {
              startTransition(() => setCategory(next));
            }}
            formatCount={formattedCount}
            filtersOpen={filtersOpen}
            onFiltersToggle={() => setFiltersOpen((v) => !v)}
            activeFilterCount={activeFilterCount}
            searchValue={searchInput}
            onSearchChange={setSearchInput}
            searchPlaceholder="Search key, name, description, hash..."
          />

          <FilterPanel
            open={filtersOpen}
            activeCount={activeFilterCount}
            onReset={resetFilters}
          >
            <div className="grid grid-cols-1 gap-8 p-6 pb-8 sm:grid-cols-2 sm:p-8 sm:pb-10">
              <div>
                <span className="mb-4 block text-xs font-semibold uppercase tracking-wider text-muted-foreground/50">
                  Workload contract
                </span>
                <Select
                  size="sm"
                  value={contract}
                  onValueChange={(value) => {
                    startTransition(() => setContract(value));
                  }}
                  options={contractOptions}
                />
                <p className="mt-2 text-xs text-muted-foreground/50">
                  Filters V-PROGRAM runtimes by their supported workload
                  contract.
                </p>
              </div>
              <div>
                <span className="mb-4 block text-xs font-semibold uppercase tracking-wider text-muted-foreground/50">
                  Deprecated entries
                </span>
                <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-muted-foreground select-none">
                  <Checkbox
                    size="sm"
                    checked={showDeprecated}
                    onCheckedChange={(value) => {
                      startTransition(() => setShowDeprecated(value === true));
                    }}
                  />
                  <span>
                    Show deprecated
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground/50">
                      — older versions messages may still pin
                    </span>
                  </span>
                </label>
              </div>
            </div>
          </FilterPanel>

          <div className="flex gap-6">
            <div className="min-w-0 flex-1">
              <RuntimeTable
                entries={displayedEntries}
                isLoading={false}
                {...(selectedEntry ? { selectedKey: selectedEntry.id } : {})}
                onSelect={handleSelect}
                emptyMessage={
                  hasActiveFilters
                    ? "No runtimes match these filters."
                    : "No entries published."
                }
              />
            </div>
            {selectedEntry && (
              <>
                <div
                  className="fixed inset-0 z-40 bg-black/50 lg:hidden"
                  onClick={() => setSelectedId(null)}
                  aria-hidden="true"
                />
                <div className="fixed inset-y-0 right-0 z-50 w-full max-w-sm overflow-y-auto bg-surface p-4 shadow-lg lg:static lg:z-auto lg:w-96 lg:max-w-none lg:overflow-y-auto lg:bg-transparent lg:p-0 lg:shadow-none">
                  <RuntimeDetailPanel
                    entry={selectedEntry}
                    onClose={() => setSelectedId(null)}
                  />
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
