import { describe, expect, it } from "vitest";
import {
  getSpecializedMarket,
  getSpecializedMarketFieldIds,
  specializedMarketDefinitions,
} from "./specialized-markets";

describe("specialized market definitions", () => {
  it("defines the eight requested markets with Arabic, French, and English names", () => {
    expect(specializedMarketDefinitions).toHaveLength(8);
    for (const market of specializedMarketDefinitions) {
      expect(market.nameAr.length).toBeGreaterThan(0);
      expect(market.nameFr.length).toBeGreaterThan(0);
      expect(market.nameEn.length).toBeGreaterThan(0);
      expect(market.priorityFeatures).toHaveLength(5);
      expect(market.fields.length).toBeGreaterThanOrEqual(5);
    }
  });

  it("keeps market and field identifiers unique", () => {
    const marketIds = specializedMarketDefinitions.map((market) => market.id);
    expect(new Set(marketIds).size).toBe(marketIds.length);
    for (const market of specializedMarketDefinitions) {
      const ids = market.fields.map((field) => field.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("returns no definition for unknown markets and exposes typed field identifiers", () => {
    expect(getSpecializedMarket("unknown")).toBeNull();
    expect(getSpecializedMarket("vehicles")?.nameAr).toBe("السيارات");
    expect(getSpecializedMarketFieldIds("food")).toContain("expiry_date");
  });
});
