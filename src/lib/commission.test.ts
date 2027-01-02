import { describe, expect, it } from "vitest";
import { calculateCommission } from "./commission";

describe("calculateCommission", () => {
  it("charges only the 5% platform base when there are no qualified referrals", () => {
    expect(calculateCommission(1_000, false, false)).toEqual({
      eligible: 1_000,
      platform: 50,
      customerReferral: 0,
      merchantReferral: 0,
      total: 50,
    });
  });

  it("adds a 1% customer referral reward without reducing the platform base", () => {
    expect(calculateCommission(1_000, true, false)).toEqual({
      eligible: 1_000,
      platform: 50,
      customerReferral: 10,
      merchantReferral: 0,
      total: 60,
    });
  });

  it("adds a 1% merchant referral reward without reducing the platform base", () => {
    expect(calculateCommission(1_000, false, true)).toEqual({
      eligible: 1_000,
      platform: 50,
      customerReferral: 0,
      merchantReferral: 10,
      total: 60,
    });
  });

  it("adds both independent 1% referral rewards when both are qualified", () => {
    expect(calculateCommission(1_000, true, true)).toEqual({
      eligible: 1_000,
      platform: 50,
      customerReferral: 10,
      merchantReferral: 10,
      total: 70,
    });
  });

  it("rounds each monetary share to two decimals and totals the rounded shares", () => {
    expect(calculateCommission(1_234.56, true, true)).toEqual({
      eligible: 1_234.56,
      platform: 61.73,
      customerReferral: 12.35,
      merchantReferral: 12.35,
      total: 86.43,
    });
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER, 0.001])(
    "rejects invalid eligible amount %s",
    (amount) => {
      expect(() => calculateCommission(amount, false, false)).toThrow();
    },
  );

  it("rejects non-boolean referral eligibility values", () => {
    expect(() => calculateCommission(1_000, "yes" as unknown as boolean, false)).toThrow();
  });
});
