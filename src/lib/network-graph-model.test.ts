import { describe, expect, it } from "vitest";
import type { CCNInfo, CRNInfo, NodeState } from "@/api/credit-types";
import type { VM } from "@/api/types";
import { buildGraph, type GraphLayer } from "./network-graph-model";

function makeState(overrides?: {
  ccns?: CCNInfo[];
  crns?: CRNInfo[];
}): NodeState {
  const ccns = new Map<string, CCNInfo>();
  const crns = new Map<string, CRNInfo>();
  for (const c of overrides?.ccns ?? []) ccns.set(c.hash, c);
  for (const r of overrides?.crns ?? []) crns.set(r.hash, r);
  return { ccns, crns };
}

function ccn(hash: string, partial?: Partial<CCNInfo>): CCNInfo {
  return {
    hash,
    name: `ccn-${hash}`,
    owner: "0xowner",
    reward: "0xreward",
    score: 0.9,
    status: "active",
    stakers: {},
    totalStaked: 0,
    inactiveSince: null,
    resourceNodes: [],
    ...partial,
  };
}

function crn(hash: string, partial?: Partial<CRNInfo>): CRNInfo {
  return {
    hash,
    name: `crn-${hash}`,
    owner: "0xowner",
    reward: "0xreward",
    score: 0.9,
    status: "active",
    inactiveSince: null,
    parent: null,
    ...partial,
  };
}

describe("buildGraph", () => {
  it("emits CCN + CRN nodes with structural edges by default", () => {
    const state = makeState({
      ccns: [ccn("c1", { resourceNodes: ["r1", "r2"] })],
      crns: [crn("r1", { parent: "c1" }), crn("r2", { parent: "c1" })],
    });

    const layers: Set<GraphLayer> = new Set(["structural"]);
    const graph = buildGraph(state, layers);

    expect(graph.nodes).toHaveLength(3);
    expect(graph.nodes.map((n) => n.id).sort()).toEqual(["c1", "r1", "r2"]);
    expect(graph.edges).toHaveLength(2);
    expect(graph.edges.every((e) => e.type === "structural")).toBe(true);
  });
});

