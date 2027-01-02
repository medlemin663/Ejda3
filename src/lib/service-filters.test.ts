import { describe, expect, it } from "vitest";
import { filterServiceListings, type ServiceListingRow } from "./service-filters";

const services: (ServiceListingRow & { id: string })[] = [
  { id: "low", city: "نواكشوط", price_mru: 500, duration_minutes: 30, created_at: "2026-12-29" },
  { id: "mid", city: "نواكشوط", price_mru: 1500, duration_minutes: 60, created_at: "2026-12-30" },
  { id: "high", city: "أطار", price_mru: 3000, duration_minutes: 90, created_at: "2026-12-28" },
];

const defaults = {
  city: "",
  minPrice: "",
  maxPrice: "",
  maxDuration: "",
  sort: "newest" as const,
};

describe("filterServiceListings", () => {
  it("applies inclusive minimum and maximum price boundaries", () => {
    expect(
      filterServiceListings(services, {
        ...defaults,
        minPrice: "500",
        maxPrice: "1500",
        sort: "price-asc",
      }).map((item) => item.id),
    ).toEqual(["low", "mid"]);
  });

  it("combines city, price, and maximum duration filters", () => {
    expect(
      filterServiceListings(services, {
        ...defaults,
        city: "نواكشوط",
        minPrice: "1000",
        maxDuration: "60",
      }).map((item) => item.id),
    ).toEqual(["mid"]);
  });

  it("supports ascending and descending price sorting", () => {
    expect(
      filterServiceListings(services, {
        ...defaults,
        sort: "price-asc",
      }).map((item) => item.id),
    ).toEqual(["low", "mid", "high"]);
    expect(
      filterServiceListings(services, {
        ...defaults,
        sort: "price-desc",
      }).map((item) => item.id),
    ).toEqual(["high", "mid", "low"]);
  });

  it("returns no results when the minimum price exceeds the maximum", () => {
    expect(
      filterServiceListings(services, {
        ...defaults,
        minPrice: "2000",
        maxPrice: "1000",
      }),
    ).toEqual([]);
  });

  it("ignores invalid optional bounds rather than filtering everything out", () => {
    expect(
      filterServiceListings(services, {
        ...defaults,
        minPrice: "-5",
        maxDuration: "invalid",
      }),
    ).toHaveLength(3);
  });
});
