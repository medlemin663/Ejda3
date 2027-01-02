import { describe, expect, it } from "vitest";
import { compareSupplierQuotes } from "@/lib/supplier-quotes";

const base = {
  supplierId: "supplier-a",
  supplierName: "المورد أ",
  unitPriceMru: 100,
  transportCostMru: 200,
  otherCostsMru: 0,
  availableQuantity: 100,
  leadTimeDays: 4,
  reliabilityPercent: 95,
};

describe("supplier quote comparison", () => {
  it("ranks offers by landed cost including transport and other costs", () => {
    const result = compareSupplierQuotes(10, [
      base,
      {
        ...base,
        supplierId: "supplier-b",
        supplierName: "المورد ب",
        unitPriceMru: 110,
        transportCostMru: 0,
      },
    ]);
    expect(result.bestValueSupplierId).toBe("supplier-b");
    expect(result.rankedQuotes[0]).toMatchObject({ landedUnitCostMru: 110 });
    expect(result.rankedQuotes[1]).toMatchObject({ landedUnitCostMru: 120 });
  });

  it("accounts for supplier minimum order quantities", () => {
    const result = compareSupplierQuotes(10, [
      { ...base, minimumOrderQuantity: 25 },
    ]);
    expect(result.rankedQuotes[0]).toMatchObject({ orderedQuantity: 25 });
    expect(result.rankedQuotes[0]).toMatchObject({ excessQuantity: 15 });
    expect(result.rankedQuotes[0]).toMatchObject({ totalCostMru: 2700 });
  });

  it("excludes offers that cannot supply the required order quantity", () => {
    const result = compareSupplierQuotes(20, [
      { ...base, availableQuantity: 5 },
      { ...base, supplierId: "supplier-b", supplierName: "المورد ب", unitPriceMru: 120 },
    ]);
    expect(result.bestValueSupplierId).toBe("supplier-b");
    expect(result.rankedQuotes[1]).toMatchObject({ feasible: false });
    expect(result.rankedQuotes[1]).toMatchObject({ landedUnitCostMru: null });
  });

  it("uses lead time and reliability only as tie breakers and flags low reliability", () => {
    const result = compareSupplierQuotes(10, [
      { ...base, leadTimeDays: 6, reliabilityPercent: 65 },
      {
        ...base,
        supplierId: "supplier-b",
        supplierName: "المورد ب",
        leadTimeDays: 3,
        reliabilityPercent: 90,
      },
    ]);
    expect(result.bestValueSupplierId).toBe("supplier-b");
    expect(result.rankedQuotes[1]).toMatchObject({
      reasons: expect.arrayContaining(["موثوقية المورد منخفضة"]),
    });
  });

  it("rejects invalid quantities, costs, duplicate ids and reliability", () => {
    expect(() => compareSupplierQuotes(0, [base])).toThrow();
    expect(() => compareSupplierQuotes(1, [{ ...base, unitPriceMru: -1 }])).toThrow();
    expect(() => compareSupplierQuotes(1, [{ ...base, reliabilityPercent: 101 }])).toThrow();
    expect(() => compareSupplierQuotes(1, [base, base])).toThrow();
  });

  it("returns an empty result when there are no quotes", () => {
    expect(compareSupplierQuotes(5, [])).toEqual({
      requestedQuantity: 5,
      rankedQuotes: [],
      bestValueSupplierId: null,
    });
  });
});