describe("buildGraph — understaked / pending CCNs", () => {
  it("marks CCNs below the activation threshold as understaked when they have CRNs", () => {
    const state = makeState({
      ccns: [
        ccn("low", {
          status: "active",
          owner: "0xowner",
          totalStaked: 428_000, // total below 500k
          resourceNodes: ["r1"],
        }),
      ],
      crns: [crn("r1", { parent: "low" })],
    });
    const balances = new Map([["0xowner", 250_000]]); // owner balance met
    const graph = buildGraph(state, new Set(["structural"]), balances);
    const node = graph.nodes.find((n) => n.id === "low")!;
    expect(node.understaked).toBe(true);
    expect(node.pending).toBe(false);
  });

  it("marks CCNs below the activation threshold as pending when they have no CRNs", () => {
    const state = makeState({
      ccns: [ccn("solo", { owner: "0xowner", totalStaked: 0 })],
    });
    const balances = new Map([["0xowner", 250_000]]);
    const graph = buildGraph(state, new Set(["structural"]), balances);
    const node = graph.nodes.find((n) => n.id === "solo")!;
    expect(node.pending).toBe(true);
    expect(node.understaked).toBe(false);
  });

  it("does not mark CCNs that meet both the owner and activation thresholds", () => {
    const state = makeState({
      ccns: [
        ccn("ok", {
          owner: "0xowner",
          totalStaked: 500_000,
          resourceNodes: ["r1"],
        }),
        ccn("high", {
          owner: "0xowner",
          totalStaked: 1_500_000,
          resourceNodes: ["r2"],
        }),
      ],
      crns: [
        crn("r1", { parent: "ok" }),
        crn("r2", { parent: "high" }),
      ],
    });
    const balances = new Map([["0xowner", 200_000]]);
    const graph = buildGraph(state, new Set(["structural"]), balances);
    for (const id of ["ok", "high"]) {
      const node = graph.nodes.find((n) => n.id === id)!;
      expect(node.understaked).toBe(false);
      expect(node.pending).toBe(false);
    }
  });

  it("marks CCNs where the owner balance is below 200k, even when total is above 500k", () => {
    const state = makeState({
      ccns: [
        ccn("ownerlow", {
          status: "active",
          owner: "0xowner",
          totalStaked: 700_000, // total met
          resourceNodes: ["r1"],
        }),
      ],
      crns: [crn("r1", { parent: "ownerlow" })],
    });
    const balances = new Map([["0xowner", 100_000]]); // owner balance below 200k
    const graph = buildGraph(state, new Set(["structural"]), balances);
    const node = graph.nodes.find((n) => n.id === "ownerlow")!;
    expect(node.understaked).toBe(true);
  });

  it("matches owner address case-insensitively when looking up balance", () => {
    const state = makeState({
      ccns: [
        ccn("c1", {
          owner: "0xAbC123",
          totalStaked: 700_000,
          resourceNodes: ["r1"],
        }),
      ],
      crns: [crn("r1", { parent: "c1" })],
    });
    const balances = new Map([["0xabc123", 250_000]]); // lowercased key
    const graph = buildGraph(state, new Set(["structural"]), balances);
    const node = graph.nodes.find((n) => n.id === "c1")!;
    expect(node.understaked).toBe(false);
    expect(node.pending).toBe(false);
  });

  it("does not enforce the owner gate when balance map is missing the owner", () => {
    const state = makeState({
      ccns: [
        ccn("unknown-balance", {
          owner: "0xowner",
          totalStaked: 700_000,
          resourceNodes: ["r1"],
        }),
      ],
      crns: [crn("r1", { parent: "unknown-balance" })],
    });
    // Owner balance hasn't been fetched yet — don't dim the node
    // (avoids flashing the whole network as locked during initial load).
    const graph = buildGraph(state, new Set(["structural"]), new Map());
    const node = graph.nodes.find((n) => n.id === "unknown-balance")!;
    expect(node.understaked).toBe(false);
    expect(node.pending).toBe(false);
  });

  it("ignores the threshold for inactive CCNs (inactive takes precedence)", () => {
    const state = makeState({
      ccns: [
        ccn("dead", {
          totalStaked: 0,
          inactiveSince: 1_700_000_000,
          resourceNodes: ["r1"],
        }),
      ],
      crns: [crn("r1", { parent: "dead" })],
    });
    const graph = buildGraph(state, new Set(["structural"]));
    const node = graph.nodes.find((n) => n.id === "dead")!;
    expect(node.inactive).toBe(true);
    expect(node.understaked).toBe(false);
    expect(node.pending).toBe(false);
  });
});

