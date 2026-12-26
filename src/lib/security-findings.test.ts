import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("security findings register", () => {
  const register = JSON.parse(
    readFileSync(resolve(process.cwd(), "docs/security-findings.json"), "utf8"),
  ) as { schemaVersion: number; findings: unknown[] };

  it("uses a supported schema version", () => {
    expect(register.schemaVersion).toBe(1);
  });

  it("records verified provider findings without implying a clean bill of health", () => {
    expect(register).toHaveProperty("purpose");
    expect(Array.isArray(register.findings)).toBe(true);
    const ids = (register.findings as Array<{ id: string }>).map((finding) => finding.id);
    expect(new Set(ids).size).toBe(ids.length);
    // The three findings below were verified live against Supabase on
    // 2026-12-26; an empty register must never be read as "no vulnerabilities".
    expect(ids).toContain("supabase-anon-exec-protect-business-referral");
    expect(ids).toContain("supabase-authenticated-security-definer-executable");
    expect(ids).toContain("supabase-leaked-password-protection-disabled");
  });
});
