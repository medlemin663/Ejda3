import { describe, expect, it } from "vitest";
import { auditAreas, auditStatusLabels } from "./security-center";

describe("security center evidence registry", () => {
  it("uses unique stable identifiers for every audit area", () => {
    const ids = auditAreas.map((area) => area.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("does not mark an area verified without a recorded evidence review", () => {
    expect(auditAreas.filter((area) => area.status === "verified")).toHaveLength(0);
    expect(auditAreas.every((area) => area.evidence.length > 0 && area.nextStep.length > 0)).toBe(
      true,
    );
  });

  it("provides an explicit label for every supported status", () => {
    expect(Object.keys(auditStatusLabels).sort()).toEqual([
      "blocked",
      "not-audited",
      "partial",
      "verified",
    ]);
  });

  it("keeps Netlify prepared but does not claim deployment is active", () => {
    const hosting = auditAreas.find((area) => area.id === "operations");
    expect(hosting?.evidence).toContain("Netlify محفوظ كإعداد دون نشر حالياً");
  });
});