describe("buildGraph — flagged CRNs", () => {
  it("flags a linked CRN with score below 0.8", () => {
    const state = makeState({
      ccns: [ccn("c1", { totalStaked: 1_000_000, resourceNodes: ["r1"] })],
      crns: [crn("r1", { parent: "c1", status: "linked", score: 0.65 })],
    });
    const balances = new Map([["0xowner", 250_000]]);
    const graph = buildGraph(state, new Set(["structural"]), balances);
    const node = graph.nodes.find((n) => n.id === "r1")!;
    expect(node.flagged).toBe(true);
  });

  it("flags a linked CRN that the scheduler reports as unreachable, even if score is high", () => {
    const state = makeState({
      ccns: [ccn("c1", { totalStaked: 1_000_000, resourceNodes: ["r1"] })],
      crns: [crn("r1", { parent: "c1", status: "linked", score: 0.95 })],
    });
    const balances = new Map([["0xowner", 250_000]]);
    const statuses = new Map([["r1", "unreachable"]]);
    const graph = buildGraph(
      state, new Set(["structural"]), balances, statuses,
    );
    const node = graph.nodes.find((n) => n.id === "r1")!;
    expect(node.flagged).toBe(true);
  });

  it("does not flag a healthy linked CRN", () => {
    const state = makeState({
      ccns: [ccn("c1", { totalStaked: 1_000_000, resourceNodes: ["r1"] })],
      crns: [crn("r1", { parent: "c1", status: "linked", score: 0.95 })],
    });
    const balances = new Map([["0xowner", 250_000]]);
    const statuses = new Map([["r1", "healthy"]]);
    const graph = buildGraph(
      state, new Set(["structural"]), balances, statuses,
    );
    const node = graph.nodes.find((n) => n.id === "r1")!;
    expect(node.flagged).toBe(false);
  });

  it("does not flag an inactive CRN even with low score (inactive precedence)", () => {
    const state = makeState({
      ccns: [ccn("c1", { totalStaked: 1_000_000, resourceNodes: ["r1"] })],
      crns: [
        crn("r1", {
          parent: "c1",
          status: "linked",
          score: 0.3,
          inactiveSince: 1_700_000_000,
        }),
      ],
    });
    const balances = new Map([["0xowner", 250_000]]);
    const graph = buildGraph(state, new Set(["structural"]), balances);
    const node = graph.nodes.find((n) => n.id === "r1")!;
    expect(node.flagged).toBe(false);
  });

  it("does not flag a pending CRN (waiting + no parent) even with low score", () => {
    const state = makeState({
      ccns: [],
      crns: [crn("r-pending", { parent: null, status: "waiting", score: 0.3 })],
    });
    const graph = buildGraph(state, new Set(["structural"]), new Map());
    const node = graph.nodes.find((n) => n.id === "r-pending")!;
    expect(node.pending).toBe(true);
    expect(node.flagged).toBe(false);
  });

  it("does not enforce the unreachable gate when scheduler status is missing", () => {
    const state = makeState({
      ccns: [ccn("c1", { totalStaked: 1_000_000, resourceNodes: ["r1"] })],
      crns: [crn("r1", { parent: "c1", status: "linked", score: 0.95 })],
    });
    const balances = new Map([["0xowner", 250_000]]);
    // crnStatuses omitted entirely — should not flag
    const graph = buildGraph(state, new Set(["structural"]), balances);
    const node = graph.nodes.find((n) => n.id === "r1")!;
    expect(node.flagged).toBe(false);
  });

  it("flags when both signals fire — still a single boolean, not stackable", () => {
    const state = makeState({
      ccns: [ccn("c1", { totalStaked: 1_000_000, resourceNodes: ["r1"] })],
      crns: [crn("r1", { parent: "c1", status: "linked", score: 0.4 })],
    });
    const balances = new Map([["0xowner", 250_000]]);
    const statuses = new Map([["r1", "unreachable"]]);
    const graph = buildGraph(
      state, new Set(["structural"]), balances, statuses,
    );
    const node = graph.nodes.find((n) => n.id === "r1")!;
    expect(node.flagged).toBe(true);
  });
});

