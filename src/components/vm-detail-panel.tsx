"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ShieldCheck } from "@phosphor-icons/react";
import { Card } from "@aleph-front/ds/card";
import { Badge } from "@aleph-front/ds/badge";
import { Skeleton } from "@aleph-front/ds/ui/skeleton";
import { StatusDot } from "@aleph-front/ds/status-dot";
import { useVM } from "@/hooks/use-vms";
import { useVMMessageInfo } from "@/hooks/use-vm-creation-times";
import { CopyableText } from "@aleph-front/ds/copyable-text";
import { useNodes } from "@/hooks/use-nodes";
import { getIssueDescription, isDiscrepancyStatus } from "@/hooks/use-issues";
import { relativeTime } from "@/lib/format";
import { VM_STATUS_VARIANT, vmStatusToDot } from "@/lib/status-map";

type VMDetailPanelProps = {
  hash: string;
  onClose: () => void;
};

export function VMDetailPanel({ hash, onClose }: VMDetailPanelProps) {
  const { data: vm, isLoading } = useVM(hash);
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

  if (isLoading) {
    return (
      <Card padding="md" variant="ghost" className="w-full lg:w-96 space-y-3 rounded-xl border border-foreground/[0.06] bg-foreground/[0.03]">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </Card>
    );
  }

  if (!vm) return null;

  const vmName = vm.name ?? messageInfo?.get(vm.hash)?.name;

  return (
    <Card padding="md" variant="ghost" className="w-full rounded-xl border border-foreground/[0.06] bg-foreground/[0.03] lg:sticky lg:top-0 lg:w-96">
      <div className="mb-4 flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <StatusDot status={vmStatusToDot(vm.status)} />
          {vmName ? (
            <h3 className="truncate text-sm font-bold">{vmName}</h3>
          ) : (
            <CopyableText text={vm.hash} startChars={8} endChars={8} size="sm" />
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close panel"
          className="text-muted-foreground hover:text-foreground"
        >
          <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <dl className="space-y-2 text-sm">
        <div className="flex items-center justify-between">
          <dt className="text-muted-foreground">Full Hash</dt>
          <dd className="min-w-0 truncate font-mono text-xs">
            <CopyableText
              text={vm.hash}
              startChars={10}
              endChars={10}
              size="sm"
              {...(messageInfo?.get(vm.hash)?.explorerUrl ? { href: messageInfo.get(vm.hash)!.explorerUrl } : {})}
            />
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Type</dt>
          <dd>
            <Badge fill="outline" variant="default" size="sm">{vm.type}</Badge>
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Status</dt>
          <dd>
            <Badge fill="outline" variant={VM_STATUS_VARIANT[vm.status]} size="sm">
              {vm.status}
            </Badge>
          </dd>
        </div>
        {vm.schedulingStatus != null && vm.schedulingStatus !== vm.status && (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Scheduler status</dt>
            <dd>
              <Badge
                fill="outline"
                variant={VM_STATUS_VARIANT[vm.schedulingStatus]}
                size="sm"
              >
                {vm.schedulingStatus}
              </Badge>
            </dd>
          </div>
        )}
        {vm.paymentStatus && (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Payment</dt>
            <dd>
              <Badge fill="outline"
                variant={vm.paymentStatus === "validated" ? "success" : "error"}
                size="sm"
              >
                {vm.paymentStatus}
              </Badge>
            </dd>
          </div>
        )}
      </dl>

      {isDiscrepancyStatus(vm.status) && (
        <div className="mt-4 rounded-lg border border-warning-400/20 bg-warning-400/5 p-3">
          <p className="text-xs leading-relaxed text-warning-300">
            {getIssueDescription(vm.status)}
          </p>
        </div>
      )}

      {(() => {
        const owner = vm.owner ?? messageInfo?.get(vm.hash)?.sender ?? null;
        if (!owner) return null;
        return (
          <div className="mt-4 space-y-1.5 border-t border-edge pt-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Owner
            </h4>
            <CopyableText
              text={owner}
              startChars={8}
              endChars={8}
              size="sm"
              href={`/wallet?address=${owner}`}
            />
          </div>
        );
      })()}

      <div className="mt-4 space-y-1.5 border-t border-edge pt-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Allocated Node
        </h4>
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
              <span className="truncate text-xs text-muted-foreground">
                {allocatedNodeName}
              </span>
            )}
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">Not allocated</span>
        )}
      </div>

      {vm.status === "migrating" && (
        <div className="mt-4 space-y-1.5 border-t border-edge pt-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Migration
          </h4>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Target</dt>
              <dd>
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
              </dd>
            </div>
            {vm.migrationStartedAt && (
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Started</dt>
                <dd className="text-xs tabular-nums">
                  {relativeTime(vm.migrationStartedAt)}
                </dd>
              </div>
            )}
          </div>
        </div>
      )}

      {vm.observedNodes.length > 0 && (
        <div className="mt-4 space-y-1.5 border-t border-edge pt-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Observed Nodes ({vm.observedNodes.length})
          </h4>
          <ul className="space-y-1">
            {vm.observedNodes.slice(0, 6).map((nodeHash) => {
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
                    <span className="truncate text-xs text-muted-foreground">
                      {observedName}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {vm.observedNodes.length > 6 && (
            <p className="mt-1.5 text-xs text-muted-foreground">
              +{vm.observedNodes.length - 6} more
            </p>
          )}
        </div>
      )}

      <div className="mt-4 space-y-2 border-t border-edge pt-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Requirements
        </h4>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">vCPUs</dt>
            <dd className="tabular-nums">
              {vm.requirements.vcpus ?? "None"}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Memory</dt>
            <dd className="tabular-nums">
              {vm.requirements.memoryMb != null
                ? `${vm.requirements.memoryMb} MB`
                : "None"}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Disk</dt>
            <dd className="tabular-nums">
              {vm.requirements.diskMb != null
                ? `${vm.requirements.diskMb} MB`
                : "None"}
            </dd>
          </div>
          {vm.gpuRequirements.length > 0 && (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">GPU</dt>
              <dd className="text-xs">
                {vm.gpuRequirements
                  .map((g) => `${g.vendor} ${g.model || g.deviceName}`)
                  .join(", ")}
              </dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Confidential</dt>
            <dd className="flex items-center gap-1">
              {vm.requiresConfidential ? (
                <>
                  <ShieldCheck size={14} weight="fill" className="text-primary-400" />
                  <span className="text-sm">Required</span>
                </>
              ) : (
                <span className="text-sm text-muted-foreground">No</span>
              )}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-4 border-t border-edge pt-3">
        <Link
          href={`/vms?view=${vm.hash}`}
          className="text-sm font-medium text-primary-300 hover:underline"
        >
          View full details →
        </Link>
      </div>
    </Card>
  );
}
