"use client";

import { useMemo, useState } from "react";
import { Table, type Column } from "@aleph-front/ds/table";
import { Badge } from "@aleph-front/ds/badge";
import { CopyableText } from "@aleph-front/ds/copyable-text";
import { Skeleton } from "@aleph-front/ds/ui/skeleton";
import { Spinner } from "@aleph-front/ds/ui/spinner";
import { MobileTableCardRow } from "@/components/mobile-table-card-row";
import { getStoreMessageApiUrl } from "@/api/client";
import type { VmImageEntry } from "@/api/vm-images-types";
import { applySort, type SortDirection } from "@/lib/sort";
import { explorerMessageUrl } from "@/lib/format";
import { platformLabel } from "@/lib/vm-images";

export function RuntimeStatusBadges({ entry }: { entry: VmImageEntry }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {entry.isDefault && (
        <span title={entry.defaultFor.join(", ")}>
          <Badge fill="outline" variant="success" size="sm">
            Default
          </Badge>
        </span>
      )}
      {entry.deprecated && (
        <Badge fill="outline" variant="warning" size="sm">
          Deprecated
        </Badge>
      )}
      {!entry.isDefault && !entry.deprecated && (
        <Badge fill="outline" variant="default" size="sm">
          Active
        </Badge>
      )}
    </div>
  );
}

function PlatformContractCell({ entry }: { entry: VmImageEntry }) {
  const platform = platformLabel(entry.platform);
  if (!entry.contract && !platform && !entry.gpu) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {entry.contract && (
        <span className="font-mono text-xs">{entry.contract}</span>
      )}
      {platform && (
        <Badge fill="outline" variant="default" size="sm">
          {platform}
        </Badge>
      )}
      {entry.gpu && (
        <Badge fill="outline" variant="info" size="sm">
          GPU
        </Badge>
      )}
    </div>
  );
}

function HashCell({ entry }: { entry: VmImageEntry }) {
  return (
    <div className="flex items-center gap-2">
      <CopyableText
        text={entry.hash}
        startChars={8}
        endChars={8}
        size="sm"
        href={explorerMessageUrl(entry.hash)}
      />
      <a
        href={getStoreMessageApiUrl(entry.hash)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="text-[10px] font-semibold uppercase tracking-wider text-primary-500 hover:underline dark:text-primary-300"
      >
        API ↗
      </a>
    </div>
  );
}

const columns: Column<VmImageEntry>[] = [
  {
    header: "Key",
    accessor: (entry) => <span className="font-mono text-xs">{entry.key}</span>,
    sortable: true,
    sortValue: (entry) => entry.key,
  },
  {
    header: "Name",
    accessor: (entry) => (
      <div className="min-w-0">
        <span className="block text-sm">{entry.displayName}</span>
        {entry.description && (
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {entry.description}
          </span>
        )}
      </div>
    ),
    sortable: true,
    sortValue: (entry) => entry.displayName,
  },
  {
    header: "Category",
    accessor: (entry) => (
      <Badge fill="outline" variant="default" size="sm">
        {entry.categoryLabel}
      </Badge>
    ),
    sortable: true,
    sortValue: (entry) => entry.categoryLabel,
  },
  {
    header: "Platform / contract",
    accessor: (entry) => <PlatformContractCell entry={entry} />,
    sortable: true,
    sortValue: (entry) =>
      [entry.platform ?? "", entry.contract ?? "", entry.gpu ? "GPU" : ""].join(
        " ",
      ),
  },
  {
    header: "Version / provenance",
    accessor: (entry) => (
      <span className="font-mono text-xs text-muted-foreground">
        {entry.provenance ?? "—"}
      </span>
    ),
    sortable: true,
    sortValue: (entry) => entry.provenance ?? "",
  },
  {
    header: "Hash",
    accessor: (entry) => <HashCell entry={entry} />,
    sortable: true,
    sortValue: (entry) => entry.hash,
  },
  {
    header: "Status",
    accessor: (entry) => <RuntimeStatusBadges entry={entry} />,
    sortable: true,
    sortValue: (entry) =>
      entry.deprecated ? "2" : entry.isDefault ? "0" : "1",
  },
];

function MobileRuntimeCard({
  entry,
  onSelect,
}: {
  entry: VmImageEntry;
  onSelect: (entry: VmImageEntry) => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`View details for ${entry.key}`}
      onClick={() => onSelect(entry)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(entry);
        }
      }}
      className="cursor-pointer"
    >
      <MobileTableCardRow
        primary={
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-sm">{entry.key}</span>
              <RuntimeStatusBadges entry={entry} />
            </div>
            <span className="text-xs text-muted-foreground">
              {entry.displayName}
            </span>
          </div>
        }
        fields={[
          { label: "Category", value: entry.categoryLabel },
          {
            label: "Platform / contract",
            value: <PlatformContractCell entry={entry} />,
          },
          { label: "Version", value: entry.provenance ?? "—" },
          { label: "Hash", value: <HashCell entry={entry} />, stack: true },
        ]}
      />
    </div>
  );
}

type Props = {
  entries: VmImageEntry[];
  isLoading: boolean;
  selectedKey?: string;
  onSelect: (entry: VmImageEntry) => void;
  emptyMessage?: string;
};

export function RuntimeTable({
  entries,
  isLoading,
  selectedKey,
  onSelect,
  emptyMessage = "No entries",
}: Props) {
  const [sortColumn, setSortColumn] = useState<string | undefined>();
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  const sorted = useMemo(
    () => applySort(entries, columns, sortColumn, sortDirection),
    [entries, sortColumn, sortDirection],
  );

  if (isLoading) {
    return (
      <div
        className="space-y-3"
        role="status"
        aria-label="Loading catalog entries"
      >
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner className="size-4" />
          Loading catalog entries…
        </p>
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="hidden md:block">
        <Table
          columns={columns}
          data={sorted}
          keyExtractor={(entry) => entry.id}
          onRowClick={onSelect}
          activeKey={selectedKey}
          emptyState={emptyMessage}
          {...(sortColumn ? { sortColumn } : {})}
          sortDirection={sortDirection}
          onSortChange={(column, direction) => {
            setSortColumn(column);
            setSortDirection(direction);
          }}
        />
      </div>

      <div className="space-y-3 md:hidden">
        {sorted.length === 0 ? (
          <p className="text-sm text-muted-foreground">{emptyMessage}</p>
        ) : (
          sorted.map((entry) => (
            <MobileRuntimeCard
              key={entry.id}
              entry={entry}
              onSelect={onSelect}
            />
          ))
        )}
      </div>
    </div>
  );
}
