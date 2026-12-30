// TIMINIT production smoke checks (expanded).
// Verifies live endpoints on the EXISTING hosts only. Never creates anything.
// Usage: node scripts/smoke-check.mjs [--base <origin>] [--version-id <uuid> --worker <name>] [--json]
//   --base  check one origin instead of the default matrix (used by the
//           safe-release gate to verify a candidate before promoting it).
// Exit code 0 = every required check passed. 1 = at least one failure.

import { makeVersionOverride, matchesVersionHeader } from "./safe-release-utils.mjs";

const args = process.argv.slice(2);
const jsonMode = args.includes("--json");
const baseIndex = args.indexOf("--base");
const singleBase = baseIndex >= 0 ? args[baseIndex + 1] : undefined;
const versionIndex = args.indexOf("--version-id");
const versionId = versionIndex >= 0 ? args[versionIndex + 1] : undefined;
const workerIndex = args.indexOf("--worker");
const workerName =
  (workerIndex >= 0 ? args[workerIndex + 1] : undefined) ??
  process.env.SMOKE_WORKER_NAME ??
  "ejda3";

if (versionIndex >= 0 && !versionId) {
  throw new Error("--version-id requires a UUID value.");
}
if (versionId && !singleBase) {
  throw new Error("--version-id requires --base so the override cannot leak to unrelated hosts.");
}
const versionOverride = versionId ? makeVersionOverride(workerName, versionId) : undefined;

const TIMEOUT_MS = 15_000;

function pathsForOrigin(origin) {
  return [
    { name: "home", path: "/", expected: [200], kind: "html", verifyVersion: true },
    { name: "download page", path: "/download", expected: [200], kind: "html" },
    { name: "manifest", path: "/manifest.webmanifest", expected: [200], kind: "json" },
    { name: "service worker", path: "/sw.js", expected: [200], kind: "text" },
    { name: "icon 512", path: "/icons/icon-512.png", expected: [200], kind: "binary" },
    { name: "icon 192", path: "/icons/icon-192.png", expected: [200], kind: "binary" },
    { name: "maskable 512", path: "/icons/maskable-512.png", expected: [200], kind: "binary" },
    { name: "assetlinks", path: "/.well-known/assetlinks.json", expected: [200], kind: "json" },
    { name: "sitemap", path: "/sitemap.xml", expected: [200], kind: "text" },
    { name: "robots", path: "/robots.txt", expected: [200], kind: "text" },
  ];
}

const ORIGINS = singleBase
  ? [{ name: "candidate", origin: singleBase.replace(/\/$/, "") }]
  : [
      {
        name: "Cloudflare Worker (current free production path)",
        origin: process.env.SMOKE_WORKER_URL ?? "https://ejda3.medlemin065.workers.dev",
      },
      {
        name: "Primary domain timinitt.ink (Netlify)",
        origin: process.env.SMOKE_PRIMARY_URL ?? "https://timinitt.ink",
      },
      {
        name: "Vercel",
        origin: process.env.SMOKE_VERCEL_URL ?? "https://ejda3.vercel.app",
      },
      {
        name: "Netlify alias",
        origin: process.env.SMOKE_NETLIFY_URL ?? "https://ejda30.netlify.app",
      },
    ];

const SUPABASE_CHECKS = singleBase
  ? []
  : [
      {
        name: "Supabase Auth health",
        url:
          process.env.SMOKE_SUPABASE_AUTH_URL ??
          "https://jlnkknirtzpegoeoefva.supabase.co/auth/v1/health",
        expected: process.env.SMOKE_SUPABASE_PUBLISHABLE_KEY ? [200] : [200, 401],
        headers: process.env.SMOKE_SUPABASE_PUBLISHABLE_KEY
          ? { apikey: process.env.SMOKE_SUPABASE_PUBLISHABLE_KEY }
          : undefined,
      },
    ];

const results = [];

async function checkUrl(label, url, expected, kind, extraHeaders = {}, verifyVersion = false) {
  try {
    const headers = { accept: "*/*", ...extraHeaders };
    if (versionOverride) {
      headers["Cloudflare-Workers-Version-Overrides"] = versionOverride;
    }
    const response = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    let detail = "";
    if (kind === "json") {
      const text = await response.text();
      try {
        JSON.parse(text);
        detail = "valid JSON";
      } catch {
        detail = "INVALID JSON";
      }
    } else if (kind === "html") {
      const text = await response.text();
      detail = text.includes("<html") || text.includes("<!DOCTYPE") ? "HTML served" : "NOT HTML";
    } else if (kind === "binary") {
      const buf = await response.arrayBuffer();
      const bytes = new Uint8Array(buf.slice(0, 4));
      const isPng =
        bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
      detail = isPng ? `PNG ${buf.byteLength}B` : `NOT PNG (${buf.byteLength}B)`;
    }
    const ok = expected.includes(response.status);
    const contentOk =
      kind === "json"
        ? detail === "valid JSON"
        : kind === "html"
          ? detail === "HTML served"
          : kind === "binary"
            ? detail.startsWith("PNG")
            : true;
    const actualVersion = response.headers.get("x-timinit-worker-version");
    const versionOk =
      !versionId || !verifyVersion || matchesVersionHeader(actualVersion, versionId);
    if (versionId && verifyVersion) {
      detail += `; worker-version=${actualVersion ?? "missing"}`;
    }
    const pass = ok && contentOk && versionOk;
    results.push({ label, url, status: response.status, pass, detail });
    return pass;
  } catch (error) {
    results.push({
      label,
      url,
      status: 0,
      pass: false,
      detail: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}

let failed = false;
for (const { name, origin } of ORIGINS) {
  for (const check of pathsForOrigin(origin)) {
    const pass = await checkUrl(
      `${name} — ${check.name}`,
      `${origin}${check.path}`,
      check.expected,
      check.kind,
      undefined,
      check.verifyVersion,
    );
    if (!pass) failed = true;
  }
}
for (const check of SUPABASE_CHECKS) {
  const pass = await checkUrl(check.name, check.url, check.expected, "text", check.headers);
  if (!pass) failed = true;
}

if (jsonMode) {
  console.log(JSON.stringify({ ok: !failed, results }, null, 2));
} else {
  for (const r of results) {
    console.log(`${r.pass ? "PASS" : "FAIL"} ${r.label}: ${r.status} ${r.detail} (${r.url})`);
  }
  console.log(failed ? "\nSMOKE RESULT: FAILED" : "\nSMOKE RESULT: ALL PASS");
}
process.exitCode = failed ? 1 : 0;
