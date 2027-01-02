#!/usr/bin/env node
// Verify an externally-created backup manifest and its local files.
// This script never connects to or modifies Supabase/production.
import { createHash } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

export function validateManifest(manifest) {
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    throw new TypeError("Backup manifest must be an object.");
  }
  if (!manifest.createdAt || Number.isNaN(Date.parse(manifest.createdAt))) {
    throw new TypeError("Backup manifest needs a valid createdAt timestamp.");
  }
  if (typeof manifest.source !== "string" || !manifest.source.trim()) {
    throw new TypeError("Backup manifest needs a source label.");
  }
  if (!Array.isArray(manifest.files) || manifest.files.length === 0) {
    throw new TypeError("Backup manifest must list at least one file.");
  }
  const paths = new Set();
  for (const file of manifest.files) {
    if (
      !file ||
      typeof file.path !== "string" ||
      path.isAbsolute(file.path) ||
      file.path.split(/[\\/]/).includes("..") ||
      /\0/.test(file.path)
    ) {
      throw new TypeError("Backup manifest contains an unsafe relative file path.");
    }
    if (paths.has(file.path)) throw new TypeError("Backup manifest contains duplicate file paths.");
    paths.add(file.path);
    if (!Number.isSafeInteger(file.sizeBytes) || file.sizeBytes < 0) {
      throw new TypeError("Backup file size must be a non-negative safe integer.");
    }
    if (typeof file.sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(file.sha256)) {
      throw new TypeError("Backup file must include a SHA-256 checksum.");
    }
  }
  return true;
}

export async function verifyBackupManifest(manifest, rootDirectory) {
  validateManifest(manifest);
  const root = await realpath(path.resolve(rootDirectory));
  const results = [];
  for (const entry of manifest.files) {
    const filePath = path.resolve(root, entry.path);
    if (filePath !== root && !filePath.startsWith(root + path.sep)) {
      results.push({ path: entry.path, ok: false, reason: "path-escape" });
      continue;
    }
    try {
      const resolvedPath = await realpath(filePath);
      if (resolvedPath !== root && !resolvedPath.startsWith(root + path.sep)) {
        results.push({ path: entry.path, ok: false, reason: "symlink-escape" });
        continue;
      }
      const [content, metadata] = await Promise.all([readFile(resolvedPath), stat(resolvedPath)]);
      const checksum = createHash("sha256").update(content).digest("hex");
      results.push({
        path: entry.path,
        ok:
          metadata.isFile() &&
          metadata.size === entry.sizeBytes &&
          checksum.toLowerCase() === entry.sha256.toLowerCase(),
        sizeBytes: metadata.size,
        checksumMatches: checksum.toLowerCase() === entry.sha256.toLowerCase(),
      });
    } catch {
      results.push({ path: entry.path, ok: false, reason: "missing-or-unreadable" });
    }
  }
  return {
    ok: results.every((result) => result.ok),
    source: manifest.source,
    createdAt: manifest.createdAt,
    filesChecked: results.length,
    results,
  };
}

async function main() {
  const [manifestPath, rootDirectory = "."] = process.argv.slice(2);
  if (!manifestPath) {
    throw new Error(
      "Usage: node scripts/verify-backup-manifest.mjs <manifest.json> [backup-directory]",
    );
  }
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const result = await verifyBackupManifest(manifest, rootDirectory);
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  process.exitCode = result.ok ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error) => {
    process.stderr.write(
      `Backup verification failed: ${error instanceof Error ? error.message : "unknown error"}\n`,
    );
    process.exitCode = 1;
  });
}
