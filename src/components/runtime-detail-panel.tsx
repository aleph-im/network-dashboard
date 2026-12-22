"use client";

import type { ReactNode } from "react";
import { Card } from "@aleph-front/ds/card";
import { Badge } from "@aleph-front/ds/badge";
import { CopyableText } from "@aleph-front/ds/copyable-text";
import { Skeleton } from "@aleph-front/ds/ui/skeleton";
import {
  getStoreMessageApiUrl,
  getStoreContentUrl,
} from "@/api/client";
import type {
  RuntimeAttestation,
  RuntimeBoot,
  RuntimeBundle,
  RuntimeGpu,
  RuntimeManifest,
  RuntimeMeasurements,
  RuntimeSource,
  StoreMessageInfo,
  VmImageEntry,
} from "@/api/vm-images-types";
import { useRuntimeDetail } from "@/hooks/use-runtime-manifest";
import {
  explorerMessageUrl,
  explorerWalletUrl,
  formatDateTime,
} from "@/lib/format";
import { isManifestCategory, platformLabel } from "@/lib/vm-images";
import { RuntimeStatusBadges } from "@/components/runtime-table";

function formatBytes(bytes: number): string {
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

function MetaRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-0.5 text-sm">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-right text-xs">{children}</dd>
    </div>
  );
}

function SubSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-t border-edge pt-3">
      <h5 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h5>
      {children}
    </div>
  );
}

function attestationLabel(att: RuntimeAttestation): string {
  const parts = [att.protocol ?? "unknown"];
  if (att.version) parts.push(`v${att.version}`);
  if (att.transport?.type || att.transport?.port != null) {
    parts.push(
      [att.transport.type ?? "tcp", att.transport.port ?? ""]
        .filter((p) => p !== "")
        .join(" "),
    );
  }
  return parts.join(" · ");
}

