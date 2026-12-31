import { describe, expect, it } from "vitest";
import { planStockReplenishment } from "@/lib/stock-replenishment";

describe("stock replenishment planner", () => {
  it("covers lead time and safety days, accounting for incoming stock", () => {
    expect(
      planStockReplenishment({
        averageDailySales: 3,
        currentStock: 8,
        incomingStock: 4,
        leadTimeDays: 5,
        safetyStockDays: 2,
        unitCostMru: 100,
      }),
    ).toEqual({
      targetStock: 21,
      unroundedNeed: 9,
      recommendedQuantity: 9,
      estimatedCostMru: 900,
      budgetLimited: false,
      unfundedQuantity: 0,
      daysOfCover: 4,
    });
  });

  it("rounds purchases up to supplier pack sizes", () => {
    const plan = planStockReplenishment({
      averageDailySales: 2,
      currentStock: 1,
      leadTimeDays: 3,
      safetyStockDays: 1,
      packSize: 6,
      unitCostMru: 50,
    });
    expect(plan.unroundedNeed).toBe(7);
    expect(plan.recommendedQuantity).toBe(12);
    expect(plan.estimatedCostMru).toBe(600);
  });

  it("caps the suggestion to affordable complete packs", () => {
    const plan = planStockReplenishment({
      averageDailySales: 5,
      currentStock: 0,
      leadTimeDays: 10,
      safetyStockDays: 2,
      packSize: 5,
      unitCostMru: 100,
      budgetMru: 650,
    });
    expect(plan.recommendedQuantity).toBe(5);
    expect(plan.budgetLimited).toBe(true);
    expect(plan.unfundedQuantity).toBe(55);
    expect(plan.estimatedCostMru).toBe(500);
  });

  it("does not recommend a purchase when stock already covers the target", () => {
    const plan = planStockReplenishment({
      averageDailySales: 1,
      currentStock: 20,
      leadTimeDays: 3,
      safetyStockDays: 2,
      unitCostMru: 10,
    });
    expect(plan.recommendedQuantity).toBe(0);
    expect(plan.daysOfCover).toBe(20);
  });

  it("rejects invalid inventory, pack, cost and budget values", () => {
    const base = {
      averageDailySales: 2,
      currentStock: 3,
      leadTimeDays: 4,
      safetyStockDays: 1,
      unitCostMru: 10,
    };
    expect(() => planStockReplenishment({ ...base, currentStock: -1 })).toThrow();
    expect(() => planStockReplenishment({ ...base, packSize: 0 })).toThrow();
    expect(() => planStockReplenishment({ ...base, unitCostMru: 0 })).toThrow();
    expect(() => planStockReplenishment({ ...base, budgetMru: Number.NaN })).toThrow();
  });
});
