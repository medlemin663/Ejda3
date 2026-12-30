export type CommissionSplit = {
  eligible: number;
  platform: number;
  customerReferral: number;
  merchantReferral: number;
  total: number;
};

export function calculateCommission(
  eligibleCollected: number,
  hasCustomerReferral: boolean,
  hasMerchantReferral: boolean,
): CommissionSplit {
  if (!Number.isFinite(eligibleCollected) || eligibleCollected <= 0)
    throw new Error("Eligible collected amount must be positive");
  const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
  const customerReferral = hasCustomerReferral ? round(eligibleCollected * 0.01) : 0;
  const merchantReferral = hasMerchantReferral ? round(eligibleCollected * 0.01) : 0;
  const total = round(eligibleCollected * 0.07);
  return {
    eligible: eligibleCollected,
    customerReferral,
    merchantReferral,
    total,
    platform: round(total - customerReferral - merchantReferral),
  };
}
