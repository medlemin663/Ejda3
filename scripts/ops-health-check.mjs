#!/usr/bin/env node
// Read-only operational probes for existing TIMINIT endpoints.
// No authentication secrets are required or printed.
import { pathToFileURL } from "node:url";

export const DEFAULT_TARGETS = [
  "/",
  "/auth",
  "/market",
  "/download",
  "/manifest.webmanifest",
  "/sw.js",
  "/icons/icon-512.png",
  "/icons/icon-192.png",
  "/icons/maskable-512.png",
  "/.well-known/assetlinks.json",
  "/sitemap.xml",
  "/robots.txt",
];

const EXPECTED_KINDS = new Map([
  ["/", "html"],
  ["/auth", "html"],
  ["/market", "html"],
  ["/download", "html"],
  ["/manifest.webmanifest", "json"],
  ["/sw.js", "text"],
  ["/icons/icon-512.png", "png"],
  ["/icons/icon-192.png", "png"],
  ["/icons/maskable-512.png", "png"],
  ["/.well-known/assetlinks.json", "json"],
  ["/sitemap.xml", "xml"],
  ["/robots.txt", "text"],
]);

export function normalizeOrigin(value) {
  const url = new URL(value);
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new TypeError("Health-check origin must be an HTTP(S) URL without credentials.");
  }
  if (url.pathname !== "/" || url.search || url.hash) {
    throw new TypeError("Health-check origin must be a bare origin.");
  }
  return url.origin;
}

export function redactUrl(value) {
  try {
    const url = new URL(value);
    url.username = "";
    url.password = "";
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return "[invalid-url]";
  }
}

export function percentile(values, fraction) {
  if (!Array.isArray(values) || values.length === 0) return null;
  if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) {
    throw new RangeError("fraction must be between 0 and 1");
  }
  const sorted = [...values].filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  return sorted[Math.max(0, Math.ceil(fraction * sorted.length) - 1)];
}

export async function mapLimit(items, limit, mapper) {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError("limit must be >= 1");
  const results = new Array(items.length);
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (true) {
        const index = cursor++;
        if (index >= items.length) return;
        results[index] = await mapper(items[index], index);
      }
    }),
  );
  return results;
}

export function isRetryableStatus(status) {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

export function evaluateResponse(response, expected = [200]) {
  const contentType = response.headers?.get?.("content-type") ?? "";
  const securityHeaders = {
    nosniff: Boolean(response.headers?.get?.("x-content-type-options")),
    referrerPolicy: Boolean(response.headers?.get?.("referrer-policy")),
    frameProtection: Boolean(
      response.headers?.get?.("x-frame-options") ||
      response.headers?.get?.("content-security-policy")?.includes("frame-ancestors"),
    ),
  };
  return {
    ok: expected.includes(response.status),
    status: response.status,
    contentType,
    isHtml: contentType.toLowerCase().includes("text/html"),
    cacheControl: response.headers?.get?.("cache-control") ?? null,
    edgeCacheStatus:
      response.headers?.get?.("cf-cache-status") ?? response.headers?.get?.("x-cache") ?? null,
    requestId: response.headers?.get?.("cf-ray") ?? response.headers?.get?.("x-request-id") ?? null,
    serverTiming: response.headers?.get?.("server-timing") ?? null,
    securityHeaders,
    missingSecurityHeaders: Object.entries(securityHeaders)
      .filter(([, present]) => !present)
      .map(([name]) => name),
  };
}

export function validateBody(kind, body) {
  if (!kind) return { ok: true, detail: "status only" };
  if (kind === "png") {
    const bytes = body instanceof Uint8Array ? body : new Uint8Array(body);
    const valid =
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a;
    return { ok: valid, detail: valid ? `PNG ${bytes.length}B` : "invalid PNG signature" };
  }
  const text = new TextDecoder().decode(body);
  if (kind === "json") {
    try {
      JSON.parse(text);
      return { ok: true, detail: "valid JSON" };
    } catch {
      return { ok: false, detail: "invalid JSON" };
    }
  }
  if (kind === "html") {
    const valid = /<!doctype\\s+html|<html[\\s>]/i.test(text);
    return { ok: valid, detail: valid ? "HTML served" : "response is not HTML" };
  }
  if (kind === "xml") {
    const valid = /<\\?xml[\\s>]|<urlset[\\s>]|<sitemapindex[\\s>]/i.test(text);
    return { ok: valid, detail: valid ? "XML served" : "response is not expected XML" };
  }
  const valid = text.trim().length > 0;
  return { ok: valid, detail: valid ? "non-empty text" : "empty response body" };
}

export async function probeTarget(path, options = {}) {
  const {
    origin,
    fetchImpl = fetch,
    timeoutMs = 12_000,
    retries = 2,
    expectedStatuses = [200],
    expectedKind = EXPECTED_KINDS.get(path),
    strictHeaders = false,
    now = () => performance.now(),
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  } = options;
  const normalizedOrigin = normalizeOrigin(origin);
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) {
    throw new TypeError("Probe path must be an absolute same-origin path.");
  }
  const url = new URL(path, normalizedOrigin);
  if (url.origin !== normalizedOrigin) throw new TypeError("Cross-origin probes are not allowed.");

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const started = now();
    try {
      const response = await fetchImpl(url, {
        method: "GET",
        redirect: "follow",
        headers: { accept: "text/html,application/json,application/xml,text/plain,*/*;q=0.8" },
        signal: AbortSignal.timeout(timeoutMs),
      });
      const latencyMs = Math.max(0, now() - started);
      const evaluation = evaluateResponse(response, expectedStatuses);
      if (isRetryableStatus(response.status) && attempt < retries) {
        await sleep(Math.min(250 * 2 ** attempt, 2_000));
        continue;
      }
      let bodyCheck = { ok: true, detail: "status only" };
      if (evaluation.ok && expectedKind) {
        const body = new Uint8Array(await response.arrayBuffer());
        bodyCheck = validateBody(expectedKind, body);
      }
      const pass =
        evaluation.ok &&
        bodyCheck.ok &&
        (!strictHeaders || evaluation.missingSecurityHeaders.length === 0);
      return {
        path,
        url: redactUrl(url),
        pass,
        attempts: attempt + 1,
        latencyMs: Math.round(latencyMs * 100) / 100,
        ...evaluation,
        bodyValid: bodyCheck.ok,
        bodyDetail: bodyCheck.detail,
      };
    } catch (error) {
      lastError = error;
      if (attempt >= retries) break;
      await sleep(Math.min(250 * 2 ** attempt, 2_000));
    }
  }
  return {
    path,
    url: redactUrl(url),
    pass: false,
    attempts: retries + 1,
    latencyMs: null,
    status: 0,
    error: lastError instanceof Error ? lastError.name : "UnknownError",
  };
}

