import { describe, expect, it } from "vitest";
import { normalizeCatalogSearch } from "@/lib/catalog-search";

describe("catalog search normalization", () => {
  it("preserves Arabic and Latin search terms", () => {
    expect(normalizeCatalogSearch("معدات زراعية tractor")).toBe("معدات زراعية tractor");
  });

  it("removes PostgREST filter syntax, separators and wildcard characters", () => {
    expect(normalizeCatalogSearch('x%,name.ilike.*, "or" (a):b!eq.[c]')).toBe(
      "x name ilike or a b eq c",
    );
    expect(normalizeCatalogSearch("موريتانيا_tractor")).toBe("موريتانيا tractor");
  });

  it("collapses whitespace and handles empty input", () => {
    expect(normalizeCatalogSearch("   معدات   ثقيلة   ")).toBe("معدات ثقيلة");
    expect(normalizeCatalogSearch("   ")).toBe("");
  });
});
