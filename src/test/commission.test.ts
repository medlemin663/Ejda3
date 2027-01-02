import { describe, expect, it } from "vitest";
import { calculateCommission } from "@/lib/commission";

describe("TIMINIT collected-deal commission rules", () => {
  it("allocates 5% to platform and 1% to each referrer on a 100,000 MRU deal", () => {
    expect(calculateCommission(100_000, true, true)).toEqual({
      eligible: 100_000,
      platform: 5_000,
      customerReferral: 1_000,
      merchantReferral: 1_000,
      total: 7_000,
    });
  });
  it("keeps the 5% platform base when only the customer referral qualifies", () => {
    expect(calculateCommission(100_000, true, false)).toMatchObject({
      platform: 5_000,
      customerReferral: 1_000,
      merchantReferral: 0,
      total: 6_000,
    });
  });
  it("keeps the 5% platform base when only the merchant referral qualifies", () => {
    expect(calculateCommission(100_000, false, true)).toMatchObject({
      platform: 5_000,
      customerReferral: 0,
      merchantReferral: 1_000,
      total: 6_000,
    });
  });
  it("charges only the 5% platform base when neither referral is eligible", () => {
    expect(calculateCommission(100_000, false, false)).toMatchObject({
      platform: 5_000,
      customerReferral: 0,
      merchantReferral: 0,
      total: 5_000,
    });
  });
  it("computes commission only on the eligible collected partial amount", () => {
    expect(calculateCommission(40_000, true, true)).toMatchObject({
      platform: 2_000,
      customerReferral: 400,
      merchantReferral: 400,
      total: 2_800,
    });
  });
  it("rejects uncollected or invalid amounts", () => {
    expect(() => calculateCommission(0, true, true)).toThrow();
    expect(() => calculateCommission(-10, true, true)).toThrow();
  });
});
