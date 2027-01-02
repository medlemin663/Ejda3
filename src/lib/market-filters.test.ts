import { describe, expect, it } from "vitest";
import { filterMarketProducts } from "./market-filters";

const products = [
  { id: "a", price_mru: 100, stock: 5 },
  { id: "b", price_mru: 250, stock: 0 },
  { id: "c", price_mru: 500, stock: 2 },
];

describe("filterMarketProducts", () => {
  it("applies inclusive minimum and maximum price bounds", () => {
    expect(
      filterMarketProducts(products, { minPrice: "100", maxPrice: "250" }).map((p) => p.id),
    ).toEqual(["a", "b"]);
  });
  it("filters products by stock availability", () => {
    expect(filterMarketProducts(products, { availability: "in-stock" }).map((p) => p.id)).toEqual([
      "a",
      "c",
    ]);
    expect(
      filterMarketProducts(products, { availability: "out-of-stock" }).map((p) => p.id),
    ).toEqual(["b"]);
  });
  it("ignores malformed bounds rather than excluding every result", () => {
    expect(filterMarketProducts(products, { minPrice: "-1", maxPrice: "NaN" })).toEqual(products);
  });
  it("returns no results when the selected price interval excludes all products", () => {
    expect(filterMarketProducts(products, { minPrice: "600" })).toEqual([]);
  });
});
