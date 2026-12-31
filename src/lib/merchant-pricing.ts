export interface MerchantPricingInput {
  salePrice: number;
  unitCost: number;
  otherVariableCost: number;
  platformFeeBps: number;
  targetNetMarginBps?: number;
}

export interface MerchantPricingResult {
  valid: true;
  salePrice: number;
  platformFee: number;
  totalVariableCost: number;
  netProfitPerUnit: number;
  netMarginBps: number;
  markupBps: number | null;
  recommendedPrice: number | null;
  targetNetMarginBps: number | null;
}

export type MerchantPricingAssessment =
  | MerchantPricingResult
  | { valid: false; reason: "invalid_input" | "target_margin_unreachable" };

function isMoney(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

/**
 * Estimates per-unit economics in the smallest currency unit (e.g. MRU ouguiya).
 * Fee and target margin are basis points; no currency conversion is performed.
 */
export function calculateMerchantUnitEconomics(
  input: MerchantPricingInput,
): MerchantPricingAssessment {
  const {
    salePrice,
    unitCost,
    otherVariableCost,
    platformFeeBps,
    targetNetMarginBps,
  } = input;

  if (
    !isMoney(salePrice) ||
    salePrice === 0 ||
    !isMoney(unitCost) ||
    !isMoney(otherVariableCost) ||
    !Number.isSafeInteger(platformFeeBps) ||
    platformFeeBps < 0 ||
    platformFeeBps > 10_000 ||
    (targetNetMarginBps !== undefined &&
      (!Number.isSafeInteger(targetNetMarginBps) ||
        targetNetMarginBps < 0 ||
        targetNetMarginBps >= 10_000))
  ) {
    return { valid: false, reason: "invalid_input" };
  }

  const feeNumerator = BigInt(salePrice) * BigInt(platformFeeBps);
  const platformFee = Number((feeNumerator + 9_999n) / 10_000n);
  const baseCost = unitCost + otherVariableCost;
  const totalVariableCost = baseCost + platformFee;
  if (!Number.isSafeInteger(totalVariableCost)) {
    return { valid: false, reason: "invalid_input" };
  }

  const netProfitPerUnit = salePrice - totalVariableCost;
  const netMarginBps = Number(
    (BigInt(netProfitPerUnit) * 10_000n) / BigInt(salePrice),
  );
  const markupBps =
    baseCost === 0
      ? null
      : Number((BigInt(netProfitPerUnit) * 10_000n) / BigInt(baseCost));

  let recommendedPrice: number | null = null;
  if (targetNetMarginBps !== undefined) {
    const denominator = 10_000 - platformFeeBps - targetNetMarginBps;
    if (denominator <= 0) {
      return { valid: false, reason: "target_margin_unreachable" };
    }
    const priceNumerator = BigInt(baseCost) * 10_000n;
    recommendedPrice = Number(
      (priceNumerator + BigInt(denominator) - 1n) / BigInt(denominator),
    );
    if (!Number.isSafeInteger(recommendedPrice)) {
      return { valid: false, reason: "invalid_input" };
    }
  }

  return {
    valid: true,
    salePrice,
    platformFee,
    totalVariableCost,
    netProfitPerUnit,
    netMarginBps,
    markupBps,
    recommendedPrice,
    targetNetMarginBps: targetNetMarginBps ?? null,
  };
}
