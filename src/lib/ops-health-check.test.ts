import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_TARGETS,
  evaluateResponse,
  mapLimit,
  normalizeOrigin,
  percentile,
  probeTarget,
  redactUrl,
  runHealthChecks,
} from "../../scripts/ops-health-check.mjs";

function response(status = 200, headers = {}) {
  return { status, headers: new Headers(headers) };
}

describe("operational health probes", () => {
  it("restricts origins to credential-free bare HTTP(S) origins", () => {
    expect(normalizeOrigin("https://example.com/")).toBe("https://example.com");
    expect(() => normalizeOrigin("javascript:alert(1)")).toThrow();
    expect(() => normalizeOrigin("https://user:pass@example.com")).toThrow();
    expect(() => normalizeOrigin("https://example.com/path")).toThrow();
  });

  it("redacts credentials, query strings and fragments from URLs", () => {
    expect(
      redactUrl("https://user:pass@example.com/path?token=secret#fragment"),
    ).toBe("https://example.com/path");
  });

  it("computes p50 and p95 without mutating input", () => {
    const values = [40, 10, 30, 20];
    expect(percentile(values, 0.5)).toBe(20);
    expect(percentile(values, 0.95)).toBe(40);
    expect(values).toEqual([40, 10, 30, 20]);
    expect(percentile([], 0.95)).toBeNull();
  });

  it("rejects invalid percentile and concurrency values", async () => {
    expect(() => percentile([1], 2)).toThrow(RangeError);
    await expect(mapLimit([], 0, async (x) => x)).rejects.toThrow(RangeError);
  });

  it("limits concurrent probes while retaining input order", async () => {
    let active = 0;
    let peak = 0;
    const results = await mapLimit([3, 2, 1], 2, async (value) => {
      active++;
      peak = Math.max(peak, active);
      await Promise.resolve();
      active--;
      return value;
    });
    expect(results).toEqual([3, 2, 1]);
    expect(peak).toBeLessThanOrEqual(2);
  });

  it("checks status and reports missing security headers", () => {
    const result = evaluateResponse(response(200, { "content-type": "text/html" }));
    expect(result.ok).toBe(true);
    expect(result.isHtml).toBe(true);
    expect(result.missingSecurityHeaders).toEqual([
      "nosniff",
      "referrerPolicy",
      "frameProtection",
    ]);
  });

  it("passes when expected response headers are present", () => {
    const result = evaluateResponse(
      response(200, {
        "content-type": "text/html",
        "x-content-type-options": "nosniff",
        "referrer-policy": "strict-origin-when-cross-origin",
        "x-frame-options": "SAMEORIGIN",
      }),
    );
    expect(result.missingSecurityHeaders).toEqual([]);
  });

  it("retries network failures with bounded backoff", async () => {
    const fetchImpl = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("network"))
      .mockResolvedValueOnce(response(200));
    const sleep = vi.fn(async () => undefined);
    let clock = 0;
    const result = await probeTarget("/health", {
      origin: "https://example.com",
      fetchImpl,
      sleep,
      now: () => clock++,
    });
    expect(result.pass).toBe(true);
    expect(result.attempts).toBe(2);
    expect(sleep).toHaveBeenCalledTimes(1);
  });

  it("retries transient server responses but not client errors", async () => {
    const retrying = vi
      .fn()
      .mockResolvedValueOnce(response(503))
      .mockResolvedValueOnce(response(200));
    const sleep = vi.fn(async () => undefined);
    const result = await probeTarget("/health", {
      origin: "https://example.com",
      fetchImpl: retrying,
      sleep,
    });
    expect(result.pass).toBe(true);
    expect(result.attempts).toBe(2);
    expect(sleep).toHaveBeenCalledTimes(1);

    const clientError = vi.fn().mockResolvedValue(response(404));
    const notRetried = await probeTarget("/missing", {
      origin: "https://example.com",
      fetchImpl: clientError,
    });
    expect(notRetried.pass).toBe(false);
    expect(notRetried.attempts).toBe(1);

    const strict = await probeTarget("/health", {
      origin: "https://example.com",
      fetchImpl: vi.fn().mockResolvedValue(response(200)),
      strictHeaders: true,
    });
    expect(strict.pass).toBe(false);
  });

  it("rejects cross-origin and malformed probe paths", async () => {
    await expect(
      probeTarget("//evil.example", { origin: "https://example.com" }),
    ).rejects.toThrow();
    await expect(
      probeTarget("https://evil.example", { origin: "https://example.com" }),
    ).rejects.toThrow();
  });

  it("summarizes target results and latency percentiles", async () => {
    const report = await runHealthChecks({
      origin: "https://example.com",
      paths: DEFAULT_TARGETS,
      fetchImpl: vi.fn().mockResolvedValue(response(200)),
      now: (() => {
        let value = 10;
        return () => value++;
      })(),
      dateNow: () => new Date("2027-01-02T00:00:00.000Z"),
    });
    expect(report.ok).toBe(true);
    expect(report.total).toBe(5);
    expect(report.passed).toBe(5);
    expect(report.latencyMs.p95).toBeGreaterThanOrEqual(0);
  });
});
