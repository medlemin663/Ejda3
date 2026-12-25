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
//       4. Add the candidate at 0.01% (API minimum) and smoke-check it with a version override.
//       5. Increase to a 1% canary and verify both the pinned candidate and normal routing.
//       6. Promote (create deployment at 100%) ONLY if step 5 passed.
//       7. Verify the production URL. On failure: redeploy LAST_GOOD.
//   node scripts/safe-release.mjs rollback [--to <version-id>]
//       Redeploy the previous version recorded locally (or explicit --to). Verifies after.
//
// Safety properties:
//   - Candidate smoke checks are pinned with Cloudflare-Workers-Version-Overrides and
//     must return the candidate CF_VERSION_METADATA ID; a 99% old-version response cannot pass.
//   - The previous version is never deleted by this script.
//   - Any failure after promotion triggers an automatic rollback attempt
//     and a non-zero exit code so CI goes red instead of silently shipping
//     a broken build.
//   - Requires CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID in the
//     environment (same secrets the deploy workflow already expects).
//     The script never prints secret values.

import { spawnSync } from "node:child_process";
import { selectActiveVersion, selectRollbackTarget } from "./safe-release-utils.mjs";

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

async function smoke(base, versionId) {
  const args = ["scripts/smoke-check.mjs", "--base", base];
  if (versionId) args.push("--version-id", versionId, "--worker", WORKER);
  const result = runCapture("node", args);
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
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
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  const url = new URL(
    `/client/v4/accounts/${encodeURIComponent(accountId)}/workers/scripts/${encodeURIComponent(WORKER)}/deployments`,
    "https://api.cloudflare.com",
  );
  url.searchParams.set("per_page", "1");

  try {
    const response = await fetch(url, {
      headers: {
        accept: "application/json",
        authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      console.error(
        `FAIL safe-release: Cloudflare deployment read returned HTTP ${response.status}.`,
      );
      return undefined;
    }
    const payload = await response.json();
    if (payload.success !== true) {
      console.error(
        "FAIL safe-release: Cloudflare API did not return a successful deployment read.",
      );
      return undefined;
    }
    const versionId = selectActiveVersion(payload.result?.deployments);
    if (!versionId) {
      console.error(
        "FAIL safe-release: latest Cloudflare deployment contains no readable version ID.",
      );
    }
    return versionId;
  } catch (error) {
    console.error(
      "FAIL safe-release: could not read the active Cloudflare deployment:",
      error instanceof Error ? error.message : String(error),
    );
    return undefined;
  }
}

async function listVersions() {
  const res = cf("workers", "versions", "list", "--worker", WORKER);
  process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  return parseVersionIds(res.stdout + res.stderr);
}

async function uploadVersion(tag, message) {
  // `--prebuilt` matches the repo's existing `cf deploy --prebuilt` flow
  // (package.json "deploy"): the candidate was just built by `bun run
  // build`, so upload that Build Output without triggering another build.
  // The Worker name comes from cloudflare.config.ts ("ejda3").
  const args = ["workers", "versions", "create", "--prebuilt"];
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

async function deploySplit(versions) {
  const versionsJson = JSON.stringify(versions);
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

async function restoreLastGood(previousId) {
  const restored = await rollbackTo(previousId);
  if (!restored) {
    console.error(
      "CRITICAL safe-release: automatic restoration failed; manual Cloudflare rollback is required.",
    );
  }
  return restored;
}

// Candidate verification uses Cloudflare's version override header. The candidate
// is first added at the API's minimum supported 0.01% traffic, then the smoke
// request is pinned to that version and must return its CF_VERSION_METADATA ID.
// A second 1% canary checks both pinned candidate behavior and ordinary routing.
async function canaryVerify(candidateId, previousId) {
  console.log("canary: add candidate at 0.01% beside last-good at 99.99%");
  const lowExposure = await deploySplit([
    { version_id: previousId, percentage: 99.99 },
    { version_id: candidateId, percentage: 0.01 },
  ]);
  if (!lowExposure) {
    console.error(
      "FAIL safe-release: low-exposure candidate deployment failed; restoring last-good.",
    );
    await restoreLastGood(previousId);
    return false;
  }

  console.log("canary: verify candidate directly using a Cloudflare version override");
  if (!(await smoke(PROD_URL, candidateId))) {
    console.error("FAIL safe-release: pinned candidate smoke failed; restoring last-good to 100%.");
    await restoreLastGood(previousId);
    return false;
  }

  console.log("canary: increase candidate to 1% beside last-good at 99%");
  const split = await deploySplit([
    { version_id: previousId, percentage: 99 },
    { version_id: candidateId, percentage: 1 },
  ]);
  if (!split) {
    console.error("FAIL safe-release: 1% canary deployment failed; restoring last-good.");
    await restoreLastGood(previousId);
    return false;
  }

  const pinnedHealthy = await smoke(PROD_URL, candidateId);
  const normalHealthy = await smoke(PROD_URL);
  if (!pinnedHealthy || !normalHealthy) {
    console.error(
      "FAIL safe-release: candidate or normal canary smoke failed; restoring last-good to 100%.",
    );
    await restoreLastGood(previousId);
    return false;
  }

  console.log("canary: candidate passed version-pinned smoke and normal production smoke");
  return true;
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
  if (state.previousVersionId) console.log(`Recorded previous version: ${state.previousVersionId}`);
}

async function cmdRelease() {
  requireCfAuth();
  const tag = flag("--tag");
  const message = flag("--message") ?? "TIMINIT safe release";

  console.log("step 1/7: record currently deployed version as last-good");
  const previous = await currentVersionId();
  if (!previous) {
    console.error(
      "FAIL safe-release: cannot identify the active version from Cloudflare's deployment API; refusing to use stale local state as a rollback target.",
    );
    process.exit(1);
  }
  await writeJsonState({ lastGoodVersionId: previous, updatedAt: new Date().toISOString() });
  console.log(`last-good = ${previous}`);

  console.log("step 2/7: verify production is healthy before touching anything");
  if (!(await smoke(PROD_URL))) {
    console.error(
      "FAIL safe-release: current production is already unhealthy; refusing to release. Fix or roll back first (docs/release-management-ar.md).",
    );
    process.exit(1);
  }

  console.log("step 3/7: build candidate");
  const build = run("bun", ["run", "build"]);
  if (build.status !== 0) {
    console.error("FAIL safe-release: candidate build failed; production untouched.");
    process.exit(1);
  }

  console.log("step 4/7: upload candidate as a new Worker version (not promoted)");
  const candidate = await uploadVersion(tag, message);
  if (!candidate) {
    console.error("FAIL safe-release: version upload failed; production untouched.");
    process.exit(1);
  }
  console.log(`candidate version = ${candidate}`);

  console.log("step 5/7: canary-verify candidate before full promotion");
  if (!(await canaryVerify(candidate, previous))) {
    console.error(
      "FAIL safe-release: release aborted at canary stage; last-good version still serving.",
    );
    process.exit(1);
  }

  console.log("step 6/7: promote candidate to 100%");
  if (!(await promote(candidate))) {
    console.error("FAIL safe-release: promotion failed; restoring last-good to 100%.");
    await rollbackTo(previous);
    process.exit(1);
  }

  console.log("step 7/7: verify production after promotion");
  const healthy = await smoke(PROD_URL);
  if (!healthy) {
    console.error(
      "FAIL safe-release: candidate failed production verification; rolling back automatically.",
    );
    const restored = await rollbackTo(previous);
    if (restored) {
      await writeJsonState({
        lastGoodVersionId: previous,
        previousVersionId: candidate,
        updatedAt: new Date().toISOString(),
      });
    }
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
  const state = await readJsonState();
  const target = selectRollbackTarget(flag("--to"), state);
  if (!target) {
    console.error(
      "FAIL safe-release: no previous version is recorded locally. Pass --to <version-id>; refusing to redeploy the current version as a fake rollback.",
    );
    process.exit(1);
  }
  const ok = await rollbackTo(target);
  if (ok) {
    await writeJsonState({
      lastGoodVersionId: target,
      previousVersionId:
        state.lastGoodVersionId && state.lastGoodVersionId !== target
          ? state.lastGoodVersionId
          : state.previousVersionId,
      updatedAt: new Date().toISOString(),
    });
  }
  process.exit(ok ? 0 : 1);
}

if (mode === "status") await cmdStatus();
else if (mode === "release") await cmdRelease();
else if (mode === "rollback") await cmdRollback();
else {
  console.error(`Unknown mode "${mode}". Use: status | release | rollback`);
  process.exit(2);
}
