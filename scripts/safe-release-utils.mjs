const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WORKER_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;

export function selectActiveVersion(deployments) {
  const latest = Array.isArray(deployments) ? deployments[0] : undefined;
  const versions = Array.isArray(latest?.versions) ? latest.versions : [];
  const selected = [...versions].sort(
    (left, right) => Number(right.percentage ?? 0) - Number(left.percentage ?? 0),
  )[0];
  return typeof selected?.version_id === "string" ? selected.version_id : undefined;
}

export function makeVersionOverride(workerName, versionId) {
  if (!WORKER_PATTERN.test(workerName)) {
    throw new TypeError("Invalid Cloudflare Worker name for version override.");
  }
  if (!UUID_PATTERN.test(versionId)) {
    throw new TypeError("Invalid Cloudflare Worker version ID for version override.");
  }
  return `${workerName}="${versionId}"`;
}

export function selectRollbackTarget(explicitTarget, state) {
  if (typeof explicitTarget === "string" && explicitTarget.length > 0) return explicitTarget;
  const previous = state?.previousVersionId;
  return typeof previous === "string" && previous.length > 0 ? previous : undefined;
}

export function matchesVersionHeader(actualVersionId, expectedVersionId) {
  return typeof actualVersionId === "string" && actualVersionId === expectedVersionId;
}
