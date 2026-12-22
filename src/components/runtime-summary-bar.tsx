"use client";

import { Card } from "@aleph-front/ds/card";
import { Badge } from "@aleph-front/ds/badge";
import { Skeleton } from "@aleph-front/ds/ui/skeleton";
import { Spinner } from "@aleph-front/ds/ui/spinner";
import type {
  VmImageCategory,
  VmImageEntry,
  VmImagesCatalog,
} from "@/api/vm-images-types";
import {
  countVmImagesByCategory,
  VM_IMAGE_CATEGORY_META,
} from "@/lib/vm-images";

const SUMMARY_CATEGORIES: VmImageCategory[] = [
  "rootfs",
  "runtime",
  "firmware",
  "instance_runtime",
  "vprogram_runtime",
];

type StatCardProps = {
  label: string;
  value: number;
  subtitle: string;
  color?: string;
};

function RuntimeStatCard({ label, value, subtitle, color }: StatCardProps) {
  return (
    <div
      className="stat-card flex flex-col border border-edge bg-muted/30 p-4 md:p-6"
      style={color ? ({ "--stat-tint": color } as React.CSSProperties) : undefined}
    >
      <div className="flex items-center gap-2">
        {color ? (
          <span
            className="inline-block size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: color }}
          />
        ) : null}
        <p className="min-w-0 truncate text-xs font-semibold uppercase tracking-widest text-muted-foreground/70">
          {label}
        </p>
      </div>
      <p
        className="mt-3 font-heading text-3xl font-extrabold tabular-nums tracking-tight md:text-4xl"
        {...(color ? { style: { color } } : {})}
      >
        {value.toLocaleString("en-US")}
      </p>
      <p className="mt-auto pt-2 text-xs text-muted-foreground/60">{subtitle}</p>
    </div>
  );
}

function DefaultItem({
  label,
  section,
  keyName,
  entriesById,
}: {
  label: string;
  section: string;
  keyName: string | null;
  entriesById: Map<string, VmImageEntry>;
}) {
  const entry = keyName
    ? entriesById.get(`${section}:${keyName}`)
    : undefined;
  return (
    <div className="min-w-0">
      <dt className="text-xs uppercase tracking-wider text-muted-foreground/50">
        {label}
      </dt>
      <dd className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5 text-sm">
        {keyName ? (
          <>
            <span className="font-mono text-xs">{keyName}</span>
            {entry && entry.displayName !== keyName && (
              <span className="text-xs text-muted-foreground">
                · {entry.displayName}
              </span>
            )}
            {entry?.deprecated && (
              <Badge fill="outline" variant="warning" size="sm">
                Deprecated
              </Badge>
            )}
          </>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </dd>
    </div>
  );
}

type Props = {
  catalog: VmImagesCatalog | undefined;
  isLoading: boolean;
};

export function RuntimeSummaryBar({ catalog, isLoading }: Props) {
  if (isLoading) {
    return (
      <div
        className="space-y-4"
        role="status"
        aria-label="Loading runtime catalog"
      >
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner className="size-4" />
          Loading catalog…
        </p>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
        <Card padding="md">
          <Skeleton className="h-28 w-full" />
        </Card>
      </div>
    );
  }

  const entries = catalog?.entries ?? [];
  const defaults = catalog?.defaults;
  const counts = countVmImagesByCategory(entries);
  const deprecated = entries.filter((entry) => entry.deprecated).length;
  const entriesById = new Map(entries.map((entry) => [entry.id, entry]));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <RuntimeStatCard
          label="Total entries"
          value={entries.length}
          subtitle="published image & runtime references"
        />
        <RuntimeStatCard
          label="Active"
          value={entries.length - deprecated}
          subtitle="not marked deprecated"
          color="var(--color-success-500)"
        />
        <RuntimeStatCard
          label="Deprecated"
          value={deprecated}
          subtitle="still listed — messages may pin them"
          color="var(--color-warning-500)"
        />
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {SUMMARY_CATEGORIES.map((category) => (
          <RuntimeStatCard
            key={category}
            label={VM_IMAGE_CATEGORY_META[category].tabLabel}
            value={counts[category]}
            subtitle="entries"
          />
        ))}
      </div>

      <Card padding="md">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Current defaults
          </h3>
          <span className="text-[11px] text-muted-foreground/60">
            Selected when no explicit runtime is requested
          </span>
        </div>
        <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          <DefaultItem
            label="Rootfs"
            section="rootfs"
            keyName={defaults?.rootfs ?? null}
            entriesById={entriesById}
          />
          <DefaultItem
            label="Program runtime"
            section="runtimes"
            keyName={defaults?.runtime ?? null}
            entriesById={entriesById}
          />
          <DefaultItem
            label="Firmware"
            section="firmwares"
            keyName={defaults?.firmware ?? null}
            entriesById={entriesById}
          />
          <DefaultItem
            label="Instance runtime"
            section="instance_runtimes"
            keyName={defaults?.instanceRuntime ?? null}
            entriesById={entriesById}
          />
          {Object.entries(defaults?.vprogramContracts ?? {}).map(
            ([contract, key]) => (
              <DefaultItem
                key={`contract-${contract}`}
                label={contract}
                section="vprogram_runtimes"
                keyName={key}
                entriesById={entriesById}
              />
            ),
          )}
          {Object.entries(defaults?.vprogramGpuContracts ?? {}).map(
            ([contract, key]) => (
              <DefaultItem
                key={`gpu-contract-${contract}`}
                label={`${contract} (GPU)`}
                section="vprogram_runtimes"
                keyName={key}
                entriesById={entriesById}
              />
            ),
          )}
        </dl>
        {defaults && Object.keys(defaults.vprogramModels).length > 0 && (
          <p className="mt-4 border-t border-edge pt-3 text-xs text-muted-foreground/60">
            V-PROGRAM model contracts:{" "}
            {Object.entries(defaults.vprogramModels)
              .map(([model, contract]) => `${model} → ${contract}`)
              .join(" · ")}
          </p>
        )}
      </Card>
    </div>
  );
}