describe("buildGraph layers", () => {
  it("draws owner edges between nodes sharing an owner address", () => {
    const state = makeState({
      ccns: [ccn("c1", { owner: "0xA" })],
      crns: [
        crn("r1", { owner: "0xA" }),
        crn("r2", { owner: "0xA" }),
        crn("r3", { owner: "0xB" }),
      ],
    });

    const graph = buildGraph(state, new Set(["owner"]));
    const ownerEdges = graph.edges.filter((e) => e.type === "owner");

    expect(ownerEdges).toHaveLength(3);
    expect(ownerEdges.every((e) =>
      ["c1", "r1", "r2"].includes(e.source) &&
      ["c1", "r1", "r2"].includes(e.target),
    )).toBe(true);
  });

  it("emits staker dot nodes + edges only when staker layer is on", () => {
    const state = makeState({
      ccns: [ccn("c1", { stakers: { "0xS1": 100, "0xS2": 200 } })],
    });

    const without = buildGraph(state, new Set(["structural"]));
    expect(without.nodes.find((n) => n.kind === "staker")).toBeUndefined();

    const withLayer = buildGraph(state, new Set(["structural", "staker"]));
    const stakerNodes = withLayer.nodes.filter((n) => n.kind === "staker");
    const stakerEdges = withLayer.edges.filter((e) => e.type === "staker");
    expect(stakerNodes.map((n) => n.id).sort()).toEqual(["0xS1", "0xS2"]);
    expect(stakerEdges).toHaveLength(2);
  });

  it("emits reward-address cluster edges when reward layer is on", () => {
    const state = makeState({
      ccns: [ccn("c1", { reward: "0xR" })],
      crns: [
        crn("r1", { reward: "0xR" }),
        crn("r2", { reward: "0xR" }),
      ],
    });

    const graph = buildGraph(state, new Set(["reward"]));
    const rewardEdges = graph.edges.filter((e) => e.type === "reward");
    expect(rewardEdges).toHaveLength(3);
  });

  it("returns no edges when no layers are active", () => {
    const state = makeState({
      ccns: [ccn("c1", { resourceNodes: ["r1"] })],
      crns: [crn("r1", { parent: "c1" })],
    });
    expect(buildGraph(state, new Set()).edges).toHaveLength(0);
  });
});

describe("buildGraph — geo layer", () => {
  const FR_CENTROID = { lat: 46, lng: 2, name: "France" };
  const US_CENTROID = { lat: 38, lng: -97, name: "United States" };

  it("does not add country nodes or geo edges when geo layer is off", () => {
    const state = makeState({
      ccns: [ccn("c1")],
      crns: [crn("r1", { parent: "c1" })],
    });
    const graph = buildGraph(state, new Set(["structural"]), undefined, undefined, undefined, {
      locations: { c1: { country: "FR" }, r1: { country: "FR" } },
      centroids: { FR: FR_CENTROID },
    });
    expect(graph.nodes.find((n) => n.kind === "country")).toBeUndefined();
    expect(graph.edges.find((e) => e.type === "geo")).toBeUndefined();
  });

  it("adds one country node per represented country when geo is on", () => {
    const state = makeState({
      ccns: [ccn("c1")],
      crns: [
        crn("r1", { parent: "c1" }),
        crn("r2", { parent: "c1" }),
      ],
    });
    const graph = buildGraph(state, new Set(["geo"]), undefined, undefined, undefined, {
      locations: {
        c1: { country: "FR" },
        r1: { country: "FR" },
        r2: { country: "US" },
      },
      centroids: { FR: FR_CENTROID, US: US_CENTROID },
    });
    const countries = graph.nodes.filter((n) => n.kind === "country");
    expect(countries.map((c) => c.id).sort()).toEqual([
      "country:FR",
      "country:US",
    ]);
    const fr = countries.find((c) => c.id === "country:FR")!;
    expect(fr.label).toBe("France");
    expect(fr.geo).toEqual({ lat: 46, lng: 2 });
  });

  it("emits one geo edge per located CCN/CRN", () => {
    const state = makeState({
      ccns: [ccn("c1")],
      crns: [crn("r1", { parent: "c1" })],
    });
    const graph = buildGraph(state, new Set(["geo"]), undefined, undefined, undefined, {
      locations: { c1: { country: "FR" }, r1: { country: "FR" } },
      centroids: { FR: FR_CENTROID },
    });
    const geoEdges = graph.edges.filter((e) => e.type === "geo");
    expect(geoEdges).toHaveLength(2);
    expect(geoEdges.every((e) => e.target === "country:FR")).toBe(true);
  });

  it("does not emit a geo edge for nodes with no resolved country", () => {
    const state = makeState({
      ccns: [ccn("c1")],
      crns: [crn("r_no_loc", { parent: "c1" })],
    });
    const graph = buildGraph(state, new Set(["geo"]), undefined, undefined, undefined, {
      locations: { c1: { country: "FR" } },
      centroids: { FR: FR_CENTROID },
    });
    const geoEdges = graph.edges.filter((e) => e.type === "geo");
    expect(geoEdges.map((e) => e.source)).toEqual(["c1"]);
  });

  it("skips a country whose centroid is missing", () => {
    const state = makeState({
      ccns: [ccn("c1")],
    });
    const graph = buildGraph(state, new Set(["geo"]), undefined, undefined, undefined, {
      locations: { c1: { country: "ZZ" } },
      centroids: {},
    });
    expect(graph.nodes.find((n) => n.kind === "country")).toBeUndefined();
    expect(graph.edges.find((e) => e.type === "geo")).toBeUndefined();
  });

  it("sets node.country on located CCN/CRN", () => {
    const state = makeState({
      ccns: [ccn("c1")],
    });
    const graph = buildGraph(state, new Set(["geo"]), undefined, undefined, undefined, {
      locations: { c1: { country: "FR" } },
      centroids: { FR: FR_CENTROID },
    });
    const c = graph.nodes.find((n) => n.id === "c1")!;
    expect(c.country).toBe("FR");
  });
});

