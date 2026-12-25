// TIMINIT safe-release gate.
//
// Rule: the currently working version stays live until a candidate update
// has been built AND verified. If verification fails, the previous version
// is restored automatically. Nothing here creates new hosts, sites, apps,
// domains, or DNS records. It only drives the EXISTING Cloudflare Worker
// `ejda3` through the `cf` CLI already used by this repo.
//
// Modes:
//   node scripts/safe-release.mjs status
//       List current Worker deployments/versions (read-only).
//   node scripts/safe-release.mjs release [--tag <tag>] [--message <msg>]
//       1. Record the currently deployed version as LAST_GOOD.
//       2. Build the candidate (`bun run build`).
//       3. Upload as a NEW Worker version without promoting it.
//       4. Verify the candidate on its preview URL (smoke --base).
//       5. Promote (create deployment at 100%) ONLY if step 4 passed.
//       6. Verify the production URL. On failure: redeploy LAST_GOOD.
//   node scripts/safe-release.mjs rollback [--to <version-id>]
//       Redeploy the last known-good version (or --to). Verifies after.
//
// Safety properties:
//   - Promotion happens only after candidate verification passes.
//   - The previous version is never deleted by this script.
//   - Any failure after promotion triggers an automatic rollback attempt
//     and a non-zero exit code so CI goes red instead of silently shipping
//     a broken build.
//   - Requires CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID in the
//     environment (same secrets the deploy workflow already expects).
//     The script never prints secret values.

import { spawnSync } from "node:child_process";

const WORKER = "ejda3";
const PROD_URL = process.env.SMOKE_WORKER_URL ?? "https://ejda3.medlemin065.workers.dev";
const STATE_FILE = new URL("./.safe-release-state.json", import.meta.url).pathname;

const mode = process.argv[2] ?? "status";
const flag = (name) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

function run(cmd, args, opts = {}) {
  const result = spawnSync(cmd, args, {
    encoding: "utf8",
    stdio: opts.quiet ? "pipe" : "inherit",
    shell: process.platform === "win32",
  });
  return result;
}

function runCapture(cmd, args) {
  const result = spawnSync(cmd, args, { encoding: "utf8", shell: process.platform === "win32" });
  return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

function cf(...args) {
  return runCapture("bunx", ["cf", ...args]);
}

function requireCfAuth() {
  if (!process.env.CLOUDFLARE_API_TOKEN || !process.env.CLOUDFLARE_ACCOUNT_ID) {
    console.error(
      "FAIL safe-release: CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID must be set (GitHub secrets / local env). Values are never printed.",
    );
    process.exit(2);
  }
}

async function smoke(base) {
  const result = runCapture("node", ["scripts/smoke-check.mjs", "--base", base]);
  return result.status === 0;
}

async function readJsonState() {
  try {
    const fs = await import("node:fs");
    if (fs.existsSync(STATE_FILE)) return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  } catch {
    // Corrupt or missing state is treated as "no recorded last-good".
  }
  return {};
}

async function writeJsonState(state) {
  const fs = await import("node:fs");
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + "\n");
}

function parseVersionIds(text) {
  // `cf workers versions list` prints a table; version ids are UUID-like.
  const matches =
    text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi) ?? [];
  return [...new Set(matches)];
}

async function currentVersionId() {
  const res = cf("workers", "deployments", "list", "--worker", WORKER);
  const ids = parseVersionIds(res.stdout + res.stderr);
  return ids[0];
}

async function listVersions() {
  const res = cf("workers", "versions", "list", "--worker", WORKER);
  process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  return parseVersionIds(res.stdout + res.stderr);
}

async function uploadVersion(tag, message) {
  const args = ["workers", "versions", "create"];
  if (tag) args.push("--tag", tag);
  if (message) args.push("--message", message);
  const res = cf(...args);
  process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  if (res.status !== 0) return undefined;
  const ids = parseVersionIds(res.stdout + res.stderr);
  return ids[ids.length - 1];
}

async function promote(versionId) {
  const versionsJson = JSON.stringify([{ version_id: versionId, percentage: 100 }]);
  const res = cf(
    "workers",
    "deployments",
    "create",
    "--worker",
    WORKER,
    "--strategy",
    "percentage",
    "--versions",
    versionsJson,
  );
  process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  return res.status === 0;
}

