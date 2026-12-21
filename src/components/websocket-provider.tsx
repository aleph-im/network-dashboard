"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  createWsClient,
  getWsUrl,
  type ConnectionStatus,
  type SchedulerEvent,
  type WsClient,
} from "@/lib/scheduler-ws";

type Ctx = {
  status: ConnectionStatus;
  lastEventAt: number | null;
  eventCount: number;
};

const WebSocketContext = createContext<Ctx | null>(null);

// Burst events are collected into one batch and flushed on this cadence, so
// a scheduling wave doesn't trigger one full-list refetch per event.
export const INVALIDATION_BATCH_MS = 1_500;

export type InvalidationBatch = {
  stats: boolean;
  vms: boolean;
  nodes: boolean;
  vmHashes: Set<string>;
  nodeHashes: Set<string>;
};

export function createInvalidationBatch(): InvalidationBatch {
  return {
    stats: false,
    vms: false,
    nodes: false,
    vmHashes: new Set(),
    nodeHashes: new Set(),
  };
}

// Event → invalidation fields. Exported for unit tests.
// Wallet (["wallet-vms", …], ["wallet-activity", …]) and credit-expense
// (["credit-expenses", …]) keys are intentionally excluded — they source
// from api2, not the scheduler.
export function collectEvent(
  batch: InvalidationBatch,
  e: SchedulerEvent,
): void {
  batch.stats = true;
  switch (e.type) {
    case "VmScheduled":
    case "VmUnscheduled":
    case "VmUnschedulable":
      batch.vms = true;
      batch.vmHashes.add(e.vmHash);
      break;
    case "VmMigrated":
      batch.vms = true;
      batch.nodes = true;
      batch.vmHashes.add(e.vmHash);
      batch.nodeHashes.add(e.sourceHash);
      batch.nodeHashes.add(e.targetHash);
      break;
  }
}

export function flushInvalidations(
  batch: InvalidationBatch,
  qc: QueryClient,
): void {
  // cancelRefetch: false keeps an in-flight list fetch running instead of
  // cancelling and restarting the whole page fan-out on every flush.
  const options = { cancelRefetch: false };
  if (batch.stats) {
    qc.invalidateQueries({ queryKey: ["stats"] }, options);
  }
  if (batch.vms) {
    qc.invalidateQueries({ queryKey: ["vms"] }, options);
    qc.invalidateQueries({ queryKey: ["vm-lookup"] }, options);
  }
  for (const hash of batch.vmHashes) {
    qc.invalidateQueries({ queryKey: ["vm", hash] }, options);
  }
  if (batch.nodes) {
    qc.invalidateQueries({ queryKey: ["nodes"] }, options);
  }
  for (const hash of batch.nodeHashes) {
    qc.invalidateQueries({ queryKey: ["node", hash] }, options);
  }
}

export function WebSocketProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const clientRef = useRef<WsClient | null>(null);
  const pendingRef = useRef<InvalidationBatch>(createInvalidationBatch());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [eventCount, setEventCount] = useState(0);
  const [lastEventAt, setLastEventAt] = useState<number | null>(null);

  useEffect(() => {
    const client = createWsClient(getWsUrl());
    clientRef.current = client;

    const unsubStatus = client.onStatusChange(setStatus);
    const unsubEvents = client.subscribe((e) => {
      setEventCount((c) => c + 1);
      setLastEventAt(Date.now());
      collectEvent(pendingRef.current, e);
      if (timerRef.current == null) {
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          const batch = pendingRef.current;
          pendingRef.current = createInvalidationBatch();
          flushInvalidations(batch, queryClient);
        }, INVALIDATION_BATCH_MS);
      }
    });

    return () => {
      unsubStatus();
      unsubEvents();
      client.close();
      if (timerRef.current != null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [queryClient]);

  return (
    <WebSocketContext.Provider value={{ status, eventCount, lastEventAt }}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocketStatus(): Ctx {
  const ctx = useContext(WebSocketContext);
  if (!ctx) {
    throw new Error(
      "useWebSocketStatus must be used inside WebSocketProvider",
    );
  }
  return ctx;
}
