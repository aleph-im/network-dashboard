"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "@phosphor-icons/react";
import { Card } from "@aleph-front/ds/card";
import { Badge } from "@aleph-front/ds/badge";
import { Skeleton } from "@aleph-front/ds/ui/skeleton";
import { CopyableText } from "@aleph-front/ds/copyable-text";
import { StatusDot } from "@aleph-front/ds/status-dot";
import { useVM } from "@/hooks/use-vms";
import { useNodes } from "@/hooks/use-nodes";
import { useVMMessageInfo } from "@/hooks/use-vm-creation-times";
import {
  getIssueDescription,
  isDiscrepancyStatus,
} from "@/hooks/use-issues";
import { usePagination } from "@/hooks/use-pagination";
import { TablePagination } from "@/components/table-pagination";
import {
  relativeTime,
  formatDateTime,
} from "@/lib/format";
import { VM_STATUS_VARIANT, vmStatusToDot } from "@/lib/status-map";

type VMDetailViewProps = {
  hash: string;
};

function MetaItem({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex justify-between gap-4 py-1">
      <dt className="text-muted-foreground shrink-0">{label}</dt>
      <dd className="min-w-0 truncate text-right">{children}</dd>
    </div>
  );
}

export function VMDetailView({ hash }: VMDetailViewProps) {
  const router = useRouter();
  const { data: vm, isLoading, error } = useVM(hash);
  const { data: messageInfo } = useVMMessageInfo([hash]);
  const { data: nodes } = useNodes();
  const nodeNamesByHash = useMemo(() => {
    const map = new Map<string, string>();
    for (const n of nodes ?? []) {
      if (n.name) map.set(n.hash, n.name);
    }
    return map;
  }, [nodes]);
  const allocatedNodeName = vm?.allocatedNode
    ? nodeNamesByHash.get(vm.allocatedNode)
    : undefined;
  const {
    page: historyPage,
    pageSize: historyPageSize,
    totalPages: historyTotalPages,
    totalItems: historyTotalItems,
    startItem: historyStartItem,
    endItem: historyEndItem,
    pageItems: historyPageItems,
    setPage: setHistoryPage,
    setPageSize: setHistoryPageSize,
  } = usePagination(vm?.history ?? []);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!vm) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => router.back()}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Virtual Machines
        </button>
        <Card padding="md" variant="ghost" className="border border-foreground/[0.06] bg-foreground/[0.03]">
          <h3 className="text-sm font-semibold">VM not found</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {error
              ? `Failed to load VM ${hash}: ${error.message}`
              : `No VM found with hash ${hash}`}
          </p>
        </Card>
      </div>
    );
  }

  const vmName = vm.name ?? messageInfo?.get(vm.hash)?.name;
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => router.back()}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Virtual Machines
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <StatusDot status={vmStatusToDot(vm.status)} />
        {vmName ? (
          <h2 className="text-xl font-bold">{vmName}</h2>
        ) : (
          <CopyableText text={hash} startChars={8} endChars={8} size="md" />
        )}
        <Badge fill="outline" variant="default" size="sm">
          {vm.type}
        </Badge>
        <Badge fill="outline"
          variant={VM_STATUS_VARIANT[vm.status]}
          size="sm"
        >
          {vm.status}
        </Badge>
        {vm.paymentStatus && (
          <Badge fill="outline"
            variant={
              vm.paymentStatus === "validated" ? "success" : "error"
            }
            size="sm"
          >
            {vm.paymentStatus}
          </Badge>
        )}
      </div>

      {/* Issue explanation */}
      {isDiscrepancyStatus(vm.status) && (
        <div className="rounded-lg border border-warning-400/20 bg-warning-400/5 p-4">
          <p className="text-sm leading-relaxed text-warning-300">
            {getIssueDescription(vm.status)}
          </p>
        </div>
      )}

      {/* Metadata */}
      <Card padding="md">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Details
        </h3>
        <dl className="grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
          <MetaItem label="Hash">
            <CopyableText
              text={vm.hash}
              startChars={8}
              endChars={8}
              size="sm"
            />
          </MetaItem>
          {(() => {
            const owner = vm.owner ?? messageInfo?.get(vm.hash)?.sender ?? null;
            if (!owner) return null;
            return (
              <MetaItem label="Owner">
                <CopyableText
                  text={owner}
                  startChars={8}
                  endChars={8}
                  size="sm"
                  href={`/wallet?address=${owner}`}
                />
              </MetaItem>
            );
          })()}
          <MetaItem label="Type">{vm.type}</MetaItem>
          {vm.schedulingStatus != null &&
            vm.schedulingStatus !== vm.status && (
              <MetaItem label="Scheduler status">
                <Badge
                  fill="outline"
                  variant={VM_STATUS_VARIANT[vm.schedulingStatus]}
                  size="sm"
                >
                  {vm.schedulingStatus}
                </Badge>
              </MetaItem>
            )}
          {vm.paymentType && (
            <MetaItem label="Payment type">
              {vm.paymentType}
            </MetaItem>
          )}
          {vm.allocatedAt && (
            <MetaItem label="Allocated at">
              {formatDateTime(vm.allocatedAt)}
            </MetaItem>
          )}
          {vm.lastObservedAt && (
            <MetaItem label="Last observed">
              {formatDateTime(vm.lastObservedAt)}
            </MetaItem>
          )}
          <MetaItem label="Last updated">
            {relativeTime(vm.updatedAt)}
          </MetaItem>
        </dl>
      </Card>

      {/* Configuration */}
      <Card padding="md">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Configuration
        </h3>
        <dl className="grid gap-x-8 gap-y-1 text-sm sm:grid-cols-3">
          <MetaItem label="vCPUs">
            <span className="tabular-nums">
              {vm.requirements.vcpus ?? "None"}
            </span>
          </MetaItem>
          <MetaItem label="Memory">
            <span className="tabular-nums">
              {vm.requirements.memoryMb != null
                ? `${vm.requirements.memoryMb} MB`
                : "None"}
            </span>
          </MetaItem>
          <MetaItem label="Disk">
            <span className="tabular-nums">
              {vm.requirements.diskMb != null
                ? `${vm.requirements.diskMb} MB`
                : "None"}
            </span>
          </MetaItem>
          {vm.gpuRequirements.length > 0 && (
            <MetaItem label="GPU">
              <span>
                {vm.gpuRequirements
                  .map((g) => `${g.vendor} ${g.model || g.deviceName}`)
                  .join(", ")}
              </span>
            </MetaItem>
          )}
          <MetaItem label="Confidential">
            {vm.requiresConfidential ? (
              <span className="inline-flex items-center gap-1">
                <ShieldCheck size={14} weight="fill" className="text-primary-400" />
                Required
              </span>
            ) : (
              "No"
            )}
          </MetaItem>
        </dl>
      </Card>

      {/* Allocated + Observed (side-by-side when both render) */}
      <div
        className={
          vm.observedNodes.length > 0 ? "grid gap-6 lg:grid-cols-2" : undefined
        }
      >
        <Card padding="md">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Allocated Node
          </h3>
          {vm.allocatedNode ? (
            <div className="flex items-center justify-between gap-2">
              <CopyableText
                text={vm.allocatedNode}
                startChars={8}
                endChars={8}
                size="sm"
                href={`/nodes?view=${vm.allocatedNode}`}
              />
              {allocatedNodeName && (
                <span className="text-sm text-muted-foreground">
                  {allocatedNodeName}
                </span>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Not allocated
            </p>
          )}
        </Card>

        {vm.observedNodes.length > 0 && (
          <Card padding="md">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Observed Nodes ({vm.observedNodes.length})
            </h3>
            <ul className="space-y-1.5">
              {vm.observedNodes.map((nodeHash) => {
                const observedName = nodeNamesByHash.get(nodeHash);
                return (
                  <li
                    key={nodeHash}
                    className="flex items-center justify-between gap-2"
                  >
                    <CopyableText
                      text={nodeHash}
                      startChars={8}
                      endChars={8}
                      size="sm"
                      href={`/nodes?view=${nodeHash}`}
                    />
                    {observedName && (
                      <span className="text-sm text-muted-foreground">
                        {observedName}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </div>

      {/* Migration */}
      {vm.status === "migrating" && (
        <Card padding="md">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Migration
          </h3>
          <dl className="grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
            <MetaItem label="Target">
              {vm.migrationTarget ? (
                <CopyableText
                  text={vm.migrationTarget}
                  startChars={8}
                  endChars={8}
                  size="sm"
                  href={`/nodes?view=${vm.migrationTarget}`}
                />
              ) : (
                <span className="text-xs text-muted-foreground">unknown</span>
              )}
            </MetaItem>
            {vm.migrationStartedAt && (
              <MetaItem label="Started">
                <span className="tabular-nums">
                  {relativeTime(vm.migrationStartedAt)}
                </span>
              </MetaItem>
            )}
          </dl>
        </Card>
      )}

      {/* History */}
      <Card padding="md">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          History ({vm.history.length})
        </h3>
        {vm.history.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No history events recorded.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-edge text-left text-xs text-muted-foreground">
                    <th className="pb-2 pr-4 font-medium">Action</th>
                    <th className="pb-2 pr-4 font-medium">Node</th>
                    <th className="pb-2 pr-4 font-medium">Reason</th>
                    <th className="pb-2 font-medium text-right">
                      Time
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-edge">
                  {historyPageItems.map((row, idx) => (
                    <tr key={`${row.id}-${idx}`}>
                      <td className="py-1.5 pr-4 capitalize">
                        {row.action.replace(/_/g, " ")}
                      </td>
                      <td className="py-1.5 pr-4">
                        <CopyableText
                          text={row.nodeHash}
                          startChars={8}
                          endChars={8}
                          size="sm"
                          href={`/nodes?view=${row.nodeHash}`}
                        />
                      </td>
                      <td className="py-1.5 pr-4 text-muted-foreground">
                        {row.reason ?? "—"}
                      </td>
                      <td className="py-1.5 text-right text-xs text-muted-foreground tabular-nums">
                        {relativeTime(row.timestamp)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePagination
              page={historyPage}
              totalPages={historyTotalPages}
              pageSize={historyPageSize}
              startItem={historyStartItem}
              endItem={historyEndItem}
              totalItems={historyTotalItems}
              onPageChange={setHistoryPage}
              onPageSizeChange={setHistoryPageSize}
            />
          </>
        )}
      </Card>
    </div>
  );
}
