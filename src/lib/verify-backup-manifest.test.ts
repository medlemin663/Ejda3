import { createHash } from "node:crypto";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  validateManifest,
  verifyBackupManifest,
} from "../../scripts/verify-backup-manifest.mjs";

const roots: string[] = [];

async function fixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), "timinit-backup-"));
  roots.push(root);
  await mkdir(path.join(root, "db"), { recursive: true });
  const content = "schema snapshot";
  await writeFile(path.join(root, "db/schema.sql"), content);
  return {
    root,
    manifest: {
      createdAt: "2027-01-02T00:00:00.000Z",
      source: "isolated-test-export",
      files: [
        {
          path: "db/schema.sql",
          sizeBytes: Buffer.byteLength(content),
          sha256: createHash("sha256").update(content).digest("hex"),
        },
      ],
    },
  };
}

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});

describe("backup manifest verification", () => {
  it("accepts a valid manifest and verifies file size and checksum", async () => {
    const { root, manifest } = await fixture();
    expect(validateManifest(manifest)).toBe(true);
    const result = await verifyBackupManifest(manifest, root);
    expect(result.ok).toBe(true);
    expect(result.filesChecked).toBe(1);
  });

  it("rejects traversal paths, duplicate entries and malformed checksums", () => {
    const base = {
      createdAt: "2027-01-02T00:00:00.000Z",
      source: "test",
      files: [{ path: "../secret", sizeBytes: 1, sha256: "a".repeat(64) }],
    };
    expect(() => validateManifest(base)).toThrow(/unsafe/);
    expect(() =>
      validateManifest({
        ...base,
        files: [
          { path: "x", sizeBytes: 1, sha256: "a".repeat(64) },
          { path: "x", sizeBytes: 1, sha256: "a".repeat(64) },
        ],
      }),
    ).toThrow(/duplicate/);
    expect(() =>
      validateManifest({
        ...base,
        files: [{ path: "x", sizeBytes: 1, sha256: "invalid" }],
      }),
    ).toThrow(/SHA-256/);
    expect(() =>
      validateManifest({
        ...base,
        files: [{ path: "bad\0path", sizeBytes: 1, sha256: "a".repeat(64) }],
      }),
    ).toThrow(/unsafe/);
  });

  it("detects a missing file and checksum mismatch", async () => {
    const { root, manifest } = await fixture();
    const file = manifest.files[0];
    if (!file) throw new Error("Fixture file missing.");
    file.sha256 = "b".repeat(64);
    const result = await verifyBackupManifest(manifest, root);
    expect(result.ok).toBe(false);
    expect(result.results[0]?.checksumMatches).toBe(false);
  });

  it("rejects invalid timestamps and empty file lists", () => {
    expect(() =>
      validateManifest({ createdAt: "bad", source: "x", files: [] }),
    ).toThrow();
    expect(() =>
      validateManifest({ createdAt: "2027-01-02", source: "x", files: [] }),
    ).toThrow();
  });
});
