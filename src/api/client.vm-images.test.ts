import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getRuntimeManifest,
  getStoreContentUrl,
  getStoreMessage,
  getStoreMessageApiUrl,
  getVmImages,
  VM_IMAGES_AGGREGATE_KEY,
  VM_IMAGES_SENDER,
} from "@/api/client";
import type { StoreMessageInfo } from "@/api/vm-images-types";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("vm-images aggregate API", () => {
  const fetchSpy = vi.fn();

  beforeEach(() => {
    fetchSpy.mockReset();
    vi.stubGlobal("fetch", fetchSpy);
    vi.stubEnv("NEXT_PUBLIC_ALEPH_API_URL", "http://aleph.test");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("fetches the vm-images aggregate from the configured Aleph API", async () => {
    fetchSpy.mockResolvedValue(
      jsonResponse({
        data: {
          "vm-images": {
            rootfs: {
              ubuntu26: {
                hash: "hash-ubuntu",
                display_name: "Ubuntu 26.04 LTS",
                description: "Ubuntu Resolute",
                deprecated: false,
              },
            },
            defaults: { rootfs: "ubuntu26" },
          },
        },
      }),
    );

    const catalog = await getVmImages();
    const url = new URL(String(fetchSpy.mock.calls[0]?.[0]));
    expect(url.origin + url.pathname).toBe(
      `http://aleph.test/api/v0/aggregates/${VM_IMAGES_SENDER}.json`,
    );
    expect(url.searchParams.get("keys")).toBe(VM_IMAGES_AGGREGATE_KEY);
    expect(catalog.entries).toHaveLength(1);
    expect(catalog.entries[0]).toMatchObject({
      id: "rootfs:ubuntu26",
      key: "ubuntu26",
      displayName: "Ubuntu 26.04 LTS",
      isDefault: true,
    });
    expect(catalog.defaults.rootfs).toBe("ubuntu26");
  });

  it("returns an empty catalog when the aggregate payload is missing", async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ data: {} }));
    const catalog = await getVmImages();
    expect(catalog.entries).toEqual([]);
    expect(catalog.defaults.rootfs).toBeNull();
  });

  it("throws a clear error on non-2xx aggregate responses", async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ error: "boom" }, 503));
    await expect(getVmImages()).rejects.toThrow(
      /Aleph API error: 503 for vm-images aggregate/,
    );
  });
});

describe("STORE message resolution", () => {
  const fetchSpy = vi.fn();

  beforeEach(() => {
    fetchSpy.mockReset();
    vi.stubGlobal("fetch", fetchSpy);
    vi.stubEnv("NEXT_PUBLIC_ALEPH_API_URL", "http://aleph.test");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("resolves a STORE message by hash", async () => {
    fetchSpy.mockResolvedValue(
      jsonResponse({
        messages: [
          {
            item_hash: "store-hash",
            type: "STORE",
            time: 1_700_000_000,
            content: {
              item_hash: "raw-sha256",
              item_type: "storage",
              address: "0xPublisher",
              time: 1_700_000_001,
              mime_type: "application/octet-stream",
            },
          },
        ],
      }),
    );

    const info = await getStoreMessage("store-hash");
    expect(String(fetchSpy.mock.calls[0]?.[0])).toBe(
      "http://aleph.test/api/v0/messages.json?hashes=store-hash",
    );
    expect(info).toEqual({
      messageHash: "store-hash",
      itemHash: "raw-sha256",
      itemType: "storage",
      address: "0xPublisher",
      timeSec: 1_700_000_001,
      mimeType: "application/octet-stream",
    });
  });

  it("rejects missing or non-STORE messages", async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ messages: [] }));
    await expect(getStoreMessage("missing")).rejects.toThrow(
      /STORE message missing not found/,
    );

    fetchSpy.mockResolvedValue(
      jsonResponse({
        messages: [{ item_hash: "post", type: "POST", content: {} }],
      }),
    );
    await expect(getStoreMessage("post")).rejects.toThrow(
      /is not a STORE message/,
    );
  });

  it("builds content URLs for storage and IPFS items", () => {
    const storage: StoreMessageInfo = {
      messageHash: "m",
      itemHash: "raw-sha256",
      itemType: "storage",
      address: null,
      timeSec: null,
      mimeType: null,
    };
    expect(getStoreContentUrl(storage)).toBe(
      "http://aleph.test/api/v0/storage/raw/raw-sha256",
    );
    expect(
      getStoreContentUrl({ ...storage, itemType: "ipfs", itemHash: "QmCid" }),
    ).toBe("https://ipfs.aleph.im/ipfs/QmCid");
    expect(getStoreContentUrl({ ...storage, itemType: "unknown" })).toBeNull();
    expect(getStoreMessageApiUrl("abc")).toBe(
      "http://aleph.test/api/v0/messages.json?hashes=abc",
    );
  });

  it("parses a runtime manifest JSON and rejects non-object payloads", async () => {
    const message: StoreMessageInfo = {
      messageHash: "m",
      itemHash: "manifest-sha",
      itemType: "storage",
      address: null,
      timeSec: null,
      mimeType: null,
    };
    fetchSpy.mockResolvedValue(
      jsonResponse({ format: "aleph-vprogram-runtime", version: "2.2.1" }),
    );
    const manifest = await getRuntimeManifest(message);
    expect(manifest).toMatchObject({
      format: "aleph-vprogram-runtime",
      version: "2.2.1",
    });
    expect(String(fetchSpy.mock.calls[0]?.[0])).toBe(
      "http://aleph.test/api/v0/storage/raw/manifest-sha",
    );

    fetchSpy.mockResolvedValue(jsonResponse(["not", "an", "object"]));
    await expect(getRuntimeManifest(message)).rejects.toThrow(
      /not a JSON object/,
    );

    fetchSpy.mockResolvedValue(jsonResponse({}, 500));
    await expect(getRuntimeManifest(message)).rejects.toThrow(
      /Aleph content API error: 500/,
    );
  });
});
