import { describe, expect, it } from "vitest";
import {
  commissionByCategory,
  computeBreakdown,
  geoFactor,
  PRICING_VAT_RATE,
} from "./pricing";

describe("M2 pricing breakdown", () => {
  for (const [category, baseRate] of Object.entries(commissionByCategory)) {
    for (const [tier, factor] of Object.entries(geoFactor)) {
      it(`calculates ${category} at ${tier}`, () => {
        const amount = 10_000;
        const result = computeBreakdown({
          categoryKey: category,
          communeTier: tier,
          amount,
        });
        const expectedCommission = Math.round(amount * baseRate * factor * 100) / 100;
        const expectedVat = Math.round(expectedCommission * PRICING_VAT_RATE * 100) / 100;

        expect(result.commission).toBe(expectedCommission);
        expect(result.vat).toBe(expectedVat);
        expect(result.sellerNet).toBe(amount - expectedCommission - expectedVat);
        expect(result.platformNet).toBe(expectedCommission);
        expect(Math.round((result.sellerNet + result.commission + result.vat) * 100)).toBe(
          Math.round(amount * 100),
        );
      });
    }
  }

  it("uses the other category rate for unknown category keys", () => {
    expect(
      computeBreakdown({ categoryKey: "not-configured", communeTier: "nouakchott", amount: 100 }),
    ).toMatchObject({ commission: 5, vat: 0.8, sellerNet: 94.2 });
  });

  it("uses the neutral geographic factor for unknown tiers", () => {
    expect(
      computeBreakdown({ categoryKey: "ecommerce", communeTier: "unknown", amount: 100 }),
    ).toMatchObject({ commission: 4, geoFactor: 1 });
  });

  it("accepts a zero amount without producing negative values", () => {
    expect(
      computeBreakdown({ categoryKey: "ecommerce", communeTier: "remote", amount: 0 }),
    ).toMatchObject({ amount: 0, commission: 0, vat: 0, sellerNet: 0, platformNet: 0 });
  });

  it("rounds a one-MRU transaction to cents deterministically", () => {
    expect(
      computeBreakdown({ categoryKey: "ecommerce", communeTier: "nouakchott", amount: 1 }),
    ).toMatchObject({ amount: 1, commission: 0.04, vat: 0.01, sellerNet: 0.95 });
  });

  it("handles the configured upper amount boundary", () => {
    const result = computeBreakdown({
      categoryKey: "other",
      communeTier: "nouakchott",
      amount: 1_000_000_000,
    });
    expect(result.amount).toBe(1_000_000_000);
    expect(result.sellerNet).toBeGreaterThan(0);
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY, 1_000_000_000.01])(
    "rejects invalid amount %s",
    (amount) => {
      expect(() =>
        computeBreakdown({ categoryKey: "ecommerce", communeTier: "nouakchott", amount }),
      ).toThrow(RangeError);
    },
  );

  it("preserves the total across rounded ledger components", () => {
    const result = computeBreakdown({
      categoryKey: "home_services",
      communeTier: "moughataa",
      amount: 12_345.67,
    });
    expect(Math.round((result.commission + result.vat + result.sellerNet) * 100)).toBe(
      Math.round(result.amount * 100),
    );
  });
});
