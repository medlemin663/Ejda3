import { describe, expect, it } from "vitest";
import {
  calculateDiscount,
  calculateLineTotal,
  calculateOrderTotals,
  calculateOutstanding,
  calculateRefundableAmount,
  canTransitionOperation,
  createIdempotencyFingerprint,
  derivePaymentStatus,
  fromMinorUnits,
  getBusinessOperationTransitions,
  hasInventory,
  isReferralRewardEligible,
  mergeCartLines,
  planInventoryRelease,
  planInventoryReservation,
  toMinorUnits,
  validateCart,
  validateDiscountPolicy,
  validatePaymentCollection,
  validateRefund,
} from "./commerce-policy";

describe("commerce domain policies", () => {
  it("1-2 converts MRU to integer minor units without floating point drift", () => {
    expect(toMinorUnits(12.35)).toBe(1235);
    expect(fromMinorUnits(1235)).toBe(12.35);
    expect(() => toMinorUnits(1.001)).toThrow();
    expect(() => toMinorUnits(Number.NaN)).toThrow();
  });

  it("3 calculates line totals and rejects invalid quantities", () => {
    expect(calculateLineTotal(1250, 3)).toBe(3750);
    expect(() => calculateLineTotal(100, 0)).toThrow();
    expect(() => calculateLineTotal(100, 1.5)).toThrow();
  });

  it("4 merges duplicate products while preserving order", () => {
    expect(
      mergeCartLines([
        { productId: "p1", quantity: 2 },
        { productId: "p2", quantity: 1 },
        { productId: "p1", quantity: 3 },
      ]),
    ).toEqual([
      { productId: "p1", quantity: 5 },
      { productId: "p2", quantity: 1 },
    ]);
  });

  it("5 rejects empty, oversized and invalid carts", () => {
    expect(() => validateCart([])).toThrow();
    expect(() => validateCart([{ productId: "p1", quantity: 0 }])).toThrow();
    expect(() =>
      validateCart(
        Array.from({ length: 51 }, (_, index) => ({
          productId: `p${index}`,
          quantity: 1,
        })),
      ),
    ).toThrow();
  });

  it("6 validates promotion status, time, minimum and redemption limits", () => {
    const policy = {
      active: true,
      startsAt: 100,
      endsAt: 300,
      minimumSubtotalMinor: 1000,
      percentage: 10,
      maxRedemptions: 5,
      redemptionCount: 4,
      maxPerCustomer: 1,
      customerRedemptionCount: 0,
    };
    expect(() => validateDiscountPolicy(policy, 1000, 200)).not.toThrow();
    expect(() => validateDiscountPolicy(policy, 999, 200)).toThrow();
    expect(() => validateDiscountPolicy(policy, 1000, 300)).toThrow();
    expect(() => validateDiscountPolicy({ ...policy, redemptionCount: 5 }, 1000, 200)).toThrow();
  });

  it("7 caps discount at both subtotal and configured maximum", () => {
    expect(calculateDiscount(10000, 15, 1000)).toBe(1000);
    expect(calculateDiscount(500, 90)).toBe(450);
    expect(() => calculateDiscount(100, 101)).toThrow();
  });

  it("8 calculates consistent order totals and prevents negative totals", () => {
    expect(
      calculateOrderTotals(
        [
          { productId: "p1", quantity: 2, unitPriceMinor: 1250 },
          { productId: "p2", quantity: 1, unitPriceMinor: 500 },
        ],
        300,
      ),
    ).toEqual({ subtotalMinor: 3000, discountMinor: 300, totalMinor: 2700 });
    expect(() =>
      calculateOrderTotals([{ productId: "p1", quantity: 1, unitPriceMinor: 100 }], 101),
    ).toThrow();
  });

  it("9 checks available stock", () => {
    expect(hasInventory(5, 5)).toBe(true);
    expect(hasInventory(4, 5)).toBe(false);
  });

  it("10 plans reservations without mutating the original stock value", () => {
    const stock = 8;
    expect(planInventoryReservation(stock, 3)).toEqual({
      before: 8,
      reserved: 3,
      after: 5,
    });
    expect(stock).toBe(8);
    expect(() => planInventoryReservation(2, 3)).toThrow();
  });

  it("11 releases inventory once and ignores already released or consumed reservations", () => {
    expect(planInventoryRelease(5, 2, "reserved")).toEqual({
      stockAfter: 7,
      released: true,
    });
    expect(planInventoryRelease(5, 2, "released")).toEqual({
      stockAfter: 5,
      released: false,
    });
    expect(planInventoryRelease(5, 2, "consumed").released).toBe(false);
  });

  it("12 calculates outstanding balance and rejects over-collection", () => {
    expect(calculateOutstanding(1000, 350)).toBe(650);
    expect(() => calculateOutstanding(1000, 1001)).toThrow();
  });

  it("13 prevents a payment collection from exceeding the outstanding balance", () => {
    expect(validatePaymentCollection(1000, 300, 400)).toBe(300);
    expect(() => validatePaymentCollection(1000, 900, 101)).toThrow();
  });

  it("14 derives payment status from confirmed collection totals", () => {
    expect(derivePaymentStatus(1000, 0)).toBe("unpaid");
    expect(derivePaymentStatus(1000, 400)).toBe("partially_paid");
    expect(derivePaymentStatus(1000, 1000)).toBe("paid");
  });

  it("15 calculates the remaining refundable amount", () => {
    expect(calculateRefundableAmount(1000, 250)).toBe(750);
    expect(() => calculateRefundableAmount(1000, 1001)).toThrow();
  });

  it("16 caps partial and full refunds at collected cash", () => {
    expect(validateRefund(1000, 250, 500)).toBe(250);
    expect(() => validateRefund(1000, 250, 751)).toThrow();
  });

  it("17 exposes only valid business transitions", () => {
    expect(getBusinessOperationTransitions("completed")).toEqual(["refunded", "disputed"]);
    expect(getBusinessOperationTransitions("cancelled")).toEqual([]);
  });

  it("18 separates customer cancellation permissions from business transitions", () => {
    expect(canTransitionOperation("pending", "cancelled", "customer")).toBe(true);
    expect(canTransitionOperation("paid", "cancelled", "customer")).toBe(false);
    expect(canTransitionOperation("paid", "in_progress", "business")).toBe(true);
    expect(canTransitionOperation("completed", "pending", "business")).toBe(false);
  });

  it("19 rewards only a distinct referrer after confirmed payment", () => {
    expect(isReferralRewardEligible(true, "customer", "referrer")).toBe(true);
    expect(isReferralRewardEligible(false, "customer", "referrer")).toBe(false);
    expect(isReferralRewardEligible(true, "customer", "customer")).toBe(false);
    expect(isReferralRewardEligible(true, "customer", null)).toBe(false);
  });

  it("20 creates a stable fingerprint independent of object key order", () => {
    expect(createIdempotencyFingerprint({ product: "p1", quantity: 2 })).toBe(
      createIdempotencyFingerprint({ quantity: 2, product: "p1" }),
    );
    expect(createIdempotencyFingerprint({ product: "p1", quantity: 2 })).not.toBe(
      createIdempotencyFingerprint({ product: "p1", quantity: 3 }),
    );
    expect(() => createIdempotencyFingerprint({ amount: Number.NaN })).toThrow();
  });
});
