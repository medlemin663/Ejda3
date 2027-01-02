import { describe, expect, it } from "vitest";
import { getInventoryHealthSummary, getInventoryStockLevel, isLowStock } from "./inventory-health";

describe("inventory stock health", () => {
  it("distinguishes empty, low and healthy stock", () => {
    expect(getInventoryStockLevel(0)).toBe("out_of_stock");
    expect(getInventoryStockLevel(1)).toBe("low");
    expect(getInventoryStockLevel(5)).toBe("low");
    expect(getInventoryStockLevel(6)).toBe("healthy");
  });

  it("rejects invalid stock and thresholds", () => {
    expect(getInventoryStockLevel(null)).toBe("invalid");
    expect(getInventoryStockLevel(Number.NaN)).toBe("invalid");
    expect(getInventoryStockLevel(-1)).toBe("invalid");
    expect(getInventoryStockLevel(2, -1)).toBe("invalid");
  });

  it("includes out-of-stock products in the replenishment filter", () => {
    expect(isLowStock(0)).toBe(true);
    expect(isLowStock(5)).toBe(true);
    expect(isLowStock(6)).toBe(false);
    expect(isLowStock(undefined)).toBe(false);
  });

  it("summarizes valid stock values in separate buckets", () => {
    expect(
      getInventoryHealthSummary([
        { stock: 0 },
        { stock: 3 },
        { stock: 9 },
        { stock: null },
      ]),
    ).toEqual({ total: 4, outOfStock: 1, lowStock: 1, healthy: 1, invalid: 1 });
  });
});
