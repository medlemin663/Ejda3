import { describe, expect, it } from "vitest";
import { calculateMerchantDiscount } from "./merchant-discount";

describe("merchant discount campaign rules", () => {
  const now = new Date("2026-12-31T12:00:00.000Z");

  it("calculates a percentage discount and rounds to the nearest centime", () => {
    expect(
      calculateMerchantDiscount(1250, { kind: "percentage", value: 12.5 }, now),
    ).toEqual({
      eligible: true,
      subtotalMru: 1250,
      discountMru: 156.25,
      totalMru: 1093.75,
    });
  });

  it("applies fixed discounts without allowing the total to become negative", () => {
    expect(
      calculateMerchantDiscount(80, { kind: "fixed", value: 120 }, now),
    ).toEqual({
      eligible: true,
      subtotalMru: 80,
      discountMru: 80,
      totalMru: 0,
    });
  });

  it("enforces minimum subtotal and maximum discount", () => {
    expect(
      calculateMerchantDiscount(
        500,
        { kind: "percentage", value: 50, minimumSubtotalMru: 400, maximumDiscountMru: 75 },
        now,
      ),
    ).toEqual({ eligible: true, subtotalMru: 500, discountMru: 75, totalMru: 425 });
    expect(
      calculateMerchantDiscount(399, { kind: "fixed", value: 20, minimumSubtotalMru: 400 }, now),
    ).toEqual({ eligible: false, reason: "below_minimum" });
  });

  it("checks activation windows using an inclusive start and exclusive end", () => {
    const rule = {
      kind: "fixed" as const,
      value: 10,
      startsAt: "2026-12-31T12:00:00.000Z",
      endsAt: "2027-01-01T00:00:00.000Z",
    };
    expect(calculateMerchantDiscount(100, rule, now).eligible).toBe(true);
    expect(
      calculateMerchantDiscount(100, rule, new Date("2027-01-01T00:00:00.000Z")),
    ).toEqual({ eligible: false, reason: "expired" });
  });

  it("rejects malformed rules and inactive campaigns", () => {
    expect(
      calculateMerchantDiscount(100, { kind: "percentage", value: 101 }, now),
    ).toEqual({ eligible: false, reason: "invalid_rule" });
    expect(
      calculateMerchantDiscount(100, { kind: "fixed", value: 10, active: false }, now),
    ).toEqual({ eligible: false, reason: "inactive" });
    expect(
      calculateMerchantDiscount(100, { kind: "fixed", value: 10, endsAt: "bad-date" }, now),
    ).toEqual({ eligible: false, reason: "invalid_rule" });
  });
});