function makeMigratingVm(
  allocatedNode: string,
  migrationTarget: string,
  hash = `mig-${allocatedNode}-${migrationTarget}`,
): VM {
  return {
    hash,
    name: null,
    type: "instance",
    allocatedNode,
    observedNodes: [],
    status: "migrating",
    requirements: { vcpus: null, memoryMb: null, diskMb: null },
    paymentStatus: null,
    updatedAt: "2026-05-12T00:00:00Z",
    allocatedAt: null,
    lastObservedAt: null,
    paymentType: null,
    gpuRequirements: [],
    requiresConfidential: false,
    schedulingStatus: null,
    migrationTarget,
    migrationStartedAt: null,
    owner: null,
  };
}

describe("buildGraph — migration edges", () => {
  it("emits a migration edge between two CRN nodes that exist in the model", () => {
    const state = makeState({
      ccns: [ccn("c1", { resourceNodes: ["r1", "r2"] })],
      crns: [crn("r1", { parent: "c1" }), crn("r2", { parent: "c1" })],
    });
    const migrations = [makeMigratingVm("r1", "r2")];
    const graph = buildGraph(
      state,
      new Set(["structural"]),
      undefined,
      undefined,
      migrations,
    );
    const migrationEdges = graph.edges.filter((e) => e.type === "migration");
    expect(migrationEdges).toHaveLength(1);
    expect(migrationEdges[0]).toMatchObject({
      source: "r1",
      target: "r2",
      type: "migration",
    });
  });

  it("skips migration edges when an endpoint is missing from the model", () => {
    const state = makeState({
      ccns: [ccn("c1", { resourceNodes: ["r1"] })],
      crns: [crn("r1", { parent: "c1" })],
    });
    const migrations = [makeMigratingVm("r1", "r-ghost")];
    const graph = buildGraph(
      state,
      new Set(["structural"]),
      undefined,
      undefined,
      migrations,
    );
    expect(graph.edges.filter((e) => e.type === "migration")).toHaveLength(0);
  });

  it("emits migration edges even when the structural layer is off (always-on)", () => {
    const state = makeState({
      ccns: [ccn("c1", { resourceNodes: ["r1", "r2"] })],
      crns: [crn("r1", { parent: "c1" }), crn("r2", { parent: "c1" })],
    });
    const migrations = [makeMigratingVm("r1", "r2")];
    const graph = buildGraph(
      state,
      new Set<GraphLayer>(),
      undefined,
      undefined,
      migrations,
    );
    expect(graph.edges.filter((e) => e.type === "migration")).toHaveLength(1);
  });
});
