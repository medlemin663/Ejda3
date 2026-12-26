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

  it("does not imply there are no vulnerabilities when no findings are recorded", () => {
    expect(register.findings).toEqual([]);
    expect(register).toHaveProperty("purpose");
  });
});
