import { describe, expect, it } from "vitest";

import { getWorkerVersionId, withWorkerVersionHeader } from "./worker-version";

const versionId = "268d3aac-78f5-4c08-95e9-15fc40d14747";

describe("Cloudflare Worker version metadata", () => {
  it("reads the version ID from the metadata binding", () => {
    expect(getWorkerVersionId({ CF_VERSION_METADATA: { id: versionId } })).toBe(versionId);
  });

  it("ignores absent or malformed metadata", () => {
    expect(getWorkerVersionId(undefined)).toBeUndefined();
    expect(getWorkerVersionId({ CF_VERSION_METADATA: null })).toBeUndefined();
    expect(getWorkerVersionId({ CF_VERSION_METADATA: { id: 42 } })).toBeUndefined();
  });

  it("adds the version header while preserving status, body, and existing headers", async () => {
    const response = new Response("candidate response", {
      status: 202,
      headers: { "content-type": "text/plain", "cache-control": "no-store" },
    });
    const result = withWorkerVersionHeader(response, {
      CF_VERSION_METADATA: { id: versionId },
    });

    expect(result.status).toBe(202);
    expect(result.headers.get("content-type")).toBe("text/plain");
    expect(result.headers.get("cache-control")).toBe("no-store");
    expect(result.headers.get("x-timinit-worker-version")).toBe(versionId);
    await expect(result.text()).resolves.toBe("candidate response");
  });

  it("leaves responses unchanged when no Cloudflare version binding exists", () => {
    const response = new Response("unchanged");
    expect(withWorkerVersionHeader(response, {})).toBe(response);
  });
});