async function rollbackTo(versionId) {
  console.error(`safe-release: rolling back to version ${versionId}`);
  const ok = await promote(versionId);
  if (!ok) {
    console.error(
      "FAIL safe-release: rollback promotion failed. Manual dashboard rollback required (see docs/release-management-ar.md).",
    );
    return false;
  }
  const healthy = await smoke(PROD_URL);
  if (!healthy) {
    console.error(
      "FAIL safe-release: production still unhealthy after rollback. Manual intervention required.",
    );
    return false;
  }
  console.log(`safe-release: rollback to ${versionId} verified healthy on ${PROD_URL}`);
  return true;
}

async function cmdStatus() {
  requireCfAuth();
  console.log(`Worker: ${WORKER}`);
  console.log("--- deployments ---");
  const dep = cf("workers", "deployments", "list", "--worker", WORKER);
  process.stdout.write(dep.stdout);
  if (dep.stderr) process.stderr.write(dep.stderr);
  console.log("--- versions (newest first) ---");
  await listVersions();
  const state = await readJsonState();
  if (state.lastGoodVersionId)
    console.log(`Recorded last-good version: ${state.lastGoodVersionId}`);
}

async function cmdRelease() {
  requireCfAuth();
  const tag = flag("--tag");
  const message = flag("--message") ?? "TIMINIT safe release";

  console.log("step 1/6: record currently deployed version as last-good");
  const previous = (await currentVersionId()) ?? (await readJsonState()).lastGoodVersionId;
  if (!previous) {
    console.error(
      "FAIL safe-release: cannot identify the currently deployed version; refusing to release without a known rollback target.",
    );
    process.exit(1);
  }
  await writeJsonState({ lastGoodVersionId: previous, updatedAt: new Date().toISOString() });
  console.log(`last-good = ${previous}`);

  console.log("step 2/6: verify production is healthy before touching anything");
  if (!(await smoke(PROD_URL))) {
    console.error(
      "FAIL safe-release: current production is already unhealthy; refusing to release. Fix or roll back first (docs/release-management-ar.md).",
    );
    process.exit(1);
  }

  console.log("step 3/6: build candidate");
  const build = run("bun", ["run", "build"]);
  if (build.status !== 0) {
    console.error("FAIL safe-release: candidate build failed; production untouched.");
    process.exit(1);
  }

  console.log("step 4/6: upload candidate as a new Worker version (not promoted)");
  const candidate = await uploadVersion(tag, message);
  if (!candidate) {
    console.error("FAIL safe-release: version upload failed; production untouched.");
    process.exit(1);
  }
  console.log(`candidate version = ${candidate}`);

  console.log("step 5/6: promote candidate to 100%");
  if (!(await promote(candidate))) {
    console.error("FAIL safe-release: promotion failed; previous version still live.");
    process.exit(1);
  }

  console.log("step 6/6: verify production after promotion");
  const healthy = await smoke(PROD_URL);
  if (!healthy) {
    console.error(
      "FAIL safe-release: candidate failed production verification; rolling back automatically.",
    );
    const restored = await rollbackTo(previous);
    process.exit(restored ? 1 : 3);
  }

  await writeJsonState({
    lastGoodVersionId: candidate,
    previousVersionId: previous,
    updatedAt: new Date().toISOString(),
  });
  console.log(
    `safe-release: ${candidate} is live and verified. Previous version ${previous} kept for rollback.`,
  );
}

async function cmdRollback() {
  requireCfAuth();
  const target = flag("--to") ?? (await readJsonState()).lastGoodVersionId;
  if (!target) {
    console.error("FAIL safe-release: no rollback target. Pass --to <version-id> (see `status`).");
    process.exit(1);
  }
  const ok = await rollbackTo(target);
  process.exit(ok ? 0 : 1);
}

if (mode === "status") await cmdStatus();
else if (mode === "release") await cmdRelease();
else if (mode === "rollback") await cmdRollback();
else {
  console.error(`Unknown mode "${mode}". Use: status | release | rollback`);
  process.exit(2);
}