export async function runHealthChecks(options = {}) {
  const origin = normalizeOrigin(
    options.origin ?? process.env.OPS_HEALTH_BASE_URL ?? "https://ejda3.medlemin065.workers.dev",
  );
  const paths = options.paths ?? DEFAULT_TARGETS;
  const results = await mapLimit(paths, options.concurrency ?? 3, (path) =>
    probeTarget(path, { ...options, origin }),
  );
  const latencies = results.map((result) => result.latencyMs).filter(Number.isFinite);
  const failed = results.filter((result) => !result.pass);
  return {
    ok: failed.length === 0,
    origin,
    checkedAt: (options.dateNow ?? (() => new Date()))().toISOString(),
    total: results.length,
    passed: results.length - failed.length,
    failed: failed.length,
    latencyMs: {
      p50: percentile(latencies, 0.5),
      p95: percentile(latencies, 0.95),
      max: latencies.length ? Math.max(...latencies) : null,
    },
    results,
  };
}

async function main() {
  const json = process.argv.includes("--json");
  const strictHeaders = process.argv.includes("--strict-headers");
  const report = await runHealthChecks({ strictHeaders });
  if (json) {
    process.stdout.write(JSON.stringify(report, null, 2) + "\\n");
  } else {
    for (const result of report.results) {
      const state = result.pass ? "PASS" : "FAIL";
      const latency = result.latencyMs === null ? "n/a" : `${result.latencyMs}ms`;
      process.stdout.write(
        `${state} ${result.path}: HTTP ${result.status} ${latency} attempts=${result.attempts}\\n`,
      );
      if (result.bodyDetail && !result.bodyValid) {
        process.stdout.write(`  body: ${result.bodyDetail}\\n`);
      }
      if (result.missingSecurityHeaders?.length) {
        process.stdout.write(`  missing headers: ${result.missingSecurityHeaders.join(", ")}\\n`);
      }
      if (result.error) process.stdout.write(`  error: ${result.error}\\n`);
    }
    process.stdout.write(
      `\\nOperational health: ${report.passed}/${report.total} passed; p95=${report.latencyMs.p95 ?? "n/a"}ms\\n`,
    );
  }
  process.exitCode = report.ok ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error) => {
    process.stderr.write(
      `Health check failed: ${error instanceof Error ? error.message : "unknown error"}\\n`,
    );
    process.exitCode = 1;
  });
}
