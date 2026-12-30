import { describe, expect, it } from "vitest";
import { getInventoryHealth } from "./inventory-health";

describe("merchant inventory health", () => {
  it("counts active, inactive, sold-out and low-stock products separately", () => {
    expect(
      getInventoryHealth([
        { stock: 0, price_mru: 100, is_active: true },
        { stock: 3, price_mru: 50, is_active: true },
        { stock: 8, price_mru: 20, is_active: true },
        { stock: 2, price_mru: 10, is_active: false },
      ]),
    ).toEqual({
      total: 4,
      active: 3,
      inactive: 1,
      outOfStock: 1,
      lowStock: 1,
      healthy: 1,
      inventoryValueMru: 310,
    });
  });

  it("supports a merchant-selected low-stock threshold", () => {
    const items = [{ stock: 7, price_mru: 10, is_active: true }];
    expect(getInventoryHealth(items, 7).lowStock).toBe(1);
    expect(getInventoryHealth(items, 6).healthy).toBe(1);
  });

  it("ignores invalid numeric values and falls back to a safe threshold", () => {
    const result = getInventoryHealth(
      [
        { stock: -4, price_mru: "not-a-price", is_active: true },
        { stock: 4.5, price_mru: 20, is_active: true },
      ],
      -1,
    );
    expect(result.outOfStock).toBe(2);
    expect(result.inventoryValueMru).toBe(0);
  });

  it("does not include inactive stock in active inventory value or alerts", () => {
    const result = getInventoryHealth([
      { stock: 0, price_mru: 900, is_active: false },
    ]);
    expect(result.inactive).toBe(1);
    expect(result.outOfStock).toBe(0);
    expect(result.inventoryValueMru).toBe(0);
  });
});
