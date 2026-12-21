import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, renderHook } from "@testing-library/react";
import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import type { SchedulerEvent, WsClient } from "@/lib/scheduler-ws";
import {
  WebSocketProvider,
  useWebSocketStatus,
  INVALIDATION_BATCH_MS,
  createInvalidationBatch,
  collectEvent,
  flushInvalidations,
} from "@/components/websocket-provider";

// We mock the WS module so tests don't open a real socket. The mock records
// the subscribe callback so a test can drive synthetic scheduler events
// through the provider's real batching path.
let lastCreated: WsClient | null = null;
let eventListener: ((e: SchedulerEvent) => void) | null = null;

vi.mock("@/lib/scheduler-ws", async () => {
  const actual = await vi.importActual<
    typeof import("@/lib/scheduler-ws")
  >("@/lib/scheduler-ws");
  return {
    ...actual,
    getWsUrl: () => "ws://test/api/v1/ws",
    createWsClient: (): WsClient => {
      const client: WsClient = {
        status: "connecting",
        lastEventAt: null,
        eventCount: 0,
        subscribe: (fn) => {
          eventListener = fn;
          return () => {};
        },
        onStatusChange: () => () => {},
        close: vi.fn(),
      };
      lastCreated = client;
      return client;
    },
  };
});

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient();
  return (
    <QueryClientProvider client={qc}>
      <WebSocketProvider>{children}</WebSocketProvider>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  lastCreated = null;
  eventListener = null;
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("WebSocketProvider", () => {
  it("opens a client on mount and exposes initial context", () => {
    const { result } = renderHook(() => useWebSocketStatus(), {
      wrapper,
    });

    expect(lastCreated).not.toBeNull();
    expect(result.current.status).toBe("connecting");
    expect(result.current.eventCount).toBe(0);
    expect(result.current.lastEventAt).toBeNull();
  });

  it("closes the client on unmount", () => {
    const { unmount } = render(
      <QueryClientProvider client={new QueryClient()}>
        <WebSocketProvider>
          <div />
        </WebSocketProvider>
      </QueryClientProvider>,
    );
    const client = lastCreated!;
    unmount();
    expect(client.close).toHaveBeenCalled();
  });

  it("throws if useWebSocketStatus is used outside the provider", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    expect(() => renderHook(() => useWebSocketStatus())).toThrow(
      /WebSocketProvider/,
    );
    consoleError.mockRestore();
  });

  it("batches event invalidations and flushes after the batch window", () => {
    vi.useFakeTimers();
    const qc = new QueryClient();
    const invalidate = vi.spyOn(qc, "invalidateQueries");
    render(
      <QueryClientProvider client={qc}>
        <WebSocketProvider>
          <div />
        </WebSocketProvider>
      </QueryClientProvider>,
    );

    act(() => {
      eventListener!({ type: "VmScheduled", vmHash: "vm-1", nodeHash: "n1" });
      eventListener!({ type: "VmScheduled", vmHash: "vm-2", nodeHash: "n2" });
    });
    expect(invalidate).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(INVALIDATION_BATCH_MS);
    });
    expect(invalidate).toHaveBeenCalledWith(
      { queryKey: ["stats"] },
      { cancelRefetch: false },
    );
    expect(invalidate).toHaveBeenCalledWith(
      { queryKey: ["vms"] },
      { cancelRefetch: false },
    );
    expect(invalidate).toHaveBeenCalledWith(
      { queryKey: ["vm", "vm-1"] },
      { cancelRefetch: false },
    );
    expect(invalidate).toHaveBeenCalledWith(
      { queryKey: ["vm", "vm-2"] },
      { cancelRefetch: false },
    );
  });
});

describe("collectEvent + flushInvalidations", () => {
  function makeQc() {
    const qc = new QueryClient();
    const spy = vi.spyOn(qc, "invalidateQueries");
    return { qc, spy };
  }

  it("VmScheduled invalidates stats, vms, vm-lookup, and the specific vm", () => {
    const { qc, spy } = makeQc();
    const batch = createInvalidationBatch();
    collectEvent(batch, {
      type: "VmScheduled",
      vmHash: "vm-1",
      nodeHash: "node-1",
    });
    flushInvalidations(batch, qc);
    expect(spy).toHaveBeenCalledWith({ queryKey: ["stats"] }, { cancelRefetch: false });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["vms"] }, { cancelRefetch: false });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["vm-lookup"] }, { cancelRefetch: false });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["vm", "vm-1"] }, { cancelRefetch: false });
    expect(spy).toHaveBeenCalledTimes(4);
  });

  it("VmUnscheduled invalidates the same set as VmScheduled", () => {
    const { qc, spy } = makeQc();
    const batch = createInvalidationBatch();
    collectEvent(batch, {
      type: "VmUnscheduled",
      vmHash: "vm-2",
      nodeHash: "node-1",
    });
    flushInvalidations(batch, qc);
    expect(spy).toHaveBeenCalledWith({ queryKey: ["vms"] }, { cancelRefetch: false });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["vm", "vm-2"] }, { cancelRefetch: false });
    expect(spy).toHaveBeenCalledTimes(4);
  });

  it("VmUnschedulable invalidates stats + vms + the vm", () => {
    const { qc, spy } = makeQc();
    const batch = createInvalidationBatch();
    collectEvent(batch, { type: "VmUnschedulable", vmHash: "vm-3" });
    flushInvalidations(batch, qc);
    expect(spy).toHaveBeenCalledWith({ queryKey: ["vms"] }, { cancelRefetch: false });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["vm", "vm-3"] }, { cancelRefetch: false });
  });

  it("VmMigrated also invalidates nodes + both node hashes", () => {
    const { qc, spy } = makeQc();
    const batch = createInvalidationBatch();
    collectEvent(batch, {
      type: "VmMigrated",
      vmHash: "vm-4",
      sourceHash: "node-src",
      targetHash: "node-dst",
    });
    flushInvalidations(batch, qc);
    expect(spy).toHaveBeenCalledWith({ queryKey: ["stats"] }, { cancelRefetch: false });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["vms"] }, { cancelRefetch: false });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["vm", "vm-4"] }, { cancelRefetch: false });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["nodes"] }, { cancelRefetch: false });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["node", "node-src"] }, { cancelRefetch: false });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["node", "node-dst"] }, { cancelRefetch: false });
    expect(spy).toHaveBeenCalledTimes(7);
  });

  it("dedupes repeated hashes across a burst", () => {
    const { qc, spy } = makeQc();
    const batch = createInvalidationBatch();
    collectEvent(batch, { type: "VmScheduled", vmHash: "vm-repeat", nodeHash: "n1" });
    collectEvent(batch, { type: "VmUnscheduled", vmHash: "vm-repeat", nodeHash: "n1" });
    flushInvalidations(batch, qc);
    const vmCalls = spy.mock.calls.filter(
      (c) => (c[0] as { queryKey: unknown[] }).queryKey[0] === "vm",
    );
    expect(vmCalls).toHaveLength(1);
  });

  it("never invalidates wallet or credit-expense keys", () => {
    const { qc, spy } = makeQc();
    const batch = createInvalidationBatch();
    collectEvent(batch, {
      type: "VmMigrated",
      vmHash: "vm-5",
      sourceHash: "a",
      targetHash: "b",
    });
    flushInvalidations(batch, qc);
    for (const call of spy.mock.calls) {
      const head = (call[0] as { queryKey: unknown[] }).queryKey[0];
      expect(head).not.toBe("wallet-vms");
      expect(head).not.toBe("wallet-activity");
      expect(head).not.toBe("credit-expenses");
    }
  });
});
