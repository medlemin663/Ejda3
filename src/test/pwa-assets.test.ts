import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

// Guards the installable-app surface that the free APK (TWA) and PWA depend
// on. If any of these files drifts, the /download page and the Android app
// break silently, so the contract is locked by tests instead of by memory.

const publicDir = join(process.cwd(), "public");

function readJson(rel: string) {
  return JSON.parse(readFileSync(join(publicDir, rel), "utf8")) as Record<string, unknown>;
}

describe("PWA manifest contract", () => {
  const manifest = readJson("manifest.webmanifest") as {
    name?: string;
    short_name?: string;
    start_url?: string;
    scope?: string;
    display?: string;
    lang?: string;
    dir?: string;
    icons?: Array<{ src: string; sizes?: string; type?: string; purpose?: string }>;
  };

  it("is an Arabic RTL standalone app rooted at /", () => {
    expect(manifest.lang).toBe("ar");
    expect(manifest.dir).toBe("rtl");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.name).toContain("TIMINIT");
  });

  it("declares PNG icons at 192 and 512 plus maskable variants, all present on disk", () => {
    const icons = manifest.icons ?? [];
    const srcs = icons.map((i) => i.src);
    for (const required of [
      "/icons/icon-192.png",
      "/icons/icon-512.png",
      "/icons/maskable-192.png",
      "/icons/maskable-512.png",
    ]) {
      expect(srcs).toContain(required);
      const file = join(publicDir, required);
      expect(existsSync(file), `${required} missing`).toBe(true);
      const buf = readFileSync(file);
      expect(buf[0]).toBe(0x89); // PNG magic
      expect(buf[1]).toBe(0x50);
      expect(statSync(file).size).toBeGreaterThan(500);
    }
    expect(icons.some((i) => i.purpose?.includes("maskable"))).toBe(true);
    expect(icons.some((i) => i.type === "image/png")).toBe(true);
  });
});

describe("Digital Asset Links contract (TWA verification)", () => {
  const links = readJson(".well-known/assetlinks.json") as unknown as Array<{
    relation?: string[];
    target?: {
      namespace?: string;
      package_name?: string;
      sha256_cert_fingerprints?: string[];
    };
  }>;

  it("authorizes the exact free-release package and signing fingerprint", () => {
    expect(Array.isArray(links)).toBe(true);
    const entry = links[0];
    expect(entry?.relation).toContain("delegate_permission/common.handle_all_urls");
    expect(entry?.target?.namespace).toBe("android_app");
    expect(entry?.target?.package_name).toBe("ink.timinitt.app");
    const fingerprints = entry?.target?.sha256_cert_fingerprints ?? [];
    expect(fingerprints.length).toBeGreaterThan(0);
    for (const fp of fingerprints) {
      expect(fp).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
    }
  });
});

describe("service worker and discovery files", () => {
  it("ships a service worker with an install cache and offline fallback", () => {
    const sw = readFileSync(join(publicDir, "sw.js"), "utf8");
    expect(sw).toContain('addEventListener("install"');
    expect(sw).toContain('addEventListener("activate"');
    expect(sw).toContain('addEventListener("fetch"');
    expect(sw).toContain('caches.match("/")');
  });

  it("advertises the sitemap on the canonical domain and allows crawling", () => {
    const robots = readFileSync(join(publicDir, "robots.txt"), "utf8");
    expect(robots).toContain("Sitemap: https://timinitt.ink/sitemap.xml");
    const sitemap = readFileSync(join(publicDir, "sitemap.xml"), "utf8");
    expect(sitemap).toContain("<loc>https://timinitt.ink/</loc>");
    expect(sitemap).toContain("<loc>https://timinitt.ink/download</loc>");
  });
});

describe("free download page contract", () => {
  it("links the GitHub Release APK with the expected package file name", () => {
    const page = readFileSync(join(process.cwd(), "src/routes/download.tsx"), "utf8");
    expect(page).toContain(
      "https://github.com/medlemin663/Ejda3/releases/download/v1.0.0-free/timinit-1.0.0.apk",
    );
    expect(page).toContain('download="timinit-1.0.0.apk"');
    expect(page).toContain("ink.timinitt.app");
    expect(page).toContain('createFileRoute("/download")');
    expect(page).toContain("https://timinitt.ink/download");
  });

  it("is linked from the app shell navigation and footer", () => {
    const shell = readFileSync(join(process.cwd(), "src/components/AppShell.tsx"), "utf8");
    expect(shell).toContain('to="/download"');
  });
});
