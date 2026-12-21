import { describe, expect, it } from "vitest";
import { normalizePath, pathsMatch } from "@/lib/navigation-pending";

describe("normalizePath", () => {
  it("strips a trailing slash while preserving root", () => {
    expect(normalizePath("/nodes/")).toBe("/nodes");
    expect(normalizePath("/nodes")).toBe("/nodes");
    expect(normalizePath("/")).toBe("/");
    expect(normalizePath("")).toBe("/");
  });
});

describe("pathsMatch", () => {
  it("matches the same route with or without trailing slash", () => {
    expect(pathsMatch("/nodes/", "/nodes")).toBe(true);
    expect(pathsMatch("/", "/")).toBe(true);
  });

  it("matches nested child routes but not sibling prefixes", () => {
    expect(pathsMatch("/nodes/abc", "/nodes")).toBe(true);
    expect(pathsMatch("/nodes-extra", "/nodes")).toBe(false);
    expect(pathsMatch("/vms", "/")).toBe(false);
  });
});