function StoreMessageDetails({
  message,
  isManifest,
}: {
  message: StoreMessageInfo;
  isManifest: boolean;
}) {
  const contentUrl = getStoreContentUrl(message);
  return (
    <dl className="space-y-1.5">
      <MetaRow label="Item type">
        <Badge fill="outline" variant="default" size="sm">
          {message.itemType}
        </Badge>
      </MetaRow>
      <MetaRow label="Content hash">
        <CopyableText
          text={message.itemHash}
          startChars={10}
          endChars={8}
          size="sm"
        />
      </MetaRow>
      {message.address && (
        <MetaRow label="Publisher">
          <CopyableText
            text={message.address}
            startChars={8}
            endChars={6}
            size="sm"
            href={explorerWalletUrl(message.address)}
          />
        </MetaRow>
      )}
      {message.timeSec != null && (
        <MetaRow label="Published">
          {formatDateTime(new Date(message.timeSec * 1000).toISOString())}
        </MetaRow>
      )}
      {message.mimeType && (
        <MetaRow label="MIME type">
          <span className="font-mono text-xs">{message.mimeType}</span>
        </MetaRow>
      )}
      {contentUrl && (
        <div className="pt-1">
          <a
            href={contentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-primary-500 hover:underline dark:text-primary-300"
          >
            {isManifest ? "Open manifest JSON ↗" : "Open artifact ↗"}
          </a>
        </div>
      )}
    </dl>
  );
}

function SourceDetails({ source }: { source: RuntimeSource }) {
  return (
    <SubSection title="Source">
      <dl className="space-y-1.5">
        {source.repo && (
          <MetaRow label="Repo">
            <a
              href={source.repo}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary-500 hover:underline dark:text-primary-300"
            >
              {source.repo}
            </a>
          </MetaRow>
        )}
        {source.rev && (
          <MetaRow label="Revision">
            <span className="font-mono text-xs">{source.rev}</span>
          </MetaRow>
        )}
      </dl>
      {source.build && (
        <div className="mt-2">
          <h6 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/60">
            Build command
          </h6>
          <pre className="mt-1 overflow-x-auto rounded-md bg-muted/40 p-2 font-mono text-[11px] whitespace-pre-wrap break-all">
            {source.build}
          </pre>
        </div>
      )}
    </SubSection>
  );
}

function BootDetails({ boot }: { boot: RuntimeBoot }) {
  return (
    <SubSection title="Boot">
      <dl className="space-y-1.5">
        {boot.method && (
          <MetaRow label="Method">
            <span className="font-mono text-xs">{boot.method}</span>
          </MetaRow>
        )}
        {boot.cpu_models && boot.cpu_models.length > 0 && (
          <MetaRow label="CPU models">{boot.cpu_models.join(", ")}</MetaRow>
        )}
        {boot.kernel_hashes != null && (
          <MetaRow label="Kernel hashes">
            {boot.kernel_hashes ? "Yes" : "No"}
          </MetaRow>
        )}
        {boot.platform_roothash && (
          <MetaRow label="Platform roothash">
            <CopyableText
              text={boot.platform_roothash}
              startChars={12}
              endChars={8}
              size="sm"
            />
          </MetaRow>
        )}
      </dl>
      {boot.cmdline_template && (
        <div className="mt-2">
          <h6 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/60">
            Cmdline template
          </h6>
          <pre className="mt-1 overflow-x-auto rounded-md bg-muted/40 p-2 font-mono text-[11px] whitespace-pre-wrap break-all">
            {boot.cmdline_template}
          </pre>
        </div>
      )}
    </SubSection>
  );
}

function BundleDetails({ bundle }: { bundle: RuntimeBundle }) {
  const members = bundle.members ? Object.entries(bundle.members) : [];
  return (
    <SubSection title="Bundle">
      <dl className="space-y-1.5">
        {bundle.ref && (
          <MetaRow label="Ref STORE">
            <CopyableText
              text={bundle.ref}
              startChars={10}
              endChars={8}
              size="sm"
              href={explorerMessageUrl(bundle.ref)}
            />
          </MetaRow>
        )}
        {bundle.sha256 && (
          <MetaRow label="SHA-256">
            <CopyableText
              text={bundle.sha256}
              startChars={10}
              endChars={8}
              size="sm"
            />
          </MetaRow>
        )}
        {bundle.size != null && (
          <MetaRow label="Size">{formatBytes(bundle.size)}</MetaRow>
        )}
      </dl>
      {members.length > 0 && (
        <div className="mt-2">
          <h6 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/60">
            Members
          </h6>
          <ul className="mt-1 space-y-1 text-xs">
            {members.map(([role, path]) => (
              <li key={role} className="flex justify-between gap-3">
                <span className="text-muted-foreground">{role}</span>
                <span className="break-all text-right font-mono">{path}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </SubSection>
  );
}

function GpuDetails({ gpu }: { gpu: RuntimeGpu }) {
  const archs = gpu.archs ? Object.entries(gpu.archs) : [];
  return (
    <SubSection title="GPU">
      <dl className="space-y-1.5">
        {gpu.vendor && <MetaRow label="Vendor">{gpu.vendor}</MetaRow>}
        {gpu.driver_version && (
          <MetaRow label="Driver">
            <span className="font-mono text-xs">{gpu.driver_version}</span>
          </MetaRow>
        )}
      </dl>
      {archs.length > 0 && (
        <div className="mt-2 space-y-2">
          {archs.map(([arch, info]) => (
            <div key={arch}>
              <h6 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/60">
                {arch}
              </h6>
              {info.accepted_models && info.accepted_models.length > 0 && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Accepted: {info.accepted_models.join(", ")}
                </p>
              )}
              {info.boards &&
                Object.entries(info.boards).map(([deviceId, boards]) => (
                  <div key={deviceId} className="mt-1">
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {deviceId}
                    </span>
                    <ul className="ml-2 space-y-0.5 text-xs">
                      {boards.map((board, i) => (
                        <li key={`${deviceId}-${i}`}>
                          {board.name ?? board.chip_sku ?? "—"}
                          {board.project ? ` (${board.project})` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          ))}
        </div>
      )}
    </SubSection>
  );
}

function MeasurementsDetails({
  measurements,
}: {
  measurements: RuntimeMeasurements;
}) {
  const rows: { label: string; value: string | undefined }[] = [
    { label: "MRTD", value: measurements.mrtd },
    { label: "RTMR1", value: measurements.rtmr1 },
    { label: "RTMR2", value: measurements.rtmr2 },
  ];
  const present = rows.filter((row) => row.value);
  if (present.length === 0) return null;
  return (
    <SubSection title="TDX measurements">
      <dl className="space-y-1.5">
        {present.map((row) => (
          <MetaRow key={row.label} label={row.label}>
            <CopyableText
              text={row.value!}
              startChars={16}
              endChars={8}
              size="sm"
            />
          </MetaRow>
        ))}
      </dl>
    </SubSection>
  );
}

function ManifestDetails({ manifest }: { manifest: RuntimeManifest }) {
  const platform = platformLabel(manifest.platform ?? null);
  const attestations = manifest.attestation ?? [];
  return (
    <div className="space-y-3 text-sm">
      <dl className="space-y-1.5">
        {manifest.name && (
          <MetaRow label="Manifest">{manifest.name}</MetaRow>
        )}
        {manifest.version && (
          <MetaRow label="Version">{manifest.version}</MetaRow>
        )}
        {manifest.format && (
          <MetaRow label="Format">
            <span className="font-mono text-xs">{manifest.format}</span>
          </MetaRow>
        )}
        {platform && (
          <MetaRow label="Platform">
            <Badge fill="outline" variant="default" size="sm">
              {platform}
            </Badge>
          </MetaRow>
        )}
        {manifest.workload?.contract && (
          <MetaRow label="Workload">
            <span className="font-mono text-xs">
              {manifest.workload.contract}
            </span>
          </MetaRow>
        )}
        {manifest.workload?.upstream_port != null && (
          <MetaRow label="Upstream port">
            <span className="font-mono text-xs">
              {manifest.workload.upstream_port}
            </span>
          </MetaRow>
        )}
        {attestations.length > 0 && (
          <MetaRow label="Attestation">
            {attestations.map(attestationLabel).join("; ")}
          </MetaRow>
        )}
      </dl>
      {manifest.source && <SourceDetails source={manifest.source} />}
      {manifest.boot && <BootDetails boot={manifest.boot} />}
      {manifest.bundle && <BundleDetails bundle={manifest.bundle} />}
      {manifest.gpu && <GpuDetails gpu={manifest.gpu} />}
      {manifest.measurements && (
        <MeasurementsDetails measurements={manifest.measurements} />
      )}
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-1.5">
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-3/4" />
    </div>
  );
}

function WarningNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-warning-400/20 bg-warning-400/5 p-2.5 text-xs text-warning-300">
      {children}
    </p>
  );
}

type Props = {
  entry: VmImageEntry;
  onClose: () => void;
};

export function RuntimeDetailPanel({ entry, onClose }: Props) {
  const {
    data: detail,
    isLoading: detailLoading,
    isError: detailIsError,
    error: detailError,
  } = useRuntimeDetail(entry);
  const expectsManifest = isManifestCategory(entry.category);
  const platform = platformLabel(entry.platform);

  return (
    <Card
      padding="md"
      variant="ghost"
      className="w-full rounded-xl border border-foreground/[0.06] bg-foreground/[0.03] lg:sticky lg:top-0 lg:w-96"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <Badge fill="outline" variant="default" size="sm">
              {entry.categoryLabel}
            </Badge>
            <RuntimeStatusBadges entry={entry} />
          </div>
          <h3 className="truncate text-sm font-bold">{entry.displayName}</h3>
          <p className="font-mono text-[11px] text-muted-foreground">
            {entry.key}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close panel"
          className="shrink-0 text-muted-foreground hover:text-foreground"
        >
          <svg
            className="size-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      <dl className="space-y-2 text-sm">
        <MetaRow label="Key">
          <span className="font-mono text-xs">{entry.key}</span>
        </MetaRow>
        <MetaRow label="Category">{entry.categoryLabel}</MetaRow>
        <MetaRow label="STORE hash">
          <CopyableText
            text={entry.hash}
            startChars={10}
            endChars={10}
            size="sm"
            href={explorerMessageUrl(entry.hash)}
          />
        </MetaRow>
        {platform && <MetaRow label="Platform">{platform}</MetaRow>}
        {entry.contract && (
          <MetaRow label="Contract">
            <span className="font-mono text-xs">{entry.contract}</span>
          </MetaRow>
        )}
        {expectsManifest && (
          <MetaRow label="GPU support">
            <Badge
              fill="outline"
              variant={entry.gpu ? "info" : "default"}
              size="sm"
            >
              {entry.gpu ? "Yes" : "No"}
            </Badge>
          </MetaRow>
        )}
        <MetaRow label="Defaults">
          {entry.defaultFor.length > 0
            ? entry.defaultFor.join(", ")
            : "—"}
        </MetaRow>
      </dl>

      {entry.description && (
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          {entry.description}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-3 text-xs">
        <a
          href={explorerMessageUrl(entry.hash)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary-500 hover:underline dark:text-primary-300"
        >
          Explorer STORE message ↗
        </a>
        <a
          href={getStoreMessageApiUrl(entry.hash)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary-500 hover:underline dark:text-primary-300"
        >
          Raw API JSON ↗
        </a>
      </div>

      <section className="mt-4 space-y-2 border-t border-edge pt-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          STORE message
        </h4>
        {detailLoading ? (
          <DetailSkeleton />
        ) : detailIsError ? (
          <WarningNote>
            STORE message unavailable —{" "}
            {detailError?.message ?? "failed to resolve content"}.
          </WarningNote>
        ) : detail ? (
          <StoreMessageDetails
            message={detail.message}
            isManifest={expectsManifest}
          />
        ) : null}
      </section>

      {expectsManifest && (
        <section className="mt-4 space-y-2 border-t border-edge pt-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Runtime manifest
          </h4>
          {detailLoading ? (
            <DetailSkeleton />
          ) : detailIsError ? (
            <WarningNote>
              Manifest unavailable — the STORE message could not be resolved.
            </WarningNote>
          ) : detail?.manifestError ? (
            <WarningNote>
              Manifest unavailable — {detail.manifestError}.
            </WarningNote>
          ) : detail?.manifest ? (
            <ManifestDetails manifest={detail.manifest} />
          ) : (
            <p className="text-xs text-muted-foreground">
              No manifest found for this entry.
            </p>
          )}
        </section>
      )}
    </Card>
  );
}
