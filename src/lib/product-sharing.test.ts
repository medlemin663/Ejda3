import { describe, expect, it } from "vitest";
import { buildProductShareUrl } from "./product-sharing";

describe("buildProductShareUrl", () => {
  it("creates a market search link for the shared product name", () => {
    expect(buildProductShareUrl("تمر موريتاني", "https://timinitt.ink")).toBe(
      "https://timinitt.ink/market?q=%D8%AA%D9%85%D8%B1+%D9%85%D9%88%D8%B1%D9%8A%D8%AA%D8%A7%D9%86%D9%8A",
    );
  });

  it("trims and caps long product names", () => {
    const url = new URL(buildProductShareUrl(`  ${"x".repeat(150)}  `, "https://example.com"));
    expect(url.searchParams.get("q")).toBe("x".repeat(100));
  });

  it("returns the market root when the product name is blank", () => {
    expect(buildProductShareUrl("  ", "https://example.com")).toBe(
      "https://example.com/market",
    );
  });
});
