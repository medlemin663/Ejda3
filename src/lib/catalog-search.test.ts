import { describe, expect, it } from "vitest";
import { normalizeCatalogSearch } from "@/lib/catalog-search";

describe("catalog search normalization", () => {
  it("preserves Arabic and Latin search terms", () => {
    expect(normalizeCatalogSearch("معدات زراعية tractor")).toBe("معدات زراعية tractor");
  });

  it("removes PostgREST filter syntax and wildcard characters", () => {
    expect(normalizeCatalogSearch('x%,name.ilike.*, "or" (a)')).toBe("x name ilike or a");
  });

  it("collapses whitespace and handles empty input", () => {
    expect(normalizeCatalogSearch("   معدات   ثقيلة   ")).toBe("معدات ثقيلة");
    expect(normalizeCatalogSearch("   ")).toBe("");
  });
});
