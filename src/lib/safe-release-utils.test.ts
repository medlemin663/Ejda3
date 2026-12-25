import { describe, expect, it } from "vitest";

import {
  makeVersionOverride,
  matchesVersionHeader,
  selectActiveVersion,
  selectRollbackTarget,
} from "../../scripts/safe-release-utils.mjs";

const previousVersion = "11111111-1111-4111-8111-111111111111";
const candidateVersion = "22222222-2222-4222-8222-222222222222";

describe("Cloudflare safe-release helpers", () => {
  it("selects the highest-traffic version from the latest deployment, not its deployment ID", () => {
    const deployments = [
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        versions: [
          { version_id: previousVersion, percentage: 99 },
          { version_id: candidateVersion, percentage: 1 },
        ],
      },
      {
        id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        versions: [{ version_id: "33333333-3333-4333-8333-333333333333", percentage: 100 }],
      },
    ];

    expect(selectActiveVersion(deployments)).toBe(previousVersion);
  });

  it("returns undefined when the active deployment has no version list", () => {
    expect(selectActiveVersion([])).toBeUndefined();
    expect(selectActiveVersion([{ versions: [] }])).toBeUndefined();
  });

  it("formats a valid Cloudflare version override header value", () => {
    expect(makeVersionOverride("ejda3", candidateVersion)).toBe(
      `ejda3="${candidateVersion}"`,
    );
  });

  it("rejects invalid worker names and version IDs", () => {
    expect(() => makeVersionOverride("bad worker", candidateVersion)).toThrow(TypeError);
    expect(() => makeVersionOverride("ejda3", "not-a-version")).toThrow(TypeError);
  });

  it("chooses the previous version for default rollback, never the current last-good", () => {
    expect(
      selectRollbackTarget(undefined, {
        lastGoodVersionId: candidateVersion,
        previousVersionId: previousVersion,
      }),
    ).toBe(previousVersion);
    expect(selectRollbackTarget(undefined, { lastGoodVersionId: candidateVersion })).toBeUndefined();
    expect(selectRollbackTarget(candidateVersion, { previousVersionId: previousVersion })).toBe(
      candidateVersion,
    );
  });

  it("requires the response to identify the expected version", () => {
    expect(matchesVersionHeader(candidateVersion, candidateVersion)).toBe(true);
    expect(matchesVersionHeader(previousVersion, candidateVersion)).toBe(false);
    expect(matchesVersionHeader(null, candidateVersion)).toBe(false);
  });
});
