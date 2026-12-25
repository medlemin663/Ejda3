export type DeploymentVersion = {
  version_id?: unknown;
  percentage?: unknown;
};

export type Deployment = {
  versions?: readonly DeploymentVersion[];
};

export type ReleaseState = {
  lastGoodVersionId?: string;
  previousVersionId?: string;
};

export function selectActiveVersion(
  deployments: readonly Deployment[] | null | undefined,
): string | undefined;

export function makeVersionOverride(workerName: string, versionId: string): string;

export function selectRollbackTarget(
  explicitTarget: string | undefined,
  state: ReleaseState | null | undefined,
): string | undefined;

export function matchesVersionHeader(
  actualVersionId: string | null | undefined,
  expectedVersionId: string,
): boolean;
