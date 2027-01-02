import { describe, expect, it } from "vitest";
import { calculateMerchantUnitEconomics } from "./merchant-pricing";

describe("merchant unit pricing economics", () => {
  it("calculates per-unit profit after platform fees", () => {
    expect(
      calculateMerchantUnitEconomics({
        salePrice: 1_000,
        unitCost: 500,
        otherVariableCost: 100,
        platformFeeBps: 500,
      }),
    ).toMatchObject({
      valid: true,
      platformFee: 50,
      totalVariableCost: 650,
      netProfitPerUnit: 350,
      netMarginBps: 3_500,
    });
  });

  it("rounds platform fees up to the smallest currency unit", () => {
    expect(
      calculateMerchantUnitEconomics({
        salePrice: 101,
        unitCost: 0,
        otherVariableCost: 0,
        platformFeeBps: 1,
      }),
    ).toMatchObject({ valid: true, platformFee: 1 });
  });

  it("recommends a price that meets the target net margin", () => {
    const result = calculateMerchantUnitEconomics({
      salePrice: 1_000,
      unitCost: 600,
      otherVariableCost: 100,
      platformFeeBps: 500,
      targetNetMarginBps: 2_000,
    });
    expect(result).toMatchObject({ valid: true, recommendedPrice: 934 });
  });

  it("supports loss-making prices without hiding negative profit", () => {
    expect(
      calculateMerchantUnitEconomics({
        salePrice: 500,
        unitCost: 600,
        otherVariableCost: 0,
        platformFeeBps: 500,
      }),
    ).toMatchObject({ valid: true, netProfitPerUnit: -125, netMarginBps: -2_500 });
  });

  it("rejects invalid amounts and fee or margin rates", () => {
    expect(
      calculateMerchantUnitEconomics({
        salePrice: 0,
        unitCost: 1,
        otherVariableCost: 0,
        platformFeeBps: 0,
      }),
    ).toEqual({ valid: false, reason: "invalid_input" });
    expect(
      calculateMerchantUnitEconomics({
        salePrice: 1,
        unitCost: 0,
        otherVariableCost: 0,
        platformFeeBps: 10_001,
      }),
    ).toEqual({ valid: false, reason: "invalid_input" });
  });

  it("rejects an unreachable target margin", () => {
    expect(
      calculateMerchantUnitEconomics({
        salePrice: 100,
        unitCost: 10,
        otherVariableCost: 0,
        platformFeeBps: 500,
        targetNetMarginBps: 9_500,
      }),
    ).toEqual({ valid: false, reason: "target_margin_unreachable" });
  });
});
