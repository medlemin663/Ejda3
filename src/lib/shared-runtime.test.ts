import { describe, expect, it, vi } from "vitest";
import {
  clampPageSize,
  createSingleFlight,
  dedupeBy,
  formatBytes,
  formatRelativeTime,
  getNetworkState,
  mapWithConcurrency,
  maskContact,
  mergePageItems,
  namespacedStorageKey,
  normalizePage,
  normalizePhoneDigits,
  normalizeSearchText,
  safeExternalUrl,
  safeJsonParse,
  safeStorageGet,
  safeStorageRemove,
  safeStorageSet,
  sanitizeFilename,
  sharedRetryDelay,
  shouldRetrySharedQuery,
  subscribeToNetwork,
  withRetry,
  withTimeout,
} from "./shared-runtime";

describe("shared runtime utilities", () => {
  it("retries transient failures only and uses bounded backoff", () => {
    expect(shouldRetrySharedQuery(0, new Error("Failed to fetch"))).toBe(true);
    expect(shouldRetrySharedQuery(0, new Error("Invalid input"))).toBe(false);
    expect(shouldRetrySharedQuery(2, new Error("Failed to fetch"))).toBe(false);
    expect([0, 1, 2, 10].map(sharedRetryDelay)).toEqual([1000, 2000, 4000, 8000]);
  });

  it("times out a pending operation and clears its timer", async () => {
    await expect(withTimeout(new Promise(() => undefined), 1, "timeout")).rejects.toThrow(
      "timeout",
    );
    await expect(withTimeout(Promise.resolve(7), 100)).resolves.toBe(7);
  });

  it("retries with a bounded attempt count", async () => {
    const operation = vi.fn().mockRejectedValueOnce(new Error("temporary")).mockResolvedValue("ok");
    await expect(withRetry(operation, { attempts: 2, delayMs: () => 0 })).resolves.toBe("ok");
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it("deduplicates concurrent identical requests and releases settled entries", async () => {
    const operation = vi.fn(async (id: string) => id);
    const single = createSingleFlight(operation);
    const [a, b] = await Promise.all([single("x"), single("x")]);
    expect(a).toBe("x");
    expect(b).toBe("x");
    expect(operation).toHaveBeenCalledTimes(1);
    await single("x");
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it("limits concurrency while preserving result order", async () => {
    let active = 0;
    let peak = 0;
    const result = await mapWithConcurrency([3, 1, 2], 2, async (value) => {
      active++;
      peak = Math.max(peak, active);
      await Promise.resolve();
      active--;
      return value * 2;
    });
    expect(result).toEqual([6, 2, 4]);
    expect(peak).toBeLessThanOrEqual(2);
  });

  it("parses malformed JSON using a safe fallback", () => {
    expect(safeJsonParse("{", { ok: false })).toEqual({ ok: false });
    expect(safeJsonParse('{"ok":true}', { ok: false })).toEqual({ ok: true });
  });

  it("creates versioned storage namespaces and tolerates storage failures", () => {
    const storage = {
      getItem: vi.fn(() => "v"),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    } as unknown as Storage;
    const key = namespacedStorageKey("account", "draft", 2);
    expect(key).toBe("timinit:account:v2:draft");
    expect(safeStorageGet(storage, key)).toBe("v");
    expect(safeStorageSet(storage, key, "x")).toBe(true);
    expect(safeStorageRemove(storage, key)).toBe(true);
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
    } as unknown as Storage;
    expect(safeStorageGet(broken, key)).toBeNull();
  });

  it("normalizes search input and clamps pagination values", () => {
    expect(normalizeSearchText("  ＴＩＭＩＮＩＴ  \n  السوق ")).toBe("TIMINIT السوق");
    expect(clampPageSize(500)).toBe(100);
    expect(clampPageSize(-1)).toBe(1);
    expect(normalizePage(-5)).toBe(1);
    expect(normalizePage(2.8)).toBe(2);
  });

  it("deduplicates and merges paginated records by stable identity", () => {
    const first = [
      { id: 1, value: "old" },
      { id: 2, value: "two" },
    ];
    const next = [
      { id: 1, value: "fresh" },
      { id: 3, value: "three" },
    ];
    expect(dedupeBy([...first, ...next], (item) => item.id)).toHaveLength(3);
    expect(mergePageItems(first, next, (item) => item.id)).toEqual([
      { id: 1, value: "fresh" },
      { id: 2, value: "two" },
      { id: 3, value: "three" },
    ]);
  });

  it("rejects unsafe external protocols and optionally restricts hosts", () => {
    expect(safeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(safeExternalUrl("https://user:pass@example.com")).toBeNull();
    expect(safeExternalUrl("https://example.com", ["example.com"])).toContain("https://");
    expect(safeExternalUrl("https://evil.com", ["example.com"])).toBeNull();
  });

  it("sanitizes file names without path separators or traversal", () => {
    const name = sanitizeFilename("../private\\report?.pdf");
    expect(name).not.toContain("..");
    expect(name).not.toContain("/");
    expect(name).not.toContain("\\");
  });

  it("formats byte sizes and relative time safely", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1024)).toContain("KB");
    expect(formatBytes(-1)).toBe("—");
    expect(formatRelativeTime("invalid")).toBe("—");
    expect(formatRelativeTime(new Date(1_000), 61_000, "en")).toBe("1 minute ago");
  });

  it("reports network state without requiring browser globals", () => {
    expect(["online", "offline", "unknown"]).toContain(getNetworkState());
    const add = vi.fn();
    const remove = vi.fn();
    const cleanup = subscribeToNetwork(() => undefined, {
      addEventListener: add,
      removeEventListener: remove,
    });
    expect(add).toHaveBeenCalledTimes(2);
    cleanup();
    expect(remove).toHaveBeenCalledTimes(2);
  });

  it("normalizes phone digits and masks contact details", () => {
    expect(normalizePhoneDigits("+222 45-12-34-56")).toBe("22245123456");
    expect(maskContact("45123456")).toBe("45••••56");
    expect(maskContact("")).toBe("");
  });
});
