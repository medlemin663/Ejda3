import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

// Locks the deployment contract for the EXISTING hosts. These tests fail if
// someone points the build at a new/duplicate host, removes the Netlify
// publish dir, or lets a secret Supabase key leak into browser code.

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

describe("existing host build configuration", () => {
  it("Netlify builds with bun and publishes dist/client (timinitt.ink)", () => {
    const toml = read("netlify.toml");
    expect(toml).toContain('command = "bun run build"');
    expect(toml).toContain('publish = "dist/client"');
  });

  it("Vercel uses the TanStack Start framework config already in the repo", () => {
    const vercel = JSON.parse(read("vercel.json")) as Record<string, unknown>;
    expect(vercel["framework"]).toBe("tanstack-start");
    expect(String(vercel["buildCommand"])).toContain("bun run build");
    expect(vercel["outputDirectory"]).toBe(".vercel/output");
  });

  it("Cloudflare Worker stays named ejda3 with the existing entrypoint", () => {
    const cf = read("cloudflare.config.ts");
    expect(cf).toContain('name: "ejda3"');
    expect(cf).toContain("@tanstack/react-start/server-entry");
  });

  it("GitHub Actions verify and check jobs run the full local gate", () => {
    expect(read(".github/workflows/ci.yml")).toContain("bun run check");
    expect(read(".github/workflows/verify.yml")).toContain("bun run verify");
    expect(read(".github/workflows/cloudflare-deploy.yml")).toContain("bun run verify");
  });
});

describe("secret hygiene in browser-facing code", () => {
  it("vite config rejects secret Supabase keys in the browser bundle", () => {
    const vite = read("vite.config.ts");
    expect(vite).toContain("sb_secret_");
    expect(vite).toContain("VITE_SUPABASE_PUBLISHABLE_KEY");
    expect(vite).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
  });

  it("smoke script never hardcodes secret values", () => {
    const smoke = read("scripts/smoke-check.mjs");
    expect(smoke).not.toMatch(/sb_secret_[A-Za-z0-9]/);
    expect(smoke).not.toMatch(/eyJ[A-Za-z0-9_-]{20,}/);
    expect(smoke).toContain("SMOKE_SUPABASE_PUBLISHABLE_KEY");
  });

  it("safe-release script never prints secret values and never deletes versions", () => {
    const gate = read("scripts/safe-release.mjs");
    expect(gate).toContain("CLOUDFLARE_API_TOKEN");
    expect(gate).not.toMatch(/versions", "delete/);
    expect(gate).not.toMatch(/deployments", "delete/);
    expect(gate).toContain("rollback");
  });
});

describe("repository hygiene", () => {
  it("gitignore excludes signing material and local release state", () => {
    const ignore = read(".gitignore");
    for (const pattern of ["*.keystore", "*.jks", "*.aab", "*.apk", ".safe-release-state.json"]) {
      expect(ignore).toContain(pattern);
    }
  });
});
