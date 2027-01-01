import { describe, expect, it } from "vitest";
import { buildCatalogSearchFilter, normalizeCatalogSearch } from "@/lib/catalog-search";

describe("shared catalogue search", () => {
  it("preserves Arabic, French and English terms", () => {
    expect(normalizeCatalogSearch("  قهوة Café coffee  ")).toBe("قهوة Café coffee");
  });

  it("removes PostgREST pattern and filter syntax from user input", () => {
    expect(normalizeCatalogSearch("100%_milk,(x).\\\\admin")).toBe("100 milk x admin");
  });

  it("builds a bounded OR filter over only supported fields", () => {
    expect(buildCatalogSearchFilter(["name", "description", "city"], "Nouadhibou")).toBe(
      "name.ilike.%Nouadhibou%,description.ilike.%Nouadhibou%,city.ilike.%Nouadhibou%",
    );
  });

  it("falls back to the name field when no valid field is supplied", () => {
    expect(buildCatalogSearchFilter([], "timinit")).toBe("name.ilike.%timinit%");
  });

  it("caps normalized input length", () => {
    expect(normalizeCatalogSearch("a".repeat(120))).toHaveLength(80);
  });
});
